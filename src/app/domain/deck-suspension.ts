import { db, type Card, type Deck } from './db';

export function isDeckSuspended(deck: Deck): boolean {
  return (deck.suspendedAt ?? 0) > 0;
}

export function suspendedOnly(deck: Deck | null | undefined): Deck | null {
  return deck && isDeckSuspended(deck) ? deck : null;
}

/** Cartões que contam como agenda futura: nenhum, se o baralho está desativado. */
export function scheduledCards(deck: Deck, cards: Card[]): Card[] {
  return isDeckSuspended(deck) ? [] : cards;
}

export function countActiveDecks(decks: readonly Deck[]): number {
  return decks.filter((deck) => !isDeckSuspended(deck)).length;
}

export async function suspendDeck(deckId: string): Promise<void> {
  const now = Date.now();
  await db.decks.update(deckId, { suspendedAt: now, updatedAt: now });
}

export async function resumeDeck(deckId: string): Promise<void> {
  await db.decks.update(deckId, { suspendedAt: 0, updatedAt: Date.now() });
}
