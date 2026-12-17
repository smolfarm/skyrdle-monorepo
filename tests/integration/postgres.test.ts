// @vitest-environment node
import { expect, it } from 'vitest'
import request from 'supertest'
import { randomUUID } from 'node:crypto'
import { calculateGameNumber } from '../../src/utils/dateUtils'
import archive from '../../src/archive.json'
import { db, initialize } from '../../src/db'
import { Game, Player, SharedGame, SharedGamePlay, Word } from '../../src/models'
import { createApp } from '../../src/server-app'
import { updateWordStats } from '../../src/cron/updateWordStats'

it.skipIf(!process.env.TEST_DATABASE_URL)('persists the archive, daily games, stats and shared plays', async () => {
  const schema = 'test_' + randomUUID().replaceAll('-', '')
  const url = new URL(process.env.TEST_DATABASE_URL!)
  url.searchParams.set('search_path', schema)
  process.env.DATABASE_URL = url.href
  const sql = db()
  await sql`CREATE SCHEMA ${sql(schema)}`
  try {
    await initialize()
    const [future] = await sql`SELECT "gameNumber" FROM words WHERE automatic ORDER BY "gameNumber" DESC LIMIT 1`
    if (future && future.gameNumber > calculateGameNumber()) {
      await sql`DELETE FROM words WHERE "gameNumber" = 266`
      await sql`UPDATE words SET word = 'WAKER' WHERE "gameNumber" = ${future.gameNumber}`
      await initialize()
      expect((await Word.findOne({gameNumber: 266})).word).toBe('WAKER')
      expect((await Word.findOne({gameNumber: future.gameNumber})).word).not.toBe('WAKER')
    }
    const schedule = await sql`SELECT "gameNumber", word FROM words WHERE automatic ORDER BY "gameNumber"`
    await initialize()
    expect(await sql`SELECT "gameNumber", word FROM words WHERE automatic ORDER BY "gameNumber"`).toEqual(schedule)
    const unique = new Set(schedule.map(row => row.word))
    expect(unique.size).toBe(schedule.length)
    for (const word of Object.values(archive)) expect(unique.has(word)).toBe(false)
    const app = createApp({
      Game, Player, Word, SharedGame, SharedGamePlay,
      validationWordList: new Set(['MANGO', 'BRISK']),
      getPublicOrigin: () => 'http://localhost',
    })
    const api = request(app)
    const did = 'did:plc:test'
    const current = await api.get('/api/game').query({did}).expect(200)
    const today = current.body.gameNumber
    if (today <= 1663) {
      expect(schedule).toHaveLength(1663 - today + 1)
      expect(schedule[0].gameNumber).toBe(today)
    }
    const publicStats = await api.get('/api/games/stats').expect(200)
    expect(publicStats.body.every((row: {gameNumber: number}) => row.gameNumber < today)).toBe(true)
    const previous = Math.max(...Object.keys(archive).map(Number).filter(n => n < current.body.gameNumber))
    expect(current.body.previousGameNumber).toBe(previous)
    await sql`DELETE FROM words WHERE "gameNumber" = 2`
    await api.get('/api/game/2').query({did}).expect(404)
    const first = await api.get('/api/game/1').query({did}).expect(200)
    expect(first.body.nextGameNumber).toBe(3)
    expect(first.body.targetWord).toBeUndefined()
    await api.post('/api/guess').send({did, gameNumber: 1, guess: 'BRISK'}).expect(200)
    await api.post('/api/guess').send({did, gameNumber: 1, guess: 'MANGO'}).expect(200)
    const game = await api.get('/api/game/1').query({did}).expect(200)
    expect(game.body.status).toBe('Won')
    expect(game.body.guesses).toHaveLength(2)
    const [pending] = await Game.pendingSync()
    pending.syncedToAtproto = true
    await pending.save()
    expect(await Game.pendingSync()).toHaveLength(0)
    await updateWordStats()
    expect(await Word.findOne({gameNumber: 1})).toMatchObject({gamesWon: 1, avgScore: 2})
    const stats = {gamesWon: 1, gamesLost: 0, avgScore: 2, currentStreak: 1, maxStreak: 1}
    await Player.update(did, stats)
    await Player.update(did, {...stats, handle: 'example.test'})
    expect((await Player.leaderboard())[0].handle).toBe('example.test')
    const shared = await api.post('/api/shared-games').send({did, targetWord: 'MANGO'}).expect(201)
    const path = '/api/shared-games/' + shared.body.shareCode
    await api.patch(path).send({did, title: 'Shared'}).expect(200)
    await api.post(path + '/guess').send({did, guess: 'MANGO'}).expect(200)
    const play = await api.get(path).query({did}).expect(200)
    expect(play.body.status).toBe('Won')
  } finally {
    await sql`DROP SCHEMA ${sql(schema)} CASCADE`
    await sql.end()
  }
})
