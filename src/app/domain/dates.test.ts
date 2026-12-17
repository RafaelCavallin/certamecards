import { describe, expect, it } from 'vitest';
import { DAY, iso } from './dates';

describe('iso', () => {
  it('formata a data no fuso local como YYYY-MM-DD', () => {
    expect(iso(new Date(2026, 2, 9))).toBe('2026-03-09');
  });

  it('preenche mês e dia com zero à esquerda', () => {
    expect(iso(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('DAY', () => {
  it('vale 24 horas em milissegundos', () => {
    expect(DAY).toBe(24 * 60 * 60 * 1000);
  });
});
