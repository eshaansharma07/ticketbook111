import cors from "cors";
import express from "express";
import {
  confirmBooking,
  getSeatMap,
  initializeSeats,
  lockSeats,
  releaseSeats
} from "./booking-service.js";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (req, res) => {
    res.json({ success: true, service: "booking-system", timestamp: new Date().toISOString() });
  });

  app.post("/api/init", async (req, res) => {
    try {
      const result = await initializeSeats(req.body || {});
      res.json({ success: true, ...result });
    } catch (error) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.get("/api/seats", async (req, res) => {
    try {
      const result = await getSeatMap();
      res.json({ success: true, ...result });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/lock", async (req, res) => {
    try {
      const result = await lockSeats(req.body || {});
      res.json(result);
    } catch (error) {
      res.status(409).json({ success: false, error: error.message });
    }
  });

  app.post("/api/release", async (req, res) => {
    try {
      const result = await releaseSeats(req.body || {});
      res.json(result);
    } catch (error) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.post("/api/confirm", async (req, res) => {
    try {
      const result = await confirmBooking(req.body || {});
      res.json(result);
    } catch (error) {
      res.status(409).json({ success: false, error: error.message });
    }
  });

  app.get("*", (req, res) => {
    res.sendFile("index.html", { root: "public" });
  });

  return app;
}
