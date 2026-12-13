import { State } from 'ts-fsrs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeDeck, makeTaggedCard } from '../../test/card-fixtures';
import { resetDb } from '../../test/db-helpers';
import { db, type Deck } from './db';
import { resumeDeck, suspendDeck } from './deck-suspension';
import { buildQueue, queueCount, totalQueueCount } from './queue';
import { tagQueueCounts } from './queue-tags';
import { loadHomeSnapshot } from './home-data';
import { computeStats } from './stats';

async function storedDeck(id: string): Promise<Deck> {
  return (await db.decks.get(id)) as Deck;
}

describe('fila de um baralho desativado', () => {
  beforeEach(async () => {
    await db.decks.bulkAdd([makeDeck('deck-1'), makeDeck('deck-2')]);
    await db.cards.bulkAdd([
      makeTaggedCard('atrasado', ['lei'], { state: State.Review, due: 2000 }),
      makeTaggedCard('muito-atrasado', ['lei'], { state: State.Review, due: 1000 }),
      makeTaggedCard('novo', ['lei']),
      makeTaggedCard('outro', [], { deckId: 'deck-2', state: State.Review, due: 1000 }),
    ]);
    await suspendDeck('deck-1');
  });

  afterEach(resetDb);

  it('não mostra vencidos nem novos', async () => {
    const deck = await storedDeck('deck-1');

    expect(await buildQueue(deck)).toEqual([]);
    expect(await queueCount(deck)).toBe(0);
    expect(await tagQueueCounts(deck, ['lei'])).toEqual(new Map([['lei', 0]]));
  });

  it('fica fora do total pendente de todos os baralhos', async () => {
    expect(await totalQueueCount(await db.decks.toArray())).toBe(1);
  });

  it('some da previsão e do ritmo, mas continua nas estatísticas de maturidade', async () => {
    const deck = await storedDeck('deck-1');

    const [stats, home] = await Promise.all([computeStats(deck), loadHomeSnapshot(deck, [])]);

    expect(stats.forecast.every((day) => day.count === 0)).toBe(true);
    expect(stats.maturity.new).toBe(1);
    expect(home.queueSize).toBe(0);
    expect(home.total).toBe(3);
  });

  it('devolve os cartões ao reativar, com os mais atrasados primeiro', async () => {
    await resumeDeck('deck-1');

    const ids = (await buildQueue(await storedDeck('deck-1'))).map((card) => card.id);

    expect(ids.filter((id) => id !== 'novo')).toEqual(['muito-atrasado', 'atrasado']);
    expect(ids).toContain('novo');
  });
});
