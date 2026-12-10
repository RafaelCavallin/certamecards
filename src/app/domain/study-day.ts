const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const DAY_ROLLOVER_HOUR = 4;

/**
 * O `ts-fsrs` conta os dias entre revisões pela data em UTC, que no Brasil
 * vira às 21h. Somar este deslocamento ao instante faz a data em UTC ser o
 * dia de estudo local, que começa às 4h; subtraí-lo devolve o instante real.
 */
export function studyClockOffset(instant: number): number {
  const timeZoneOffset = -new Date(instant).getTimezoneOffset() * MINUTE;
  return timeZoneOffset - DAY_ROLLOVER_HOUR * HOUR;
}
