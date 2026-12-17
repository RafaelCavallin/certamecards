import { State } from 'ts-fsrs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeTaggedCard } from '../../test/card-fixtures';
import { resetDb } from '../../test/db-helpers';
import { db, type Card } from './db';
import { assembleQueue } from './queue';
import { countIntroducedToday } from './queue-mix';

const MORNING = new Date(2026, 11, 10, 7).getTime();
const AFTER_MIDNIGHT = new Date(2026, 11, 11, 2).getTime();

function queueIds(all: Card[], now: number): string[] {
  return assembleQueue({ all, now, room: 0 }, () => true).map((card) => card.id);
}

function reviewDueAt(id: string, due: Date): Card {
  return makeTaggedCard(id, [], { state: State.Review, due: due.getTime() });
}

describe('assembleQueue: dia de estudo das 4h às 4h', () => {
  it('mostra de manhã os cartões em revisão que vencem mais tarde no mesmo dia', () => {
    const cards = [reviewDueAt('noite', new Date(2026, 11, 10, 21, 30)), reviewDueAt('madrugada', new Date(2026, 11, 11, 2))];

    expect(queueIds(cards, MORNING)).toEqual(['noite', 'madrugada']);
  });

  it('deixa para o dia seguinte o cartão em revisão que vence às 4h ou depois', () => {
    const cards = [reviewDueAt('amanha', new Date(2026, 11, 11, 4))];

    expect(queueIds(cards, MORNING)).toEqual([]);
  });

  it('não antecipa na madrugada o cartão que vence no dia de estudo seguinte', () => {
    const cards = [reviewDueAt('amanha-cedo', new Date(2026, 11, 11, 10))];

    expect(queueIds(cards, AFTER_MIDNIGHT)).toEqual([]);
  });

  it('espera a hora exata para o cartão em aprendizado', () => {
    const due = new Date(2026, 11, 10, 7, 10).getTime();
    const cards = [makeTaggedCard('aprendendo', [], { state: State.Learning, due })];

    expect(queueIds(cards, MORNING)).toEqual([]);
  });
});

describe('countIntroducedToday: dia de estudo das 4h às 4h', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(MORNING);
  });

  afterEach(async () => {
    vi.useRealTimers();
    await resetDb();
  });

  it('não desconta da cota de hoje o cartão novo respondido às 2h, no dia de estudo anterior', async () => {
    await db.cards.add(makeTaggedCard('novo', [], { state: State.Learning }));
    await db.reviewLogs.add({
      id: 'log-1',
      cardId: 'novo',
      deckId: 'deck-1',
      rating: 'good',
      reviewedAt: new Date(2026, 11, 10, 2).getTime(),
      stateBefore: State.New,
      scheduledDays: 0,
      durationMs: 1000,
      dirty: 0,
    });

    expect(await countIntroducedToday('deck-1')).toBe(0);
  });
});
