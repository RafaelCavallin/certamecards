import { State } from 'ts-fsrs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDeck, makeTaggedCard } from '../../test/card-fixtures';
import { resetDb } from '../../test/db-helpers';
import { db, type Card } from './db';
import { answer } from './scheduler';

const DAY = 86_400_000;
const CARD_ID = 'c1';
const STABILITY = 2.3;
const DECK = makeDeck('deck-1');
const REVIEWED_AT_2130_BRASILIA = Date.parse('2026-12-10T00:30:00Z');
const REVIEWED_AT_2000_BRASILIA = Date.parse('2026-12-09T23:00:00Z');
const NEXT_MORNING_0700_BRASILIA = new Date('2026-12-10T10:00:00Z');
const NEXT_EVENING_2130_BRASILIA = new Date('2026-12-11T00:30:00Z');

async function seedOneDayCard(lastReview: number): Promise<Card> {
  const card = makeTaggedCard(CARD_ID, [], {
    state: State.Review,
    stability: STABILITY,
    difficulty: 5,
    reps: 3,
    scheduledDays: 1,
    lastReview,
    due: lastReview + DAY,
  });
  await db.cards.add(card);
  return card;
}

async function storedStability(): Promise<number> {
  return (await db.cards.get(CARD_ID))!.stability;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(async () => {
  vi.useRealTimers();
  await resetDb();
});

describe('answer: dias contados no calendário UTC', () => {
  it('não aumenta a estabilidade ao acertar às 7h um cartão respondido às 21h30 da véspera em Brasília', async () => {
    const card = await seedOneDayCard(REVIEWED_AT_2130_BRASILIA);
    vi.setSystemTime(NEXT_MORNING_0700_BRASILIA);

    await answer({ card, deck: DECK, rating: 'good', durationMs: 1000 });

    expect(await storedStability()).toBe(STABILITY);
  });

  it('aumenta a estabilidade quando o mesmo cartão é acertado no vencimento, às 21h30', async () => {
    const card = await seedOneDayCard(REVIEWED_AT_2130_BRASILIA);
    vi.setSystemTime(NEXT_EVENING_2130_BRASILIA);

    await answer({ card, deck: DECK, rating: 'good', durationMs: 1000 });

    expect(await storedStability()).toBeGreaterThan(STABILITY);
  });

  it('aumenta a estabilidade ao acertar às 7h um cartão respondido às 20h da véspera em Brasília', async () => {
    const card = await seedOneDayCard(REVIEWED_AT_2000_BRASILIA);
    vi.setSystemTime(NEXT_MORNING_0700_BRASILIA);

    await answer({ card, deck: DECK, rating: 'good', durationMs: 1000 });

    expect(await storedStability()).toBeGreaterThan(STABILITY);
  });
});
