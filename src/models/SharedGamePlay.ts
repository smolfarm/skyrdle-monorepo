import { db } from '../db'
import type { Progress } from './Game'

type Key = { did: string, shareCode: string }

export default class SharedGamePlay {
  did!: string
  shareCode!: string
  guesses!: Progress['guesses']
  status!: Progress['status']
  completedAt?: Date

  constructor(data: Key & Progress) { Object.assign(this, data) }

  static async findOne({did, shareCode}: Key) {
    const [row] = await db()<(Key & Progress)[]>`SELECT * FROM shared_plays WHERE did=${did} AND "shareCode"=${shareCode}`
    return row ? new SharedGamePlay(row) : null
  }

  async save() {
    const sql = db()
    const rows = await sql`INSERT INTO shared_plays (did,"shareCode",guesses,status,"completedAt")
      VALUES (${this.did},${this.shareCode},${sql.json(this.guesses)},${this.status},${this.completedAt ?? null})
      ON CONFLICT (did,"shareCode") DO UPDATE SET guesses=excluded.guesses,status=excluded.status,
        "completedAt"=excluded."completedAt"
      WHERE shared_plays.status='Playing' AND jsonb_array_length(shared_plays.guesses) < jsonb_array_length(excluded.guesses)
      RETURNING *`
    if (!rows.length) Object.assign(this, await SharedGamePlay.findOne(this))
  }
}
