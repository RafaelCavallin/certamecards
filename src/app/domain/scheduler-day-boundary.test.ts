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
const AT_2000 = Date.parse('2026-12-09T20:00:00-03:00');
const AT_2130 = Date.parse('2026-12-09T21:30:00-03:00');
const AT_2200 = Date.parse('2026-12-09T22:00:00-03:00');
const AT_2350 = Date.parse('2026-12-09T23:50:00-03:00');
const NEXT_0010 = Date.parse('2026-12-10T00:10:00-03:00');
const NEXT_0700 = Date.parse('2026-12-10T07:00:00-03:00');
const NEXT_2130 = Date.parse('2026-12-10T21:30:00-03:00');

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

async function storedCard(): Promise<Card> {
  return (await db.cards.get(CARD_ID))!;
}

beforeEach(() => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await resetDb();
});

describe('answer: dias contados no dia de estudo local, que vira às 4h', () => {
  it.each([
    ['às 7h, depois de responder às 21h30 da véspera', AT_2130, NEXT_0700],
    ['às 21h30, no vencimento', AT_2130, NEXT_2130],
    ['às 7h, depois de responder às 20h da véspera', AT_2000, NEXT_0700],
  ])('aumenta a estabilidade ao acertar %s', async (_label, lastReview, reviewAt) => {
    const card = await seedOneDayCard(lastReview);
    vi.setSystemTime(reviewAt);

    await answer({ card, deck: DECK, rating: 'good', durationMs: 1000 });

    expect((await storedCard()).stability).toBeGreaterThan(STABILITY);
  });

  it.each([
    ['às 22h, depois de responder às 20h', AT_2000, AT_2200],
    ['às 0h10, depois de responder às 23h50', AT_2350, NEXT_0010],
  ])('trata como o mesmo dia, sem aumentar a estabilidade, um acerto %s', async (_label, lastReview, reviewAt) => {
    const card = await seedOneDayCard(lastReview);
    vi.setSystemTime(reviewAt);

    await answer({ card, deck: DECK, rating: 'good', durationMs: 1000 });

    expect((await storedCard()).stability).toBe(STABILITY);
  });

  it('grava o vencimento no horário real da resposta, dias inteiros depois', async () => {
    const card = await seedOneDayCard(AT_2130);
    vi.setSystemTime(NEXT_0700);

    await answer({ card, deck: DECK, rating: 'good', durationMs: 1000 });

    const stored = await storedCard();
    expect(stored.due).toBe(NEXT_0700 + stored.scheduledDays * DAY);
    expect(stored.lastReview).toBe(NEXT_0700);
  });
});
