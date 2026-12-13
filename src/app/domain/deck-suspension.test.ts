import { State } from 'ts-fsrs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeDeck, makeTaggedCard } from '../../test/card-fixtures';
import { resetDb } from '../../test/db-helpers';
import { db } from './db';
import {
  countActiveDecks,
  isDeckSuspended,
  resumeDeck,
  scheduledCards,
  suspendDeck,
  suspendedOnly,
} from './deck-suspension';

const reviewCard = makeTaggedCard('revisao', ['lei'], { state: State.Review, due: 1000, stability: 12 });

describe('suspendDeck e resumeDeck', () => {
  beforeEach(async () => {
    await db.decks.add(makeDeck('deck-1'));
    await db.cards.add(reviewCard);
  });

  afterEach(resetDb);

  it('grava o momento da desativação e marca o baralho para sincronizar', async () => {
    const before = Date.now();

    await suspendDeck('deck-1');

    const deck = await db.decks.get('deck-1');
    expect(deck?.suspendedAt).toBeGreaterThanOrEqual(before);
    expect(deck?.updatedAt).toBe(deck?.suspendedAt);
    expect(deck?.dirty).toBe(1);
  });

  it('zera a marca ao reativar', async () => {
    await suspendDeck('deck-1');

    await resumeDeck('deck-1');

    const deck = await db.decks.get('deck-1');
    expect(deck?.suspendedAt).toBe(0);
    expect(deck?.dirty).toBe(1);
  });

  it('não reescreve a agenda dos cartões nem grava log', async () => {
    const stored = await db.cards.get('revisao');

    await suspendDeck('deck-1');
    await resumeDeck('deck-1');

    expect(await db.cards.get('revisao')).toEqual(stored);
    expect(await db.reviewLogs.count()).toBe(0);
  });
});

describe('isDeckSuspended', () => {
  it('considera ativo o baralho antigo, sem o campo', () => {
    expect(isDeckSuspended(makeDeck('antigo'))).toBe(false);
    expect(isDeckSuspended({ ...makeDeck('ativo'), suspendedAt: 0 })).toBe(false);
  });

  it('considera desativado o baralho com o momento gravado', () => {
    expect(isDeckSuspended({ ...makeDeck('parado'), suspendedAt: 1 })).toBe(true);
  });

  it('conta só os baralhos ativos', () => {
    const decks = [makeDeck('um'), { ...makeDeck('dois'), suspendedAt: 1 }];

    expect(countActiveDecks(decks)).toBe(1);
  });
});

describe('o que um baralho desativado esconde', () => {
  const active = makeDeck('ativo');
  const paused = { ...makeDeck('parado'), suspendedAt: 1 };

  it('não entrega cartões para a previsão', () => {
    expect(scheduledCards(paused, [reviewCard])).toEqual([]);
    expect(scheduledCards(active, [reviewCard])).toEqual([reviewCard]);
  });

  it('só devolve o baralho quando ele está desativado', () => {
    expect(suspendedOnly(paused)).toBe(paused);
    expect(suspendedOnly(active)).toBeNull();
    expect(suspendedOnly(undefined)).toBeNull();
  });
});
