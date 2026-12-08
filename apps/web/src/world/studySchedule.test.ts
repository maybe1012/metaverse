import { describe, expect, it } from 'vitest';
import { evaluateCoStudierSchedule, type CoStudierWaypointConfig } from './studySchedule';

const SAMPLE_CONFIG: CoStudierWaypointConfig = {
  seatPos: [-3.2, -1.04],
  aislePos: [-3.2, -0.25],
  doorPos: [0, 4.3],
  breakPos: [-1.4, 5.9],
  phaseOffset: 0,
  cycleDuration: 44
};

describe('evaluateCoStudierSchedule', () => {
  it('starts seated studying at desk and transitions cleanly to tea sipping', () => {
    const study = evaluateCoStudierSchedule(4, SAMPLE_CONFIG);
    expect(study.activity).toBe('studying');
    expect(study.poseMode).toBe('study-seated');
    expect(study.isMoving).toBe(false);

    const sip = evaluateCoStudierSchedule(24, SAMPLE_CONFIG);
    expect(sip.activity).toBe('sipping');
    expect(sip.poseMode).toBe('study-seated');
    expect(sip.studyPhase).toBe('sipping');
  });

  it('walks out for a break and walks back to resume seated studying', () => {
    const walkOut = evaluateCoStudierSchedule(30, SAMPLE_CONFIG);
    expect(walkOut.activity).toBe('walking-out');
    expect(walkOut.poseMode).toBe('stand');
    expect(walkOut.isMoving).toBe(true);

    const onBreak = evaluateCoStudierSchedule(35, SAMPLE_CONFIG);
    expect(onBreak.activity).toBe('break');
    expect(onBreak.isMoving).toBe(false);
    expect(onBreak.x).toBeCloseTo(-1.4, 2);
    expect(onBreak.z).toBeCloseTo(5.9, 2);

    const walkBack = evaluateCoStudierSchedule(40, SAMPLE_CONFIG);
    expect(walkBack.activity).toBe('walking-back');
    expect(walkBack.isMoving).toBe(true);
  });
});
