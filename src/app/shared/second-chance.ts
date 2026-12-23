import { CategoryBoard, MatchView } from '../core/models';

/**
 * Opción de consolación tras un W.O.: la pareja que gana su primer partido porque el rival no se presenta no ha jugado.
 * Con ella ocupa el sitio de consolación del rival si pierde su siguiente partido. El Back comprueba lo mismo.
 */
export function canGiveConsolation(cb: CategoryBoard | undefined, m: MatchView, winner: string | null | undefined): boolean {
  if (!cb || !winner || (winner !== m.slot1.pairId && winner !== m.slot2.pairId)) return false;
  const slots = cb.matches.flatMap(x => [x.slot1, x.slot2]);
  const place = slots.some(s => s.woMatchId === m.id || (s.sourceType === 'LOSER' && s.sourceMatchId === m.id && !s.woMatchId));
  const goesOn = slots.some(s => s.sourceType === 'WINNER' && s.sourceMatchId === m.id);
  const already = slots.some(s => s.onlyPairId === winner && s.woMatchId !== m.id);
  const played = cb.matches.some(x => x.id !== m.id && x.status === 'PLAYED' && (x.slot1.pairId === winner || x.slot2.pairId === winner));
  return place && goesOn && !already && !played;
}

/** La opción de consolación ya está dada por el W.O. de este partido. */
export function consolationGiven(cb: CategoryBoard | undefined, m: MatchView): boolean {
  return !!cb?.matches.some(x => x.slot1.woMatchId === m.id || x.slot2.woMatchId === m.id);
}

/** Todos los sets 6-0 (o 0-6 todos): puede ser un partido que no se jugó. */
export function looksLikeNoShow(sets: number[][]): boolean {
  return sets.length === 2 && (sets.every(s => s[0] === 6 && s[1] === 0) || sets.every(s => s[0] === 0 && s[1] === 6));
}
