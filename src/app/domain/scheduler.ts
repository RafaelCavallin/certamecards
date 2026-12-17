import { fsrs, generatorParameters, Rating, type CardInput, type FSRS, type RecordLogItem } from 'ts-fsrs';
import { db, uid, type Card, type Deck, type ReviewLog } from './db';
import { studyClockOffset } from './study-day';

/** Único ponto de tradução entre a UI binária e o algoritmo. */
export type BinaryRating = 'again' | 'good';

export const CARD_NOT_FOUND_MESSAGE = 'Cartão não encontrado.';

function toFsrsRating(rating: BinaryRating): Rating.Again | Rating.Good {
  return rating === 'again' ? Rating.Again : Rating.Good;
}

const instancesByRetention = new Map<number, FSRS>();

/** Uma instância do FSRS por `requestRetention` — o baralho decide a retenção alvo. */
function schedulerFor(requestRetention: number): FSRS {
  const cached = instancesByRetention.get(requestRetention);
  if (cached) return cached;
  const instance = fsrs(generatorParameters({ request_retention: requestRetention, enable_fuzz: true }));
  instancesByRetention.set(requestRetention, instance);
  return instance;
}

export interface AnswerInput {
  card: Card;
  deck: Deck;
  rating: BinaryRating;
  durationMs: number;
}

function onStudyClock(instant: number): Date {
  return new Date(instant + studyClockOffset(instant));
}

function toFsrsCardInput(card: Card): CardInput {
  return {
    due: onStudyClock(card.due),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsedDays,
    scheduled_days: card.scheduledDays,
    learning_steps: card.learningSteps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.lastReview ? onStudyClock(card.lastReview) : undefined,
  };
}

function buildLog(input: AnswerInput, next: RecordLogItem['card'], now: Date): ReviewLog {
  return {
    id: uid(),
    cardId: input.card.id,
    deckId: input.card.deckId,
    rating: input.rating,
    reviewedAt: now.getTime(),
    stateBefore: input.card.state,
    scheduledDays: next.scheduled_days,
    durationMs: input.durationMs,
    dirty: 1,
  };
}

/**
 * Aplica a resposta do usuário. O FSRS deduz a dificuldade do histórico — a
 * UI só informa se lembrou ou não. Card e log são gravados na mesma
 * transação: um sem o outro deixaria o histórico incoerente com o agendamento.
 */
export async function answer(input: AnswerInput): Promise<void> {
  const { card, deck, rating } = input;
  const now = new Date();
  const offset = studyClockOffset(now.getTime());
  const fsrsNow = new Date(now.getTime() + offset);
  const { card: next } = schedulerFor(deck.requestRetention).next(toFsrsCardInput(card), fsrsNow, toFsrsRating(rating));
  const log = buildLog(input, next, now);
  const fields = { ...scheduledFields(next, now), due: next.due.getTime() - offset };
  await db.transaction('rw', db.cards, db.reviewLogs, async () => {
    const updated = await db.cards.update(card.id, fields);
    if (updated === 0) throw new Error(CARD_NOT_FOUND_MESSAGE);
    await db.reviewLogs.add(log);
  });
}

function scheduledFields(next: RecordLogItem['card'], now: Date): Partial<Card> {
  return {
    stability: next.stability,
    difficulty: next.difficulty,
    elapsedDays: next.elapsed_days,
    scheduledDays: next.scheduled_days,
    learningSteps: next.learning_steps,
    reps: next.reps,
    lapses: next.lapses,
    state: next.state,
    lastReview: now.getTime(),
    updatedAt: now.getTime(),
  };
}
