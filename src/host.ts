import type { Cat } from './config/content';
import type { Game } from './sim/game';
import type { Edit } from './scenes/kingdom';
/** To, co sceny Phasera wiedzą o interfejsie HTML. */
export interface Host {
  game: Game; dpr: number;
  slot(n: 'board' | 'map'): DOMRect | null;
  busy(): boolean;
  onSelect(cell: number): void; onLocked(): void; onDeny(k: 'need' | 'max' | 'no'): void;
  tapGen(c: Cat): void; undo(): void;
  onRegion(id: string): void; onEdit(e: Edit | null, ok: boolean): void;
}
