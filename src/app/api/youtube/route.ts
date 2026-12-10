// YouTube search for the Khazana, via the YouTube Data API v3.
// Optional: needs YOUTUBE_API_KEY in .env.local (each search costs 100 of the
// free 10,000 daily quota units, so about 100 searches a day).

export async function GET(req: Request) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return Response.json({ error: "YOUTUBE_API_KEY is not set" }, { status: 501 });

  const q = new URL(req.url).searchParams.get("q")?.trim();
  if (!q) return Response.json({ items: [] });

  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    maxResults: "15",
    q,
    key,
  });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  if (!res.ok) return Response.json({ error: `YouTube ${res.status}` }, { status: 502 });

  const data = (await res.json()) as {
    items: { id: { videoId: string }; snippet: { title: string; channelTitle: string; thumbnails: { medium?: { url: string } } } }[];
  };
  return Response.json({
    items: data.items.map((i) => ({
      id: i.id.videoId,
      title: i.snippet.title,
      channel: i.snippet.channelTitle,
      thumb: i.snippet.thumbnails.medium?.url,
    })),
  });
}
