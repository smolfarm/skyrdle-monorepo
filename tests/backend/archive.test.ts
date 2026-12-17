import { describe, expect, it } from 'vitest'
import { recoverWord } from '../../src/archive'
import { evaluateGuess } from '../../src/utils/evaluateGuess'

const dictionary = new Set(['MANGO', 'MANGA', 'BRISK'])
const row = (guess: string) => ({letters: [...guess], evaluation: evaluateGuess(guess, 'MANGO')})

describe('PDS puzzle recovery', () => {
  it('checks a winning guess against every earlier row', () => {
    const score = {gameNumber: 1, isWin: true, guesses: [row('BRISK'), row('MANGO')]}
    expect(recoverWord(score, dictionary)).toBe('MANGO')
    score.guesses[0].evaluation[0] = 'correct'
    expect(recoverWord(score, dictionary)).toBeUndefined()
  })

  it('only accepts a loss if the feedback has exactly one solution', () => {
    const guesses = Array.from({length: 6}, () => row('BRISK'))
    const score = {gameNumber: 1, isWin: false, guesses}
    expect(recoverWord(score, dictionary)).toBeUndefined()
    guesses[5] = row('MANGA')
    expect(recoverWord(score, dictionary)).toBe('MANGO')
  })
})
