import type { Sher, Song } from "@/data/mehfil";
import { albumArt, type SpAlbum, type SpTrack } from "./spotify";

/** Anything that can be on the stage: a programme song or a farmaish (request). */
export type StageItem = {
  key: string;
  title: string;
  singers: string;
  poet?: string;
  source?: string;
  year?: string;
  mood?: Song["mood"];
  note?: string;
  sher?: Sher;
  src?: string;
  youtubeId?: string;
  spotifyUri?: string;
  image?: string;
  programme?: boolean;
};

export const fromSong = (s: Song): StageItem => ({
  key: s.id,
  title: s.title,
  singers: s.singers,
  poet: s.poet,
  source: s.source,
  year: s.year ? String(s.year) : undefined,
  mood: s.mood,
  note: s.note,
  sher: s.sher,
  src: s.src ?? `/songs/${s.id}.mp3`,
  youtubeId: s.youtubeId,
  spotifyUri: s.spotifyUri,
  programme: true,
});

export const fromSpotify = (t: SpTrack, album?: SpAlbum): StageItem => {
  const albumName = album?.name ?? t.album?.name;
  const year = (album?.release_date ?? t.album?.release_date)?.slice(0, 4);
  return {
    key: `sp:${t.id}`,
    title: t.name,
    singers: t.artists.map((a) => a.name).join(", "),
    source: albumName,
    year,
    note: albumName ? `From “${albumName}”${year ? `, ${year}` : ""}.` : undefined,
    spotifyUri: t.uri,
    image: albumArt(album?.images ?? t.album?.images ?? []),
  };
};

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

export type YtResult = { id: string; title: string; channel: string; thumb?: string };
export const fromYouTube = (v: YtResult): StageItem => ({
  key: `yt:${v.id}`,
  title: decode(v.title),
  singers: decode(v.channel),
  note: `On YouTube, from ${decode(v.channel)}.`,
  youtubeId: v.id,
  image: v.thumb,
});
