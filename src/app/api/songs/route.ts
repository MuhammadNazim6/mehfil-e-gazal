import { readdir } from "node:fs/promises";
import path from "node:path";

// Lists the audio files you've placed in /public/songs, so the page knows
// which songs can play from your own recordings.
export async function GET() {
  const dir = path.join(process.cwd(), "public", "songs");
  const files = await readdir(dir).catch(() => [] as string[]);
  return Response.json({ files: files.filter((f) => /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f)) });
}
