import { vi } from 'vitest'

function createSaveableDoc(data: Record<string, any>) {
  const doc: Record<string, any> = {
    ...data,
  }
  doc.save = vi.fn().mockImplementation(async () => doc)
  return doc
}

export function mockGameDoc(data: {
  did: string
  targetWord: string
  guesses?: { letters: string[]; evaluation: string[] }[]
  status?: string
  gameNumber: number
}) {
  const doc: Record<string, unknown> = {
    did: data.did,
    targetWord: data.targetWord,
    guesses: data.guesses ?? [],
    status: data.status ?? 'Playing',
    gameNumber: data.gameNumber,
  }
  doc.save = vi.fn().mockImplementation(async () => doc)
  return doc
}

export function createMockGameModel() {
  const instances: any[] = []

  const MockGame: any = vi.fn().mockImplementation((data: any) => {
    const doc = createSaveableDoc({
      ...data,
      guesses: data.guesses || [],
      status: data.status || 'Playing',
    })
    instances.push(doc)
    return doc
  })

  MockGame.findOne = vi.fn().mockResolvedValue(null)
  MockGame.history = vi.fn().mockResolvedValue([])
  MockGame._instances = instances

  return MockGame
}

export function createMockWordModel() {
  return { findOne: vi.fn().mockResolvedValue(null), list: vi.fn().mockResolvedValue([]) }
}

export function createMockPlayerModel() {
  return { leaderboard: vi.fn().mockResolvedValue([]) }
}

export function createMockSharedGameModel() {
  const instances: any[] = []

  const MockSharedGame: any = vi.fn().mockImplementation((data: any) => {
    const doc = createSaveableDoc({
      ...data,
      title: data.title || '',
      createdAt: data.createdAt || new Date(),
    })
    instances.push(doc)
    return doc
  })

  MockSharedGame.findOne = vi.fn().mockResolvedValue(null)
  MockSharedGame.byCreator = vi.fn().mockResolvedValue([])
  MockSharedGame._instances = instances

  return MockSharedGame
}

export function createMockSharedGamePlayModel() {
  const instances: any[] = []

  const MockSharedGamePlay: any = vi.fn().mockImplementation((data: any) => {
    const doc = createSaveableDoc({
      ...data,
      guesses: data.guesses || [],
      status: data.status || 'Playing',
    })
    instances.push(doc)
    return doc
  })

  MockSharedGamePlay.findOne = vi.fn().mockResolvedValue(null)
  MockSharedGamePlay._instances = instances

  return MockSharedGamePlay
}
