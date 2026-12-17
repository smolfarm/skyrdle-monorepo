import { db, initialize } from '../src/db'
const sql = db()
try {
  await initialize()
  const [summary] = await sql`SELECT count(*)::int AS puzzles, max("gameNumber") AS latest FROM words`
  console.log(summary)
} finally {
  await sql.end()
}
