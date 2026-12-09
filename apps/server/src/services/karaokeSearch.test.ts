import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildKaraokeQuery,
  clearKaraokeSearchCache,
  decodeHtmlEntities,
  searchKaraokeVideos
} from './karaokeSearch.js';

const embedPage = (status: string) => `<script>x = "{\\"previewPlayabilityStatus\\":{\\"status\\":\\"${status}\\",\\"reason\\":\\"r\\"}}"</script>`;

/** Answers the search API with `body`; embed pages say OK unless listed in `blockedIds`. */
function fakeFetch(body: unknown, status = 200, blockedIds: string[] = []) {
  const calls: string[] = [];
  const impl = async (url: string) => {
    if (url.includes('/embed/')) {
      const id = url.split('/embed/')[1] ?? '';
      return {
        ok: true,
        status: 200,
        json: async () => ({}),
        text: async () => embedPage(blockedIds.includes(id) ? 'UNPLAYABLE' : 'OK')
      };
    }
    calls.push(url);
    return { ok: status >= 200 && status < 300, status, json: async () => body, text: async () => '' };
  };
  return { impl, calls };
}

describe('karaoke search', () => {
  beforeEach(() => clearKaraokeSearchCache());

  it('adds karaoke words only when the query has none', () => {
    expect(buildKaraokeQuery('  밤양갱  ')).toBe('밤양갱 노래방 MR');
    expect(buildKaraokeQuery('밤양갱 MR')).toBe('밤양갱 MR');
    expect(buildKaraokeQuery('벚꽃 엔딩 노래방')).toBe('벚꽃 엔딩 노래방');
    expect(buildKaraokeQuery('   ')).toBe('');
  });

  it('decodes the entities YouTube puts in titles', () => {
    expect(decodeHtmlEntities('Tom &amp; Jerry &#39;MR&#39; &quot;live&quot;')).toBe(`Tom & Jerry 'MR' "live"`);
  });

  it('reports unavailable without a key and never calls YouTube', async () => {
    const { impl, calls } = fakeFetch({});
    expect(await searchKaraokeVideos('밤양갱', '', impl)).toEqual({ available: false, videos: [] });
    expect(calls).toHaveLength(0);
  });

  it('asks only for embeddable videos, maps results and drops malformed ids', async () => {
    const { impl, calls } = fakeFetch({
      items: [
        { id: { videoId: 'yckntxi09C8' }, snippet: { title: '[TJ노래방] 밤양갱 &amp; 비비', channelTitle: 'TJ' } },
        { id: { videoId: 'bad"id' }, snippet: { title: 'x' } },
        { id: {}, snippet: { title: 'channel result' } }
      ]
    });
    const result = await searchKaraokeVideos('밤양갱', 'KEY', impl);
    expect(result.available).toBe(true);
    expect(result.videos).toEqual([
      {
        videoId: 'yckntxi09C8',
        title: '[TJ노래방] 밤양갱 & 비비',
        channel: 'TJ',
        thumbnail: 'https://i.ytimg.com/vi/yckntxi09C8/mqdefault.jpg'
      }
    ]);
    const asked = new URL(calls[0]);
    expect(asked.searchParams.get('videoEmbeddable')).toBe('true');
    expect(asked.searchParams.get('type')).toBe('video');
    expect(asked.searchParams.get('q')).toBe('밤양갱 노래방 MR');
  });

  it('drops videos whose owner blocks playback on other sites', async () => {
    const { impl } = fakeFetch(
      {
        items: [
          { id: { videoId: 'yckntxi09C8' }, snippet: { title: 'blocked label video' } },
          { id: { videoId: 'RpMRxU4CDyQ' }, snippet: { title: 'playable MR' } }
        ]
      },
      200,
      ['yckntxi09C8']
    );
    const result = await searchKaraokeVideos('밤양갱', 'KEY', impl);
    expect(result.videos.map((v) => v.videoId)).toEqual(['RpMRxU4CDyQ']);
  });

  it('keeps a video when the playability check itself fails', async () => {
    const impl = async (url: string) => {
      if (url.includes('/embed/')) throw new Error('timeout');
      return {
        ok: true,
        status: 200,
        json: async () => ({ items: [{ id: { videoId: 'RpMRxU4CDyQ' }, snippet: { title: 'a' } }] }),
        text: async () => ''
      };
    };
    expect((await searchKaraokeVideos('밤양갱', 'KEY', impl)).videos).toHaveLength(1);
  });

  it('serves a repeated search from the cache to save quota', async () => {
    const { impl, calls } = fakeFetch({ items: [{ id: { videoId: 'yckntxi09C8' }, snippet: { title: 'a' } }] });
    await searchKaraokeVideos('밤양갱', 'KEY', impl, 1000);
    await searchKaraokeVideos(' 밤양갱 ', 'KEY', impl, 2000);
    expect(calls).toHaveLength(1);
    await searchKaraokeVideos('밤양갱', 'KEY', impl, 1000 + 31 * 60 * 1000);
    expect(calls).toHaveLength(2);
  });

  it('explains a used-up quota and does not cache the failure', async () => {
    const failing = fakeFetch({}, 403);
    const result = await searchKaraokeVideos('밤양갱', 'KEY', failing.impl);
    expect(result.videos).toEqual([]);
    expect(result.notice).toContain('횟수');
    const ok = fakeFetch({ items: [{ id: { videoId: 'yckntxi09C8' }, snippet: { title: 'a' } }] });
    expect((await searchKaraokeVideos('밤양갱', 'KEY', ok.impl)).videos).toHaveLength(1);
  });

  it('survives a network error', async () => {
    const result = await searchKaraokeVideos('밤양갱', 'KEY', async () => {
      throw new Error('offline');
    });
    expect(result).toMatchObject({ available: true, videos: [] });
    expect(result.notice).toBeTruthy();
  });
});
