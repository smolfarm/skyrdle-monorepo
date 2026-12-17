import { db } from '../db'

export default class Player {
  static leaderboard() {
    return db()`SELECT * FROM players ORDER BY "currentStreak" DESC`
  }

  static async update(did: string, stats: Record<string, string | number>) {
    const sql = db()
    await sql`INSERT INTO players ${sql({ did, ...stats })}
      ON CONFLICT (did) DO UPDATE SET ${sql(stats)}, "updatedAt"=now()`
  }
}
