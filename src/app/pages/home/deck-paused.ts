import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Deck } from '../../domain/db';
import { resumeDeck } from '../../domain/deck-suspension';

@Component({
  selector: 'app-deck-paused',
  templateUrl: './deck-paused.html',
  host: { class: 'flex flex-col items-start' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeckPaused {
  readonly deck = input.required<Deck>();
  readonly acrossDecks = input<string | null>(null);
  readonly resumed = output<void>();

  async resume(): Promise<void> {
    this.resumed.emit();
    await resumeDeck(this.deck().id);
  }
}
