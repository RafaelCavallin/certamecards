import { State } from 'ts-fsrs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDeck, makeTaggedCard } from '../../test/card-fixtures';
import { resetDb } from '../../test/db-helpers';
import { db } from './db';
import { computeStats } from './stats';

const NOW = new Date(2026, 11, 10, 22).getTime();
const DECK = makeDeck('deck-1');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(async () => {
  vi.useRealTimers();
  await resetDb();
});

describe('computeStats: dia de estudo das 4h às 4h', () => {
  it('conta a revisão feita às 2h no dia de estudo anterior', async () => {
    await db.cards.add(makeTaggedCard('c1', [], { state: State.Review, due: NOW, createdAt: NOW }));
    await db.reviewLogs.add({
      id: 'log-1',
      cardId: 'c1',
      deckId: 'deck-1',
      rating: 'good',
      reviewedAt: new Date(2026, 11, 10, 2).getTime(),
      stateBefore: State.Review,
      scheduledDays: 1,
      durationMs: 1000,
      dirty: 0,
    });

    const stats = await computeStats(DECK);

    expect(Object.fromEntries(stats.byDay)).toEqual({ '2026-12-09': 1 });
  });

  it('põe na previsão de hoje o cartão em revisão que vence às 2h da madrugada seguinte', async () => {
    const due = new Date(2026, 11, 11, 2).getTime();
    await db.cards.add(makeTaggedCard('c1', [], { state: State.Review, due }));

    const stats = await computeStats(DECK);

    expect(stats.forecast[0]).toEqual({ day: 'hoje', count: 1 });
    expect(stats.forecast[1].count).toBe(0);
  });
});
