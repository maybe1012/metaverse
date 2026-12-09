export interface KaraokeVideo {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}

export interface KaraokeSearchResult {
  /** false when no YouTube key is configured: the client falls back to pasting a URL. */
  available: boolean;
  videos: KaraokeVideo[];
  /** Set when the search could not run (for example the daily quota is used up). */
  notice?: string;
}

type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> }
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

const RESULT_LIMIT = 8;

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const KARAOKE_WORDS = /(mr|inst|instrumental|karaoke|노래방|반주|가라오케)/i;
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX = 300;
const cache = new Map<string, { at: number; videos: KaraokeVideo[] }>();

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'"
};

/** YouTube returns titles with HTML entities; React escapes on its own, so decode them. */
export function decodeHtmlEntities(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos|#39);/g, (m) => ENTITIES[m] ?? m);
}

/** Adds karaoke words unless the singer already asked for a backing track. */
export function buildKaraokeQuery(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!trimmed) return '';
  return KARAOKE_WORDS.test(trimmed) ? trimmed : `${trimmed} 노래방 MR`;
}

/**
 * YouTube's "embeddable" flag is not enough: some owners (karaoke labels in particular)
 * allow embedding only on their own sites. The embed page itself says whether the video
 * plays elsewhere, so ask it. Anything unclear counts as playable (the check must never
 * be the reason a search comes back empty).
 */
export async function isBlockedOnOtherSites(videoId: string, fetchImpl: FetchLike): Promise<boolean> {
  try {
    const res = await fetchImpl(`https://www.youtube.com/embed/${videoId}`, {
      signal: AbortSignal.timeout(4000),
      headers: { Referer: 'https://example.com/', 'Accept-Language': 'ko' }
    });
    if (!res.ok) return false;
    const html = await res.text();
    const match = /previewPlayabilityStatus\\?":\{\\?"status\\?":\\?"([A-Z_]+)/.exec(html);
    return Boolean(match && match[1] !== 'OK');
  } catch {
    return false;
  }
}

export function clearKaraokeSearchCache(): void {
  cache.clear();
}

/**
 * Searches YouTube for backing tracks. Only videos that allow playback on other sites
 * are requested, so the room's embedded player can actually play the result.
 */
export async function searchKaraokeVideos(
  rawQuery: string,
  apiKey = process.env.YOUTUBE_API_KEY,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
  now = Date.now()
): Promise<KaraokeSearchResult> {
  const key = apiKey?.trim();
  if (!key) return { available: false, videos: [] };

  const query = buildKaraokeQuery(rawQuery);
  if (!query) return { available: true, videos: [] };

  const cacheKey = query.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.at < CACHE_TTL_MS) {
    return { available: true, videos: cached.videos };
  }

  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('key', key);
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('maxResults', '15');
  url.searchParams.set('regionCode', 'KR');
  url.searchParams.set('relevanceLanguage', 'ko');
  url.searchParams.set('q', query);

  let res: Awaited<ReturnType<FetchLike>>;
  try {
    res = await fetchImpl(url.toString(), { signal: AbortSignal.timeout(6000) });
  } catch {
    return { available: true, videos: [], notice: '유튜브에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.' };
  }
  if (!res.ok) {
    return {
      available: true,
      videos: [],
      notice:
        res.status === 403
          ? '오늘 검색 가능 횟수를 모두 썼어요. 유튜브 주소를 직접 붙여 넣어 예약해 주세요.'
          : '유튜브 검색에 실패했어요. 잠시 후 다시 시도해 주세요.'
    };
  }

  const data = (await res.json()) as {
    items?: {
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
      };
    }[];
  };
  const found: KaraokeVideo[] = [];
  for (const item of data.items ?? []) {
    const videoId = item.id?.videoId ?? '';
    if (!VIDEO_ID_REGEX.test(videoId)) continue;
    found.push({
      videoId,
      title: decodeHtmlEntities(item.snippet?.title ?? '').slice(0, 120) || '제목 없음',
      channel: decodeHtmlEntities(item.snippet?.channelTitle ?? '').slice(0, 60),
      thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
    });
  }

  const blocked = await Promise.all(found.map((v) => isBlockedOnOtherSites(v.videoId, fetchImpl)));
  const videos = found.filter((_, idx) => !blocked[idx]).slice(0, RESULT_LIMIT);

  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(cacheKey, { at: now, videos });
  return { available: true, videos };
}
