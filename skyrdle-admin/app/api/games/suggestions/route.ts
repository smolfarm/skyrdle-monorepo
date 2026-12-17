import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import fs from "fs";
import path from "path";

function shuffleArray<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function loadAllowedWords(): string[] {
  try {
    const wordsPath = path.join(process.cwd(), "..", "src", "words.json");
    const file = fs.readFileSync(wordsPath, "utf8");
    const parsed = JSON.parse(file);
    if (!parsed || !Array.isArray(parsed.words)) {
      console.error("words.json does not contain a words array");
      return [];
    }
    return parsed.words.map((w: string) => w.trim()).filter((w: string) => w.length > 0);
  } catch (error) {
    console.error("Error loading words.json for suggestions:", error);
    return [];
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get("limit");

  try {
    const allowedWords = loadAllowedWords();
    if (!allowedWords.length) {
      return NextResponse.json(
        { error: "No allowed words loaded from words.json" },
        { status: 500 }
      );
    }

    const rows = await db()`SELECT word FROM words`;
    const existingSet = new Set(rows.map(row => row.word));

    const suggestions: string[] = [];
    for (const word of allowedWords) {
      const upper = word.toUpperCase();
      if (!existingSet.has(upper)) {
        suggestions.push(word);
      }
    }

    let result = shuffleArray(suggestions);
    if (limitParam) {
      const parsedLimit = parseInt(limitParam, 10);
      if (!Number.isNaN(parsedLimit) && parsedLimit > 0) {
        result = result.slice(0, parsedLimit);
      }
    }

    return NextResponse.json(
      result.map((word) => ({ word })),
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in admin games suggestions route:", error);
    return NextResponse.json(
      { error: "Error fetching game suggestions" },
      { status: 500 }
    );
  }
}
