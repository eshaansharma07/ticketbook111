import { Redis } from "@upstash/redis";
import { config } from "./config.js";

export const redis = new Redis({
  url: config.redisRestUrl,
  token: config.redisRestToken
});

export function getKeys() {
  const prefix = `booking:${config.defaultEventId}`;
  return {
    allSeats: `${prefix}:all_seats`,
    bookedSeats: `${prefix}:booked_seats`,
    meta: `${prefix}:meta`
  };
}

export function lockKey(seatId) {
  return `booking:${config.defaultEventId}:lock:${seatId}`;
}
