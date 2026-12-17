import { afterEach, describe, expect, it, vi } from 'vitest';
import { studyClockOffset } from './study-day';

const HOUR = 3_600_000;

function studyDate(isoInstant: string): string {
  const instant = Date.parse(isoInstant);
  return new Date(instant + studyClockOffset(instant)).toISOString().slice(0, 10);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('studyClockOffset', () => {
  it('desloca pelo fuso de Brasília e pela virada das 4h', () => {
    vi.stubEnv('TZ', 'America/Sao_Paulo');

    expect(studyClockOffset(Date.parse('2026-12-10T12:00:00Z'))).toBe(-7 * HOUR);
  });

  it('desloca pelo fuso de Tóquio e pela virada das 4h', () => {
    vi.stubEnv('TZ', 'Asia/Tokyo');

    expect(studyClockOffset(Date.parse('2026-12-10T12:00:00Z'))).toBe(5 * HOUR);
  });

  it('mantém no dia de estudo anterior o que acontece até 3h59 no horário local', () => {
    vi.stubEnv('TZ', 'America/Sao_Paulo');

    expect(studyDate('2026-12-10T03:59:00-03:00')).toBe('2026-12-09');
  });

  it('começa o dia de estudo às 4h no horário local', () => {
    vi.stubEnv('TZ', 'America/Sao_Paulo');

    expect(studyDate('2026-12-10T04:00:00-03:00')).toBe('2026-12-10');
  });

  it('mantém no mesmo dia de estudo o que acontece depois das 21h, quando a data UTC já virou', () => {
    vi.stubEnv('TZ', 'America/Sao_Paulo');

    expect(studyDate('2026-12-10T23:30:00-03:00')).toBe('2026-12-10');
  });
});
