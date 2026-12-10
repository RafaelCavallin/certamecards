import { describe, expect, it } from 'vitest';
import { todayAcrossDecksLabel } from './today-global';

describe('todayAcrossDecksLabel', () => {
  it('mostra o total pendente flexionado quando há mais de um baralho', () => {
    expect(todayAcrossDecksLabel(24, 3)).toBe('Em todos os baralhos: 24 cartões para revisar');
    expect(todayAcrossDecksLabel(1, 2)).toBe('Em todos os baralhos: 1 cartão para revisar');
  });

  it('some com um baralho só, porque repetiria o número do próprio baralho', () => {
    expect(todayAcrossDecksLabel(24, 1)).toBeNull();
  });

  it('some quando não há nada pendente em nenhum baralho', () => {
    expect(todayAcrossDecksLabel(0, 3)).toBeNull();
  });

  it('some enquanto o total ainda está sendo contado', () => {
    expect(todayAcrossDecksLabel(undefined, 3)).toBeNull();
  });
});
