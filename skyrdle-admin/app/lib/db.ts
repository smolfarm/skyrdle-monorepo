import postgres from "postgres";

let pool: ReturnType<typeof postgres>;
export function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  return pool ??= postgres(process.env.DATABASE_URL);
}
