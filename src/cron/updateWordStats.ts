import { db } from '../db'

export async function updateWordStats() {
  await db()`UPDATE words w SET "gamesWon"=s.wins, "gamesLost"=s.losses, "avgScore"=s.average
    FROM (
      SELECT "gameNumber",
        count(*) FILTER (WHERE status='Won') AS wins,
        count(*) FILTER (WHERE status='Lost') AS losses,
        coalesce(avg(jsonb_array_length(guesses)) FILTER (WHERE status='Won'),0) AS average
      FROM games GROUP BY "gameNumber"
    ) s WHERE w."gameNumber"=s."gameNumber"`
}
