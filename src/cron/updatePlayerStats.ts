/*
*  _____ _   ___   _____________ _     _____ 
* /  ___| | / | \ / / ___ \  _  \ |   |  ___|
* \ `--.| |/ / \ V /| |_/ / | | | |   | |__  
*  `--. \    \  \ / |    /| | | | |   |  __| 
* /\__/ / |\  \ | | | |\ \| |/ /| |___| |___ 
* \____/\_| \_/ \_/ \_| \_|___/ \_____|____/ 
*                                           
* Update stats for each player.                                     
*/

import fetch from 'node-fetch'
import { db } from '../db'
import { Game, Player } from '../models'

export async function updatePlayerStats() {
  const dids = await db()`SELECT DISTINCT did FROM games`

  for (const {did} of dids) {
    const games = (await Game.history(did)).reverse()
    let gamesWon = 0
    let gamesLost = 0
    let totalGuesses = 0
    let winCount = 0
    let currentStreak = 0
    let currentStreakBroken = false
    let streak = 0
    let maxStreak = 0

    for (const game of games) {
      if (game.status === 'Won') {
        gamesWon++
        winCount++
        totalGuesses += game.guesses.length
        streak++
        maxStreak = Math.max(maxStreak, streak)

        if (!currentStreakBroken) currentStreak++
      } else if (game.status === 'Lost') {
        gamesLost++
        streak = 0
        currentStreakBroken = true
      }
    }

    const avgScore = winCount > 0 ? totalGuesses / winCount : 0

    // Fetch username from PLC directory
    let username: string | undefined;
    try {
      const res = await fetch(`https://plc.directory/${encodeURIComponent(did)}`);
      if (res.ok) {
        const doc = await res.json() as any;
        const aka = Array.isArray(doc.alsoKnownAs) ? doc.alsoKnownAs[0] : null;
        if (aka) {
          username = aka.startsWith('at://') ? aka.split('at://')[1] : aka;
        }
      }
    } catch (err) {
      console.error(`Failed to fetch PLC doc for ${did}:`, err);
    }

    // Build update fields and include username if available
    const updateFields: Record<string, string | number> = { gamesWon, gamesLost, avgScore, currentStreak, maxStreak };
    if (username) updateFields.handle = username;
    await Player.update(did, updateFields)

    console.log(`Player ${did}: won=${gamesWon}, lost=${gamesLost}, avgScore=${avgScore}, currentStreak=${currentStreak}, maxStreak=${maxStreak}`)
  }

  console.log('Player stats update complete')
}
