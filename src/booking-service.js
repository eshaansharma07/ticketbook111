import { nanoid } from "nanoid";
import { config } from "./config.js";
import { getKeys, lockKey, redis } from "./redis.js";

function uniqueSeatIds(seatIds = []) {
  return [...new Set(seatIds.map(String))].sort();
}

async function lockOwnedByUser(seatId, userId) {
  const owner = await redis.get(lockKey(seatId));
  return owner === userId;
}

async function releaseSeatLockIfOwned(seatId, userId) {
  const key = lockKey(seatId);
  const owner = await redis.get(key);
  if (owner === userId) {
    await redis.del(key);
  }
}

export async function initializeSeats({ rows, cols, totalSeats }) {
  const KEYS = getKeys();
  const seatIds = [];

  if (rows && cols) {
    const r = Number(rows);
    const c = Number(cols);
    if (!Number.isInteger(r) || !Number.isInteger(c) || r <= 0 || c <= 0) {
      throw new Error("rows and cols must be positive integers");
    }
    for (let row = 1; row <= r; row += 1) {
      for (let col = 1; col <= c; col += 1) {
        seatIds.push(`R${row}C${col}`);
      }
    }
  } else {
    const count = Number(totalSeats || config.defaultTotalSeats);
    if (!Number.isInteger(count) || count <= 0) {
      throw new Error("totalSeats must be a positive integer");
    }
    for (let i = 1; i <= count; i += 1) {
      seatIds.push(`S${i}`);
    }
  }

  await redis.del(KEYS.allSeats, KEYS.bookedSeats, KEYS.meta);
  if (seatIds.length > 0) {
    await redis.sadd(KEYS.allSeats, ...seatIds);
  }
  await redis.hset(KEYS.meta, {
    rows: String(rows || 0),
    cols: String(cols || 0),
    totalSeats: String(seatIds.length),
    eventId: config.defaultEventId,
    initializedAt: new Date().toISOString()
  });

  return { rows: Number(rows || 0), cols: Number(cols || 0), totalSeats: seatIds.length };
}

export async function getSeatMap() {
  const KEYS = getKeys();
  const [allSeats, bookedSeats, meta] = await Promise.all([
    redis.smembers(KEYS.allSeats),
    redis.smembers(KEYS.bookedSeats),
    redis.hgetall(KEYS.meta)
  ]);

  const seatIds = [...(allSeats || [])].sort();
  const booked = new Set(bookedSeats || []);

  const seats = await Promise.all(
    seatIds.map(async (seatId) => {
      if (booked.has(seatId)) {
        return { seatId, status: "booked", lockedBy: null, lockTtlMs: 0 };
      }
      const [owner, ttl] = await Promise.all([
        redis.get(lockKey(seatId)),
        redis.pttl(lockKey(seatId))
      ]);
      if (owner) {
        return {
          seatId,
          status: "locked",
          lockedBy: owner,
          lockTtlMs: Math.max(0, Number(ttl || 0))
        };
      }
      return { seatId, status: "available", lockedBy: null, lockTtlMs: 0 };
    })
  );

  const counts = seats.reduce(
    (acc, seat) => {
      acc[seat.status] += 1;
      return acc;
    },
    { available: 0, locked: 0, booked: 0 }
  );

  return {
    meta: {
      rows: Number(meta?.rows || 0),
      cols: Number(meta?.cols || 0),
      totalSeats: Number(meta?.totalSeats || 0),
      eventId: meta?.eventId || config.defaultEventId,
      initializedAt: meta?.initializedAt || null
    },
    counts,
    seats
  };
}

export async function lockSeats({ userId, seatIds, lockTtlMs }) {
  const KEYS = getKeys();
  if (!userId) {
    throw new Error("userId is required");
  }
  const ids = uniqueSeatIds(seatIds);
  if (ids.length === 0) {
    throw new Error("seatIds cannot be empty");
  }

  const ttlMs =
    lockTtlMs && Number(lockTtlMs) > 0
      ? Number(lockTtlMs)
      : config.lockTtlSeconds * 1000;

  const lockedNow = [];
  try {
    for (const seatId of ids) {
      const isBooked = Number(await redis.sismember(KEYS.bookedSeats, seatId)) === 1;
      if (isBooked) {
        throw new Error(`Seat ${seatId} is already booked`);
      }

      const lockResult = await redis.set(lockKey(seatId), userId, {
        nx: true,
        px: ttlMs
      });

      if (lockResult !== "OK") {
        throw new Error(`Seat ${seatId} is currently locked`);
      }

      const bookedAfterLock = Number(await redis.sismember(KEYS.bookedSeats, seatId)) === 1;
      if (bookedAfterLock) {
        await releaseSeatLockIfOwned(seatId, userId);
        throw new Error(`Seat ${seatId} was booked during locking`);
      }

      lockedNow.push(seatId);
    }

    return {
      success: true,
      userId,
      lockTtlMs: ttlMs,
      lockedSeats: lockedNow
    };
  } catch (error) {
    await Promise.all(lockedNow.map((seatId) => releaseSeatLockIfOwned(seatId, userId)));
    throw error;
  }
}

export async function releaseSeats({ userId, seatIds }) {
  if (!userId) {
    throw new Error("userId is required");
  }
  const ids = uniqueSeatIds(seatIds);

  await Promise.all(ids.map((seatId) => releaseSeatLockIfOwned(seatId, userId)));

  return {
    success: true,
    releasedSeats: ids,
    userId
  };
}

export async function confirmBooking({ userId, seatIds }) {
  const KEYS = getKeys();
  if (!userId) {
    throw new Error("userId is required");
  }
  const ids = uniqueSeatIds(seatIds);
  if (ids.length === 0) {
    throw new Error("seatIds cannot be empty");
  }

  for (const seatId of ids) {
    const isBooked = Number(await redis.sismember(KEYS.bookedSeats, seatId)) === 1;
    if (isBooked) {
      throw new Error(`Seat ${seatId} is already booked`);
    }

    const lockOk = await lockOwnedByUser(seatId, userId);
    if (!lockOk) {
      throw new Error(`Seat ${seatId} lock missing/expired for user ${userId}`);
    }
  }

  for (const seatId of ids) {
    await redis.sadd(KEYS.bookedSeats, seatId);
    await redis.del(lockKey(seatId));
  }

  const bookingId = nanoid(10);
  const seatMap = await getSeatMap();

  return {
    success: true,
    bookingId,
    userId,
    bookedSeats: ids,
    remaining: seatMap.counts.available
  };
}
