const $ = (id) => document.getElementById(id);

const state = {
  selected: new Set(),
  seatMap: null
};

const api = {
  init: (body) => fetchJson("/api/init", { method: "POST", body: JSON.stringify(body) }),
  seats: () => fetchJson("/api/seats"),
  lock: (body) => fetchJson("/api/lock", { method: "POST", body: JSON.stringify(body) }),
  confirm: (body) => fetchJson("/api/confirm", { method: "POST", body: JSON.stringify(body) }),
  release: (body) => fetchJson("/api/release", { method: "POST", body: JSON.stringify(body) })
};

function log(message, payload) {
  const now = new Date().toLocaleTimeString();
  const line = payload ? `${message} ${JSON.stringify(payload, null, 2)}` : message;
  const logEl = $("log");
  logEl.textContent = `[${now}] ${line}\n${logEl.textContent}`.slice(0, 7000);
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await res.json();
  if (!res.ok || data.success === false) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

function renderStats(map) {
  const stats = [
    ["Total", map.seats.length],
    ["Available", map.counts.available],
    ["Locked", map.counts.locked],
    ["Booked", map.counts.booked]
  ];

  $("stats").innerHTML = stats
    .map(
      ([label, value]) => `
      <div class="stat-card">
        <h3>${label}</h3>
        <p>${value}</p>
      </div>`
    )
    .join("");
}

function renderSeats(map) {
  const grid = $("seatGrid");
  grid.innerHTML = "";

  map.seats.forEach((seat) => {
    const btn = document.createElement("button");
    btn.className = `seat ${seat.status} ${state.selected.has(seat.seatId) ? "selected" : ""}`;
    btn.textContent = seat.seatId;
    btn.title =
      seat.status === "locked"
        ? `Locked by ${seat.lockedBy}; expires in ${Math.ceil(seat.lockTtlMs / 1000)}s`
        : seat.status;

    btn.disabled = seat.status === "booked";
    btn.onclick = () => {
      if (seat.status === "booked") return;
      if (state.selected.has(seat.seatId)) {
        state.selected.delete(seat.seatId);
      } else {
        state.selected.add(seat.seatId);
      }
      renderSeats(map);
    };
    grid.appendChild(btn);
  });
}

async function refreshSeats() {
  const map = await api.seats();
  state.seatMap = map;
  renderStats(map);
  renderSeats(map);
}

function userId() {
  const value = $("userId").value.trim();
  if (!value) throw new Error("User ID is required");
  return value;
}

async function onInit() {
  const result = await api.init({ totalSeats: 100 });
  log("/api/init", result);
  state.selected.clear();
  await refreshSeats();
}

async function onLock() {
  const result = await api.lock({ userId: userId(), seatIds: [...state.selected] });
  log("/api/lock", result);
  await refreshSeats();
}

async function onConfirm() {
  const result = await api.confirm({ userId: userId(), seatIds: [...state.selected] });
  log("/api/confirm", result);
  state.selected.clear();
  await refreshSeats();
}

async function onRelease() {
  const result = await api.release({ userId: userId(), seatIds: [...state.selected] });
  log("/api/release", result);
  state.selected.clear();
  await refreshSeats();
}

$("initBtn").onclick = () => execute(onInit);
$("refreshBtn").onclick = () => execute(refreshSeats);
$("lockBtn").onclick = () => execute(onLock);
$("confirmBtn").onclick = () => execute(onConfirm);
$("releaseBtn").onclick = () => execute(onRelease);

async function execute(fn) {
  try {
    await fn();
  } catch (error) {
    log("Error:", { message: error.message });
  }
}

execute(refreshSeats);
setInterval(() => execute(refreshSeats), 5000);
