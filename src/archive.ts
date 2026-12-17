import { evaluateGuess } from './utils/evaluateGuess'

type Score = {
  gameNumber: number
  isWin: boolean
  guesses: { letters: string[], evaluation: string[] }[]
}

export function recoverWord(score: Score, dictionary: Set<string>) {
  if (!Number.isSafeInteger(score.gameNumber) || score.gameNumber < 1 ||
      !Array.isArray(score.guesses) || !score.guesses.length || score.guesses.length > 6 ||
      typeof score.isWin !== 'boolean' || (!score.isWin && score.guesses.length !== 6)) return

  const rows = score.guesses.map(g => ({
    guess: g.letters.join('').toUpperCase(),
    result: g.evaluation.join(',')
  }))
  if (rows.some(row => !/^[A-Z]{5}$/.test(row.guess))) return

  const matches = (word: string) => rows.every(({guess, result}, index) =>
    (word === guess) === (score.isWin && index === rows.length - 1) &&
    evaluateGuess(guess, word).join(',') === result)
  if (score.isWin) {
    const word = rows[rows.length - 1].guess
    return dictionary.has(word) && matches(word) ? word : undefined
  }
  const candidates = [...dictionary].filter(matches)
  return candidates.length === 1 ? candidates[0] : undefined
}
