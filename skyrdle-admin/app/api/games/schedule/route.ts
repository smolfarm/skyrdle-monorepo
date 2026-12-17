import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import fs from "fs";
import path from "path";

function loadAllowedWords(): Set<string> {
  try {
    const wordsPath = path.join(process.cwd(), "..", "src", "words.json");
    const file = fs.readFileSync(wordsPath, "utf8");
    const parsed = JSON.parse(file);
    if (!parsed || !Array.isArray(parsed.words)) {
      console.error("words.json does not contain a words array");
      return new Set();
    }
    return new Set(
      parsed.words
        .map((w: string) => w.trim().toUpperCase())
        .filter((w: string) => w.length > 0)
    );
  } catch (error) {
    console.error("Error loading words.json for scheduling:", error);
    return new Set();
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const inputWord = (body?.word || "").toString().trim().toUpperCase();

    if (!inputWord) {
      return NextResponse.json({ error: "Word is required" }, { status: 400 });
    }

    const allowedWords = loadAllowedWords();
    if (!allowedWords.size) {
      return NextResponse.json(
        { error: "Allowed words list unavailable" },
        { status: 500 }
      );
    }

    if (!allowedWords.has(inputWord)) {
      return NextResponse.json(
        { error: "Word is not in the allowed list" },
        { status: 400 }
      );
    }

    const created = await db().begin(async sql => {
      await sql`LOCK TABLE words IN SHARE ROW EXCLUSIVE MODE`;
      const [row] = await sql`
        INSERT INTO words ("gameNumber", word)
        SELECT coalesce(
          (SELECT min("gameNumber") FROM words
            WHERE automatic AND "gameNumber" >
              (now() AT TIME ZONE 'America/New_York')::date - date '2025-06-13' + 1),
          greatest(
            coalesce((SELECT max("gameNumber") FROM words), 0) + 1,
            (now() AT TIME ZONE 'America/New_York')::date - date '2025-06-13' + 1
          )
        ), ${inputWord}
        WHERE NOT EXISTS (SELECT 1 FROM words WHERE word = ${inputWord})
        ON CONFLICT ("gameNumber") DO UPDATE SET word = excluded.word, automatic = false
        WHERE words.automatic
        RETURNING "gameNumber", word`;
      return row;
    });
    if (!created) {
      return NextResponse.json({ error: "Word already scheduled" }, { status: 400 });
    }
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("Error scheduling new game word:", error);
    return NextResponse.json(
      { error: "Failed to schedule word" },
      { status: 500 }
    );
  }
}
