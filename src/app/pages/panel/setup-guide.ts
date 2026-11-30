// Guía de configuración del torneo: pasos y pequeños cálculos (sin Angular, para poder probarlos).
import { Day, Tournament, TournamentRequest } from '../../core/models';

export const STEPS = [
  { key: 'match', title: 'Fechas y partidos' },
  { key: 'days', title: 'Días y horario' },
  { key: 'courts', title: 'Pistas' },
  { key: 'categories', title: 'Categorías' },
  { key: 'registration', title: 'Inscripción y precios' },
  { key: 'sponsors', title: 'Patrocinadores' },
  { key: 'summary', title: 'Resumen' },
] as const;
export type StepKey = typeof STEPS[number]['key'];

/** Los datos actuales del torneo como petición de guardado (para cambiar solo lo de un paso). */
export function requestFrom(t: Tournament): TournamentRequest {
  return {
    name: t.name, description: t.description, rules: t.rules, organizerNotes: t.organizerNotes,
    startDate: t.startDate, endDate: t.endDate, matchDurationMinutes: t.matchDurationMinutes, minRestMinutes: t.minRestMinutes,
    matchFormat: t.matchFormat ?? 'SUPER_TIEBREAK', courtStaggerMinutes: t.courtStaggerMinutes, splitThreshold: t.splitThreshold,
    entryFee: t.entryFee ?? null, entryFeeSecond: t.entryFeeSecond ?? null, entryFeeStudent: t.entryFeeStudent ?? null,
    entryFeeStudentSecond: t.entryFeeStudentSecond ?? null, scoringFormat: t.scoringFormat, primaryColor: t.primaryColor,
    registrationOpen: t.registrationOpen, publicVisible: t.publicVisible,
  };
}

/** Mismo horario que el día {@code from} en todos los días (las pistas de cada día no se tocan). */
export function copyHours(days: Day[], from = 0): Day[] {
  const src = days[from];
  if (!src) return days;
  return days.map(d => ({ ...d, startTime: src.startTime, endTime: src.endTime }));
}

/** Paso guardado en este navegador, para volver donde se quedó si cierra la guía a medias. */
export function savedStep(tournamentId: string): number {
  try {
    const n = +(localStorage.getItem('mp-guia-' + tournamentId) ?? '0');
    return n >= 0 && n < STEPS.length ? n : 0;
  } catch { return 0; }
}

export function saveStep(tournamentId: string, step: number) {
  try { localStorage.setItem('mp-guia-' + tournamentId, String(step)); } catch { /* sin almacenamiento */ }
}
