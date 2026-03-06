import { config } from "./config.js";

const base = `http://localhost:${config.port}`;

async function req(path, method = "GET", body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`${path} failed: ${JSON.stringify(data)}`);
  }
  return data;
}

(async () => {
  const user = "smoke-user";
  console.log("Init", await req("/api/init", "POST", { rows: 3, cols: 3 }));
  console.log("Lock", await req("/api/lock", "POST", { userId: user, seatIds: ["R1C1", "R1C2"] }));
  console.log("Confirm", await req("/api/confirm", "POST", { userId: user, seatIds: ["R1C1", "R1C2"] }));
  console.log("Seats", await req("/api/seats"));
})();
