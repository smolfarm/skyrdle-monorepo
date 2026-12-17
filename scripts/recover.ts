import { writeFile } from 'node:fs/promises'
import existing from '../src/archive.json'
import { recoverWord } from '../src/archive'
import { words } from '../src/words.json'

const did = 'did:plc:kn4dz4f67maytvsbcnbry36k' // kevinmarks.com
const collection = 'farm.smol.games.skyrdle.score'
const dictionary = new Set(words.map(w => w.toUpperCase()))

async function read(url: URL | string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`PDS request failed: ${response.status}`)
  return response.json()
}

const doc = await read('https://plc.directory/' + did)
const service = doc.service.find((s: {type: string}) => s.type === 'AtprotoPersonalDataServer')
const url = new URL('/xrpc/com.atproto.repo.listRecords', service.serviceEndpoint)
url.search = new URLSearchParams({repo: did, collection, limit: '100'}).toString()
const archive = new Map(Object.entries(existing).map(([n, word]) => [Number(n), word] as const))
let recovered = 0
const cursors = new Set<string>()
let total = 0
while (true) {
  const { records, cursor } = await read(url)
  for (const { value } of records) {
    total++
    const n = value.gameNumber
    const word = recoverWord(value, dictionary)
    if (!word) {
      console.warn('Unresolved puzzle', n)
      continue
    }
    if (archive.has(n) && archive.get(n) !== word) throw new Error('Conflicting puzzle ' + n)
    archive.set(n, word)
    recovered++
  }
  if (!cursor) break
  if (cursors.has(cursor)) throw new Error('Repeated PDS cursor')
  cursors.add(cursor)
  url.searchParams.set('cursor', cursor)
}
if (!recovered) throw new Error('No puzzles recovered')
await writeFile(new URL('../src/archive.json', import.meta.url),
  JSON.stringify(Object.fromEntries(archive), null, 2) + '\n')
console.log(`Recovered ${recovered} puzzles from ${total} records. Archive contains ${archive.size} puzzles.`)
