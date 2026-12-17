import { db } from '../db'

export interface Progress {
  guesses: { letters: string[], evaluation: string[] }[]
  status: 'Playing' | 'Won' | 'Lost'
  completedAt?: Date
}
interface GameAttributes extends Progress {
  did: string
  targetWord: string
  gameNumber: number
  scoreHash?: string
  syncedToAtproto?: boolean
}

export default class Game {
  did!: string
  gameNumber!: number
  targetWord!: string
  guesses!: Progress['guesses']
  status!: Progress['status']
  scoreHash?: string
  completedAt?: Date
  syncedToAtproto = false

  constructor(data: GameAttributes) { Object.assign(this, data) }

  static async findOne({did, gameNumber}: {did: string, gameNumber: number}) {
    const [row] = await db()<GameAttributes[]>`SELECT * FROM games WHERE did=${did} AND "gameNumber"=${gameNumber}`
    return row ? new Game(row) : null
  }

  static history(did: string) {
    return db()<GameAttributes[]>`SELECT * FROM games WHERE did=${did} ORDER BY "gameNumber" DESC`
  }

  static async pendingSync() {
    const rows = await db()<GameAttributes[]>`SELECT * FROM games WHERE status <> 'Playing' AND NOT "syncedToAtproto"`
    return rows.map(row => new Game(row))
  }

  async save() {
    const sql = db()
    if (this.syncedToAtproto) {
      await sql`UPDATE games SET "syncedToAtproto"=true WHERE did=${this.did} AND "gameNumber"=${this.gameNumber}`
      return
    }
    const rows = await sql`INSERT INTO games (did,"gameNumber","targetWord",guesses,status,"completedAt","scoreHash")
      VALUES (${this.did},${this.gameNumber},${this.targetWord},${sql.json(this.guesses)},${this.status},
        ${this.completedAt ?? null},${this.scoreHash ?? null})
      ON CONFLICT (did,"gameNumber") DO UPDATE SET guesses=excluded.guesses, status=excluded.status,
        "completedAt"=excluded."completedAt", "scoreHash"=excluded."scoreHash"
      WHERE games.status='Playing' AND jsonb_array_length(games.guesses) < jsonb_array_length(excluded.guesses)
      RETURNING *`
    if (!rows.length) Object.assign(this, await Game.findOne(this))
  }
}

export type GameDocument = Game
export type GameModel = typeof Game
