// Diapositivas del Modo TV (pantalla del club): qué se enseña y en qué orden. Sin Angular para poder probarlo.
import { Board, CategoryBoard, MatchView, SlotView } from '../../core/models';
import { categoryColor } from '../../core/format';

/** Un partido listo para pintar en grande. */
export interface TvMatch {
  id: string; category: string; color?: string; round?: string; court?: string; date?: string; time?: string;
  pair1: string; pair2: string; score: number[][]; winner: 0 | 1 | 2; live: boolean;
}

export type TvSlide =
  | { kind: 'live'; matches: TvMatch[] }
  | { kind: 'category'; id: string; name: string; color?: string; live: number }
  | { kind: 'sponsors' }
  | { kind: 'empty' };

/** Partidos en directo que caben en «En juego ahora». */
export const LIMITS = { live: 8 };
/** Una diapositiva de patrocinadores cada tantas. */
export const SPONSORS_EVERY = 3;


function slotName(c: CategoryBoard, s: SlotView) {
  if (s.pairId) {
    const p = c.pairs.find(x => x.id === s.pairId);
    return p ? `${p.player1} - ${p.player2}` : '—';
  }
  return s.empty ? '—' : s.placeholder ?? '';
}

export function tvMatch(c: CategoryBoard, m: MatchView): TvMatch {
  const winner = !m.winnerPairId ? 0 : m.winnerPairId === m.slot1.pairId ? 1 : m.winnerPairId === m.slot2.pairId ? 2 : 0;
  return {
    id: m.id, category: c.category.name, color: categoryColor(c.category), round: m.roundName ?? m.groupLabel ?? undefined,
    court: m.courtName, date: m.playDate, time: m.startTime?.slice(0, 5),
    pair1: slotName(c, m.slot1), pair2: slotName(c, m.slot2), score: m.score ?? [], winner, live: m.live,
  };
}

/**
 * Orden: «En juego ahora» (si hay), el cuadro de cada categoría generada y, si hay patrocinadores,
 * una suya cada {@link SPONSORS_EVERY}.
 */
export function buildSlides(b: Board): TvSlide[] {
  const out: TvSlide[] = [];

  const live = b.categories.flatMap(c => c.matches.filter(m => m.live).map(m => ({ c, m })))
    .sort((x, y) => (x.m.courtName ?? '').localeCompare(y.m.courtName ?? '', 'es', { numeric: true }));
  if (live.length) out.push({ kind: 'live', matches: live.slice(0, LIMITS.live).map(x => tvMatch(x.c, x.m)) });

  // Una por categoría con el cuadro (o la liguilla) generado
  for (const c of b.categories) {
    if (!c.category.drawGenerated) continue;
    out.push({ kind: 'category', id: c.category.id, name: c.category.name, color: categoryColor(c.category),
      live: c.matches.filter(m => m.live).length });
  }

  if (!out.length) return [{ kind: 'empty' }];
  if (!b.tournament.sponsors?.length) return out;
  const withSponsors: TvSlide[] = [];
  out.forEach((s, i) => {
    withSponsors.push(s);
    if ((i + 1) % SPONSORS_EVERY === 0) withSponsors.push({ kind: 'sponsors' });
  });
  if (out.length < SPONSORS_EVERY) withSponsors.push({ kind: 'sponsors' });
  return withSponsors;
}
