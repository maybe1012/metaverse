export interface KaraokeSongLogRecord {
  id: string;
  userId: string;
  title: string;
  artist: string;
  youtubeUrl: string;
  keyOffset: number;
  memo: string;
  singCount: number;
  lastSungAt: Date;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Safely extracts an 11-character YouTube video ID from common YouTube URL formats.
 */
export function extractYoutubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (YOUTUBE_ID_REGEX.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0] ?? '';
      return YOUTUBE_ID_REGEX.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v') ?? '';
      if (YOUTUBE_ID_REGEX.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts') && parts[1]) {
        return YOUTUBE_ID_REGEX.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function sortFavoriteSongs(logs: KaraokeSongLogRecord[]): KaraokeSongLogRecord[] {
  return [...logs].sort((a, b) => {
    if (b.singCount !== a.singCount) return b.singCount - a.singCount;
    return new Date(b.lastSungAt).getTime() - new Date(a.lastSungAt).getTime();
  });
}
