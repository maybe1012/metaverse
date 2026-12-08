import { describe, expect, it } from 'vitest';
import { computeStudyStats, type StudySessionRecord } from './studyStats.js';

function makeSession(
  id: string,
  subject: string,
  durationSeconds: number,
  daysAgo: number,
  focusScore = 5,
  now = new Date('2026-12-08T12:00:00')
): StudySessionRecord {
  const startedAt = new Date(now);
  startedAt.setDate(startedAt.getDate() - daysAgo);
  return {
    id,
    userId: 'u1',
    subject,
    memo: '',
    durationSeconds,
    focusScore,
    startedAt,
    endedAt: startedAt
  };
}

describe('computeStudyStats', () => {
  const now = new Date('2026-12-08T15:00:00');

  it('aggregates today totals, subject shares, and weekly chart points', () => {
    const sessions: StudySessionRecord[] = [
      makeSession('1', '개발', 1800, 0, 5, now),
      makeSession('2', '영어', 600, 0, 4, now),
      makeSession('3', '개발', 1200, 1, 5, now)
    ];

    const stats = computeStudyStats(sessions, now);
    expect(stats.todaySeconds).toBe(2400);
    expect(stats.totalSeconds).toBe(3600);
    expect(stats.sessionCount).toBe(3);
    expect(stats.averageFocusScore).toBe(4.7);
    expect(stats.streakDays).toBe(2);
    expect(stats.weeklyDaily).toHaveLength(7);
    expect(stats.weeklyDaily[6]?.label).toBe('오늘');
    expect(stats.weeklyDaily[6]?.seconds).toBe(2400);
    expect(stats.bySubject[0]).toEqual({
      subject: '개발',
      seconds: 3000,
      percentage: 83
    });
  });

  it('handles empty session list safely', () => {
    const stats = computeStudyStats([], now);
    expect(stats.todaySeconds).toBe(0);
    expect(stats.streakDays).toBe(0);
    expect(stats.bySubject).toEqual([]);
    expect(stats.weeklyDaily).toHaveLength(7);
  });
});
