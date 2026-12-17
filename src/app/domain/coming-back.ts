import { State } from 'ts-fsrs';
import type { Card } from './db';
import { availableAt, endOfStudyDay } from './study-day';

const MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;

export function comingBackLabel(cards: readonly Card[], now: number): string | null {
  const end = endOfStudyDay(now);
  const times = cards
    .filter((card) => card.state !== State.New)
    .map((card) => availableAt(card))
    .filter((time) => time > now && time < end);
  if (times.length === 0) return null;
  const minutes = Math.ceil((Math.min(...times) - now) / MINUTE);
  const count = times.filter((time) => time <= now + minutes * MINUTE).length;
  return `${subject(count)} ${whenLabel(minutes, now)}`;
}

function subject(count: number): string {
  return count === 1 ? '1 cartão volta' : `${count} cartões voltam`;
}

function whenLabel(minutes: number, now: number): string {
  if (minutes < MINUTES_PER_HOUR) return `em ${minutes} min`;
  const at = new Date(now + minutes * MINUTE);
  const hours = String(at.getHours()).padStart(2, '0');
  const mins = String(at.getMinutes()).padStart(2, '0');
  return `às ${hours}:${mins}`;
}
