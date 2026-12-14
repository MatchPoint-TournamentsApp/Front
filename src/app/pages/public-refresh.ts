// Actualización automática de la página pública del torneo (sin Angular, para poder probarlo).
import { Board } from '../core/models';
import { locale } from '../core/i18n';

/** Cada cuánto se vuelven a pedir los datos mientras el torneo está en juego. */
export const REFRESH_MS = 30_000;

/** Fecha de hoy en España (AAAA-MM-DD), la de los días del torneo. */
export function todayInSpain(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * El torneo está en juego: tiene algún resultado o algún partido en pista, o hoy es uno de sus días (también la
 * madrugada siguiente al último, por los días que cruzan medianoche). Terminado, no.
 */
export function shouldRefresh(board: Board | null, now: Date = new Date()): boolean {
  if (!board) return false;
  const t = board.tournament;
  if (t.status === 'FINISHED') return false;
  if (t.status === 'IN_PROGRESS') return true;
  if (board.categories.some(c => c.matches.some(m => m.live))) return true;
  const today = todayInSpain(now);
  return today >= t.startDate && today <= addDays(t.endDate, 1);
}

/** Hora de la última actualización, para el aviso «Actualizado a las 18:42». */
export function clockTime(ms: number): string {
  return new Intl.DateTimeFormat(locale(), { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
}
