import { db, initialize } from './src/db'
import dotenv from 'dotenv'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createApp } from './src/server-app'
import { Word, Game, Player, SharedGame, SharedGamePlay } from './src/models'
import syncToAtprotoService from './src/cron/syncToAtproto'
import { updateWordStats } from './src/cron/updateWordStats'
import { updatePlayerStats } from './src/cron/updatePlayerStats'

dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let validationWordList = new Set<string>()
let ready = false

const explicitOrigin = process.env.PUBLIC_ORIGIN || process.env.APP_ORIGIN
function getPublicOrigin(req: import('express').Request) {
  if (explicitOrigin) return explicitOrigin.replace(/\/$/, '')
  return `${req.protocol}://${req.get('host')}`
}

function loadValidationWordList() {
  const wordsData = fs.readFileSync(path.join(__dirname, 'src', 'words.json'), 'utf8')
  const wordsFromFile = JSON.parse(wordsData).words
  if (!Array.isArray(wordsFromFile) || wordsFromFile.length === 0) {
    throw new Error('words.json does not contain a non-empty words array')
  }

  validationWordList = new Set(wordsFromFile.map((w: string) => w.toUpperCase()))
  console.log(`Loaded ${validationWordList.size} words for validation.`)
}

async function start() {
  loadValidationWordList()
  await initialize()

  const app = createApp({
    validationWordList,
    Game,
    Word,
    Player,
    SharedGame,
    SharedGamePlay,
    getPublicOrigin,
    staticDir: path.join(__dirname, 'dist'),
    isReady: async () => ready && await db()`SELECT 1`.then(() => true, () => false),
  })

  const syncToAtproto = syncToAtprotoService.initSync(Game)
  const syncIntervalMs = syncToAtprotoService.SYNC_INTERVAL_MS

  setInterval(syncToAtproto, syncIntervalMs)
  setInterval(() => updateWordStats().catch(console.error), syncIntervalMs)
  setInterval(() => updatePlayerStats().catch(console.error), syncIntervalMs)

  const port = process.env.PORT || 4000
  app.listen(port, () => {
    ready = true
    console.log(`Skyrdle API listening on http://localhost:${port}`)

    setTimeout(() => {
      console.log('Running initial PostgreSQL to AT Protocol sync...')
      syncToAtproto()
      console.log('Running initial word stats update...')
      updateWordStats().catch(console.error)
      console.log('Running initial player stats update...')
      updatePlayerStats().catch(console.error)
    }, 2000)
  })
}

start().catch(err => {
  console.error('Failed to start Skyrdle API:', err)
  process.exit(1)
})
