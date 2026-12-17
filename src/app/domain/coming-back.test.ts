import { describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import { makeTaggedCard } from '../../test/card-fixtures';
import { DAY } from './dates';
import { comingBackLabel } from './coming-back';

const NOW = new Date(2026, 10, 10, 15).getTime();
const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

function learning(id: string, due: number) {
  return makeTaggedCard(id, [], { state: State.Learning, due });
}

describe('comingBackLabel', () => {
  it('conta os cartões que voltam no mesmo minuto do próximo', () => {
    const cards = [learning('a', NOW + 40 * SECOND), learning('b', NOW + 55 * SECOND), learning('c', NOW + MINUTE)];

    expect(comingBackLabel(cards, NOW)).toBe('3 cartões voltam em 1 min');
  });

  it('deixa de fora os que voltam depois do próximo minuto', () => {
    const cards = [learning('a', NOW + MINUTE), learning('b', NOW + 10 * MINUTE)];

    expect(comingBackLabel(cards, NOW)).toBe('1 cartão volta em 1 min');
  });

  it('arredonda para cima os minutos que faltam', () => {
    const cards = [makeTaggedCard('r', [], { state: State.Relearning, due: NOW + 9 * MINUTE + SECOND })];

    expect(comingBackLabel(cards, NOW)).toBe('1 cartão volta em 10 min');
  });

  it('mostra o horário quando falta uma hora ou mais', () => {
    const cards = [learning('a', NOW + 2 * HOUR + 30 * MINUTE)];

    expect(comingBackLabel(cards, NOW)).toBe('1 cartão volta às 17:30');
  });

  it('ignora cartões novos, já vencidos e os que só vencem em outro dia de estudo', () => {
    const cards = [
      makeTaggedCard('novo', [], { state: State.New, due: NOW + MINUTE }),
      learning('vencido', NOW - MINUTE),
      makeTaggedCard('amanha', [], { state: State.Review, due: NOW + DAY }),
      learning('depois-das-4h', NOW + 14 * HOUR),
    ];

    expect(comingBackLabel(cards, NOW)).toBeNull();
  });
});
