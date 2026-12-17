import { calculateGameNumber } from '../utils/dateUtils'
import archive from '../archive.json'
import { db } from '../db'

interface Puzzle {
  gameNumber: number
  word: string
  gamesWon: number
  gamesLost: number
  avgScore: number
}

export default class Word {
  static async findOne({gameNumber}: {gameNumber: number}) {
    const [row] = await db()<Puzzle[]>`SELECT * FROM words WHERE "gameNumber"=${gameNumber}`
    return row
  }

  static list(limit?: number) {
    return db()<Puzzle[]>`SELECT * FROM words WHERE "gameNumber" < ${calculateGameNumber()} ORDER BY "gameNumber" LIMIT ${limit ?? null}`
  }

  static async neighbors(n: number, today: number) {
    const [row] = await db()`SELECT
      max("gameNumber") FILTER (WHERE "gameNumber" < ${n}) AS "previousGameNumber",
      min("gameNumber") FILTER (WHERE "gameNumber" > ${n} AND "gameNumber" <= ${today}) AS "nextGameNumber"
      FROM words`
    return row
  }

  static async target(gameNumber: number, today: number) {
    const existing = await Word.findOne({gameNumber})
    if (existing) return existing.word
    if (gameNumber !== today) return
    // Preserve the original cycling behavior only for unscheduled new days.
    const cycle = Object.values(archive)
    const word = cycle[(today - 1) % cycle.length]
    await db()`INSERT INTO words ("gameNumber", word) VALUES (${today}, ${word}) ON CONFLICT DO NOTHING`
    return (await Word.findOne({gameNumber}))?.word
  }
}
