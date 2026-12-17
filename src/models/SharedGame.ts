import { db } from '../db'

interface SharedGameAttributes {
  shareCode: string
  creatorDid: string
  targetWord: string
  title?: string
  createdAt?: Date
}

export default class SharedGame {
  shareCode!: string
  creatorDid!: string
  targetWord!: string
  title?: string
  createdAt?: Date

  constructor(data: SharedGameAttributes) { Object.assign(this, data) }

  static async findOne({shareCode}: {shareCode: string}) {
    const [row] = await db()<SharedGameAttributes[]>`SELECT * FROM shared_games WHERE "shareCode"=${shareCode}`
    return row ? new SharedGame(row) : null
  }

  static byCreator(did: string) {
    return db()<SharedGameAttributes[]>`SELECT * FROM shared_games WHERE "creatorDid"=${did} ORDER BY "createdAt" DESC`
  }

  async save() {
    const sql = db()
    if (this.createdAt) {
      await sql`UPDATE shared_games SET title=${this.title ?? ''} WHERE "shareCode"=${this.shareCode}`
    } else {
      const [row] = await sql`INSERT INTO shared_games ("shareCode","creatorDid","targetWord",title)
        VALUES (${this.shareCode},${this.creatorDid},${this.targetWord},${this.title ?? ''}) RETURNING *`
      Object.assign(this, row)
    }
  }
}
export type SharedGameDocument = SharedGameAttributes
