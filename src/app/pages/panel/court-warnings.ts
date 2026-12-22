import { Board } from '../../core/models';
import { playKey } from '../../core/playtime';

/** Partidos que empiezan a la misma hora y no caben en las pistas del club. */
export interface CourtGroup {
  key: string; playDate: string; startTime: string; together: number; courts: number;
  matches: { id: string; number: number; roundName?: string; categoryName: string }[];
}

/** Texto que guarda el Back en el aviso del partido (`CourtLoad`). */
const TEXT = /habría (\d+) partidos a la vez y solo hay (\d+) pistas?/;

/** Horas con más partidos a la vez que pistas, según los avisos guardados en los partidos pendientes. */
export function courtGroups(board: Board | null): CourtGroup[] {
  const groups = new Map<string, CourtGroup>();
  for (const c of board?.categories ?? [])
    for (const m of c.matches) {
      const found = m.status === 'PENDING' && m.playDate && m.startTime ? TEXT.exec(m.warning ?? '') : null;
      if (!found) continue;
      const key = `${m.playDate} ${m.startTime}`;
      const g = groups.get(key) ?? { key, playDate: m.playDate!, startTime: m.startTime!, together: 0, courts: Infinity, matches: [] };
      g.together = Math.max(g.together, +found[1]);
      g.courts = Math.min(g.courts, +found[2]);
      g.matches.push({ id: m.id, number: m.number, roundName: m.roundName, categoryName: c.category.name });
      groups.set(key, g);
    }
  const days = board?.tournament.days ?? [];
  return [...groups.values()].sort((a, b) => playKey(days, a.playDate, a.startTime).localeCompare(playKey(days, b.playDate, b.startTime)));
}
