import { describe, expect, it } from 'vitest';
import {
  extractYoutubeVideoId,
  sortFavoriteSongs,
  type KaraokeSongLogRecord
} from './karaokeUtils.js';

describe('karaokeUtils', () => {
  it('safely extracts valid YouTube video IDs and rejects invalid URLs', () => {
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ'
    );
    expect(extractYoutubeVideoId('https://youtu.be/ByXuk9QqQkk?si=abc')).toBe('ByXuk9QqQkk');
    expect(extractYoutubeVideoId('javascript:alert(1)')).toBeNull();
  });

  it('sorts favorite songs by singCount descending then recency', () => {
    const logs: KaraokeSongLogRecord[] = [
      {
        id: '1',
        userId: 'u1',
        title: '밤양갱',
        artist: '비비',
        youtubeUrl: '',
        keyOffset: 0,
        memo: '',
        singCount: 2,
        lastSungAt: new Date('2026-12-07T10:00:00Z')
      },
      {
        id: '2',
        userId: 'u1',
        title: '벚꽃 엔딩',
        artist: '버스커 버스커',
        youtubeUrl: '',
        keyOffset: 0,
        memo: '',
        singCount: 5,
        lastSungAt: new Date('2026-12-06T10:00:00Z')
      }
    ];
    const sorted = sortFavoriteSongs(logs);
    expect(sorted[0]?.title).toBe('벚꽃 엔딩');
  });
});
