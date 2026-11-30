// Diapositivas del Modo TV (pantalla del club): qué se enseña y en qué orden. Sin Angular para poder probarlo.
import { Board, CategoryBoard, MatchView, SlotView } from '../../core/models';
import { playKey } from '../../core/playtime';
import { categoryColor } from '../../core/format';

/** Un partido listo para pintar en grande. */
export interface TvMatch {
  id: string; category: string; color?: string; round?: string; court?: string; date?: string; time?: string;
  pair1: string; pair2: string; score: number[][]; winner: 0 | 1 | 2; live: boolean;
}

export type TvSlide =
  | { kind: 'live'; matches: TvMatch[] }
  | { kind: 'category'; id: string; name: string; color?: string; live: TvMatch[]; next: TvMatch[]; results: TvMatch[] }
  | { kind: 'sponsors' }
  | { kind: 'empty' };

/** Cuántos partidos caben en cada bloque de la diapositiva de una categoría. */
export const LIMITS = { live: 8, catLive: 4, next: 6, results: 4 };
/** Una diapositiva de patrocinadores cada tantas. */
export const SPONSORS_EVERY = 3;

const decided = (m: MatchView) => m.status === 'PLAYED' || m.status === 'WALKOVER';
const playable = (m: MatchView) => m.status !== 'BYE';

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
 * Orden: «En juego ahora» (si hay), una por categoría con algo que enseñar (en juego, próximos y últimos
 * resultados) y, si hay patrocinadores, una suya cada {@link SPONSORS_EVERY}.
 */
export function buildSlides(b: Board): TvSlide[] {
  const days = b.tournament.days;
  const key = (m: MatchView) => playKey(days, m.playDate, m.startTime);
  const out: TvSlide[] = [];

  const live = b.categories.flatMap(c => c.matches.filter(m => m.live).map(m => ({ c, m })))
    .sort((x, y) => (x.m.courtName ?? '').localeCompare(y.m.courtName ?? '', 'es', { numeric: true }));
  if (live.length) out.push({ kind: 'live', matches: live.slice(0, LIMITS.live).map(x => tvMatch(x.c, x.m)) });

  for (const c of b.categories) {
    if (!c.category.drawGenerated) continue;
    const ms = c.matches.filter(playable);
    const catLive = ms.filter(m => m.live);
    const next = ms.filter(m => !m.live && !decided(m) && m.playDate).sort((x, y) => key(x).localeCompare(key(y)));
    const results = ms.filter(decided).sort((x, y) => key(y).localeCompare(key(x)));
    if (!catLive.length && !next.length && !results.length) continue;
    out.push({
      kind: 'category', id: c.category.id, name: c.category.name, color: categoryColor(c.category),
      live: catLive.slice(0, LIMITS.catLive).map(m => tvMatch(c, m)),
      next: next.slice(0, LIMITS.next).map(m => tvMatch(c, m)),
      results: results.slice(0, LIMITS.results).map(m => tvMatch(c, m)),
    });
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
