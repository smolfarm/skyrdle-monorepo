import postgres from 'postgres'
import { readFile } from 'node:fs/promises'
import { randomInt } from 'node:crypto'
import answers from './answers.json'
import { calculateGameNumber } from './utils/dateUtils'
import archive from './archive.json'

let pool: ReturnType<typeof postgres>
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
  return pool ??= postgres(process.env.DATABASE_URL)
}

export async function initialize() {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  const entries = Object.entries(archive).map(([n, word]) => ({gameNumber: Number(n), word}))
  await db().begin(async sql => {
    await sql`SELECT pg_advisory_xact_lock(524877)`
    await sql.unsafe(schema).simple()
    const inserted = await sql`INSERT INTO words ${sql(entries)}
      ON CONFLICT ("gameNumber") DO NOTHING RETURNING word`
    const recoveredWords = new Set(inserted.map(row => row.word))
    const existing = await sql`SELECT "gameNumber", word, automatic FROM words`
    for (const row of existing) {
      const recovered = (archive as Record<string,string>)[row.gameNumber]
      if (recovered && row.word !== recovered) console.warn('Kept existing answer for', row.gameNumber)
    }

    // Shuffle only unused answers. Existing assignments survive restarts and admin edits.
    const scheduled = new Set(existing.map(row => row.gameNumber))
    const used = new Set(existing.map(row => row.word))
    const available = answers.filter(word => !used.has(word))
    const today = calculateGameNumber()
    // A newly recovered puzzle may have used an answer already queued for a future day.
    for (const row of existing) {
      if (!row.automatic || row.gameNumber <= today || !recoveredWords.has(row.word)) continue
      if (!available.length) break
      const [replacement] = available.splice(randomInt(available.length), 1)
      await sql`UPDATE words SET word = ${replacement}
        WHERE "gameNumber" = ${row.gameNumber} AND automatic AND word = ${row.word}
        AND NOT EXISTS (SELECT 1 FROM games WHERE "gameNumber" = ${row.gameNumber})`
    }
    const additions = []
    const last = calculateGameNumber(new Date('2029-12-31T12:00:00Z'))
    for (let n = today; n <= last; n++) {
      if (scheduled.has(n)) continue
      if (!available.length) {
        console.warn('No unused answers remain for puzzle', n)
        break
      }
      const [word] = available.splice(randomInt(available.length), 1)
      additions.push({gameNumber: n, word, automatic: true})
    }
    if (additions.length) await sql`INSERT INTO words ${sql(additions)}`
  })
}
