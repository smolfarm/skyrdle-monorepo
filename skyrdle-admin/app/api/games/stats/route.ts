import { NextResponse } from "next/server";
import { db } from "../../../lib/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get("limit");

  try {
    const limit = Number.parseInt(limitParam ?? "", 10);
    const data = await db()`
      SELECT "gameNumber", word, "gamesWon", "gamesLost", "avgScore"
      FROM words ORDER BY "gameNumber" LIMIT ${limit > 0 ? limit : null}`;
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Error in admin games stats route:", error);
    return NextResponse.json(
      { error: "Error fetching game stats" },
      { status: 500 }
    );
  }
}
