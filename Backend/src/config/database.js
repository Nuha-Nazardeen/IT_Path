import mongoose from "mongoose";
import { ensureDefaultAdmin } from "./seedAdmin.js";

let connectionPromise = null;
let adminSeedPromise = null;

export const connectDatabase = async () => {
  if (mongoose.connection.readyState === 1) {
    if (!adminSeedPromise) {
      adminSeedPromise = ensureDefaultAdmin().catch((error) => {
        adminSeedPromise = null;
        console.error("Default admin setup failed:", error.message);
      });
    }
    await adminSeedPromise;
    return mongoose.connection;
  }

  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is missing. Add it to Backend/.env.");
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(mongoUri)
      .then(async (conn) => {
        console.log("MongoDB connected successfully");
        if (!adminSeedPromise) {
          adminSeedPromise = ensureDefaultAdmin().catch((error) => {
            adminSeedPromise = null;
            console.error("Default admin setup failed:", error.message);
          });
        }
        await adminSeedPromise;
        return conn;
      })
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }

  return connectionPromise;
};

export const isDatabaseConnected = () => mongoose.connection.readyState === 1;