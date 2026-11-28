import "dotenv/config";
import { defineConfig } from "drizzle-kit";

const migrationUrl =
  process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

if (!migrationUrl) {
  throw new Error(
    "DATABASE_URL_UNPOOLED or DATABASE_URL must be set to run migrations",
  );
}

export default defineConfig({
  out: "./drizzle",
  schema: "./app/db/schema/index.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: migrationUrl,
  },
});
