# Concurrent Ticket Booking System

Concurrent ticket booking system with seat locking using **Node.js + Express + Upstash Redis**, with a styled frontend and load testing setup.

## Features

- Seat initialization (`totalSeats` default or `rows x cols`)
- Real-time seat status (`available`, `locked`, `booked`)
- Redis lock using `SET NX PX` (prevents double-locking)
- Lock expiry support
- Booking confirmation only if lock owner matches
- Rollback for partial lock failures
- Frontend dashboard with colorful UI (green/orange/blue/yellow)
- Artillery load test script for lock contention

## Tech

- Node.js 18+
- Express.js
- Upstash Redis (`@upstash/redis`)
- Vercel (deployment)
- Artillery (load test)

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Create env file:

```bash
cp .env.example .env
```

3. Add env values in `.env`:

- `REDIS_URL` (Upstash TLS URL: `rediss://default:<token>@<host>.upstash.io:6379`)
- `DEFAULT_EVENT_ID` (example: `concert-2026`)
- `DEFAULT_TOTAL_SEATS` (example: `100`)
- `LOCK_TTL_SECONDS` (example: `30`)

4. Start server:

```bash
npm run dev
```

Open: `http://localhost:3000`

## API Endpoints

- `GET /api/health`
- `POST /api/init` body:
  - `{ "totalSeats": 100 }` or
  - `{ "rows": 10, "cols": 10 }`
- `GET /api/seats`
- `POST /api/lock` body: `{ "userId": "u1", "seatIds": ["R1C1"] }`
- `POST /api/release` body: `{ "userId": "u1", "seatIds": ["R1C1"] }`
- `POST /api/confirm` body: `{ "userId": "u1", "seatIds": ["R1C1"] }`

## Load Test

Initialize seats first, then run:

```bash
npm run test:load
```

## Push to GitHub

```bash
git init
git add .
git commit -m "feat: concurrent ticket booking with redis locking"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo>.git
git push -u origin main
```

## Deploy to Vercel

1. Push code to GitHub.
2. Import repo in [Vercel](https://vercel.com/new).
3. Add environment variables:
   - `REDIS_URL`
   - `DEFAULT_EVENT_ID`
   - `DEFAULT_TOTAL_SEATS`
   - `LOCK_TTL_SECONDS`
4. Deploy.
5. Your demo link will be: `https://<project-name>.vercel.app`.

## Notes on Concurrency

- Locking uses atomic Redis `SET key value NX PX ttl`.
- Only lock owner can confirm booking.
- If any seat lock fails in a batch request, previously locked seats in that batch are released.
- Expired locks automatically return seats to available state.
