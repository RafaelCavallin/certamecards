import { State } from 'ts-fsrs';
import { iso } from './dates';
import type { Card } from './db';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const DAY_ROLLOVER_HOUR = 4;

/**
 * O `ts-fsrs` conta os dias entre revisões pela data em UTC, que no Brasil
 * vira às 21h. Somar este deslocamento ao instante faz a data em UTC ser o
 * dia de estudo local, que começa às 4h; subtraí-lo devolve o instante real.
 */
export function studyClockOffset(instant: number): number {
  const timeZoneOffset = -new Date(instant).getTimezoneOffset() * MINUTE;
  return timeZoneOffset - DAY_ROLLOVER_HOUR * HOUR;
}

function studyDayStartDate(instant: number): Date {
  const date = new Date(instant);
  if (date.getHours() < DAY_ROLLOVER_HOUR) date.setDate(date.getDate() - 1);
  date.setHours(DAY_ROLLOVER_HOUR, 0, 0, 0);
  return date;
}

export function startOfStudyDay(now: number = Date.now()): number {
  return studyDayStartDate(now).getTime();
}

export function endOfStudyDay(now: number = Date.now()): number {
  const date = studyDayStartDate(now);
  date.setDate(date.getDate() + 1);
  return date.getTime();
}

export function studyDayKey(instant: number): string {
  return iso(studyDayStartDate(instant));
}

export function availableAt(card: Card): number {
  return card.state === State.Review ? startOfStudyDay(card.due) : card.due;
}
