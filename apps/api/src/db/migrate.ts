import { config as loadDotenv } from "dotenv";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "../config/env.js";
import { createDatabaseConnection } from "./client.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadDotenv({ path: path.resolve(__dirname, "../../../../.env") });

async function runMigrations(): Promise<void> {
  const env = parseEnv();

  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to run database migrations");
  }

  const connection = createDatabaseConnection(env.DATABASE_URL);
  const migrationsFolder = path.resolve(__dirname, "../../drizzle");

  try {
    await migrate(connection.db, { migrationsFolder });
    console.log("Database migrations applied successfully.");
  } finally {
    await connection.close();
  }
}

void runMigrations();
