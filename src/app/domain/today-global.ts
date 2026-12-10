import { cardsLabel } from './home-rhythm';

const MIN_DECKS_TO_COMPARE = 2;

export function todayAcrossDecksLabel(total: number | undefined, deckCount: number): string | null {
  if (total === undefined || total === 0 || deckCount < MIN_DECKS_TO_COMPARE) return null;
  return `Em todos os baralhos: ${cardsLabel(total)} para revisar`;
}
