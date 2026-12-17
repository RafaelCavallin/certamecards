import { State } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';
import { makeTaggedCard } from '../../test/card-fixtures';
import { availableAt, endOfStudyDay, startOfStudyDay, studyDayKey } from './study-day';

const MORNING = new Date(2026, 11, 10, 7).getTime();
const AFTER_MIDNIGHT = new Date(2026, 11, 11, 2).getTime();
const DEC_10_AT_4H = new Date(2026, 11, 10, 4).getTime();
const DEC_11_AT_4H = new Date(2026, 11, 11, 4).getTime();

describe('startOfStudyDay', () => {
  it('começa o dia de estudo às 4h do mesmo dia quando já passou das 4h', () => {
    expect(startOfStudyDay(MORNING)).toBe(DEC_10_AT_4H);
  });

  it('mantém a madrugada antes das 4h no dia de estudo anterior', () => {
    expect(startOfStudyDay(AFTER_MIDNIGHT)).toBe(DEC_10_AT_4H);
  });
});

describe('endOfStudyDay', () => {
  it('termina o dia de estudo às 4h do dia seguinte', () => {
    expect(endOfStudyDay(MORNING)).toBe(DEC_11_AT_4H);
  });

  it('termina às 4h da mesma manhã quando ainda é madrugada', () => {
    expect(endOfStudyDay(AFTER_MIDNIGHT)).toBe(DEC_11_AT_4H);
  });
});

describe('studyDayKey', () => {
  it('conta uma revisão das 2h no dia de estudo anterior', () => {
    expect(studyDayKey(AFTER_MIDNIGHT)).toBe('2026-12-10');
  });

  it('conta uma revisão das 4h no próprio dia', () => {
    expect(studyDayKey(DEC_11_AT_4H)).toBe('2026-12-11');
  });
});

describe('availableAt', () => {
  it('libera o cartão em revisão desde o início do dia de estudo em que vence', () => {
    const card = makeTaggedCard('revisao', [], { state: State.Review, due: new Date(2026, 11, 10, 21, 30).getTime() });

    expect(availableAt(card)).toBe(DEC_10_AT_4H);
  });

  it('libera o cartão em aprendizado só na hora exata do vencimento', () => {
    const due = new Date(2026, 11, 10, 21, 30).getTime();
    const card = makeTaggedCard('aprendizado', [], { state: State.Learning, due });

    expect(availableAt(card)).toBe(due);
  });

  it('libera o cartão em reaprendizado só na hora exata do vencimento', () => {
    const due = new Date(2026, 11, 10, 21, 30).getTime();
    const card = makeTaggedCard('reaprendizado', [], { state: State.Relearning, due });

    expect(availableAt(card)).toBe(due);
  });
});
