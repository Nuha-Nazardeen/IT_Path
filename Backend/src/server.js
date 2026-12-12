import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import mongoose from "mongoose";
import { connectDatabase } from "./config/database.js";
import { configureSession } from "./config/session.js";
import authRoutes from "./routes/authRoutes.js";
import studentDataRoutes from "./routes/studentDataRoutes.js";
import fileRoutes from "./routes/fileRoutes.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);

const normalizeOrigin = (url) => url.trim().replace(/\/+$/, "");

app.use(
  cors({
    origin: (origin, callback) => {
      const configuredOrigins = (process.env.CLIENT_URL || "")
        .split(",")
        .map(normalizeOrigin)
        .filter(Boolean);

      const allowedOrigins = [
        ...configuredOrigins,
        "https://it-path-theta.vercel.app",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
      ];

      if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(configureSession());

app.get("/api/health", async (req, res) => {
  try {
    await connectDatabase();
  } catch (error) {
    return res.status(503).json({
      server: "running",
      database: "disconnected",
      error: error.message,
    });
  }

  const databaseConnected = mongoose.connection.readyState === 1;
  return res.status(databaseConnected ? 200 : 503).json({
    server: "running",
    database: databaseConnected ? "connected" : "disconnected",
  });
});

app.use(async (req, res, next) => {
  if (!req.path.startsWith("/api")) {
    return next();
  }
  try {
    await connectDatabase();
    return next();
  } catch (error) {
    return next(error);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/student", studentDataRoutes);
app.use("/api/files", fileRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ message: "API route not found." });
});

// Serve built frontend when deployed as a single full-stack service
const frontendDistDir = path.resolve(__dirname, "../../Frontend/dist");
const frontendIndexPath = path.join(frontendDistDir, "index.html");
if (fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendDistDir));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return next();
    }
    return res.sendFile(frontendIndexPath);
  });
} else {
  app.get("/", (req, res) => {
    res.json({ status: "ok", message: "IT_Path Backend API is running." });
  });
}

app.use((req, res) => {
  res.status(404).json({ message: "API route not found." });
});

app.use((error, req, res, next) => {
  console.error(error);
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: "A duplicate record already exists." });
  }
  return res.status(error.status || 500).json({
    message: error.message || "Internal server error.",
  });
});

const startServer = async () => {
  try {
    await connectDatabase();
    const PORT = Number(process.env.PORT) || 5000;
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Backend startup failed:", error.message);
    process.exit(1);
  }
};

if (!process.env.VERCEL) {
  startServer();
}

export default app;