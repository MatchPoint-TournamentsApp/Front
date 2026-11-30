// Etiquetas y cálculos de las estadísticas de visitas (panel de administración). Sin dependencias de Angular para poder probarlas.
import { StatsCount, StatsDay, StatsPage, StatsSponsorRow } from '../../core/models';
import { isoDate, parseDate, shortDate } from '../../core/format';
import { csvText } from '../../shared/files';

const nf = new Intl.NumberFormat('es-ES');
export function num(n: number) { return nf.format(n); }
/** Porcentaje con un decimal («2,4 %»); «—» si no hay base. */
export function pct(part: number, total: number) {
  return total > 0 ? `${(part / total * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %` : '—';
}

const PAGES: Record<string, string> = {
  '/': 'Portada', '/torneos': 'Lista de torneos', '/quienes-somos': 'Quiénes somos', '/contacto': 'Contacto',
  '/aviso-legal': 'Aviso legal', '/privacidad': 'Privacidad', '/condiciones': 'Condiciones de uso',
  '/entrar': 'Entrar', '/registro': 'Crear cuenta', '/recuperar': 'Recuperar contraseña',
};

export function pageLabel(p: Pick<StatsPage, 'path' | 'tournamentName'>) {
  if (p.path.startsWith('/t/')) return p.tournamentName ? `Torneo: ${p.tournamentName}` : 'Torneo privado o borrado';
  return PAGES[p.path] ?? p.path;
}

/** De dónde llegan las visitas, agrupado por algo que se entienda. */
export function sourceLabel(key: string | null | undefined) {
  const k = key ?? '';
  if (!k) return 'Directo (enlace guardado o compartido por WhatsApp, escrito a mano…)';
  if (k === 'qr') return 'Código QR del club';
  if (k.startsWith('interno:')) {
    const p = k.slice('interno:'.length);
    if (p === '/') return 'Desde la portada';
    if (p === '/torneos') return 'Desde la lista de torneos';
    if (p.startsWith('/t/')) return 'Desde otro torneo';
    return 'Desde otra página de MatchZone';
  }
  const rules: [RegExp, string][] = [
    [/(^|\.)google\./, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
    [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'],
    [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'X (Twitter)'], [/(^|\.)whatsapp\.(com|net)$/, 'WhatsApp'],
    [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)linkedin\.com$/, 'LinkedIn'], [/(^|\.)t\.me$|telegram/, 'Telegram'],
    [/matchzone-9ov\.pages\.dev$|matchzonesports\.com$/, 'Otra dirección de MatchZone'],
  ];
  for (const [re, label] of rules) if (re.test(k)) return label;
  return k;
}

/** Suma los recuentos que tienen la misma etiqueta y ordena de más a menos. */
export function groupBy(counts: StatsCount[], label: (k: string) => string): { label: string; views: number }[] {
  const m = new Map<string, number>();
  for (const c of counts) m.set(label(c.key), (m.get(label(c.key)) ?? 0) + c.views);
  return [...m].map(([l, views]) => ({ label: l, views })).sort((a, b) => b.views - a.views);
}

export const DEVICE_LABEL: Record<string, string> = { MOBILE: 'Móvil', TABLET: 'Tableta', DESKTOP: 'Ordenador' };
export const TAB_LABEL: Record<string, string> = { draws: 'Cuadros', schedule: 'Horario', rules: 'Normas', signup: 'Inscripción' };

/** Todos los días del intervalo (con 0 los que no tienen visitas), para el gráfico. Como mucho los últimos {@code max}. */
export function fillDays(days: StatsDay[], from: string, to: string, max = 120): StatsDay[] {
  const by = new Map(days.map(d => [d.day, d]));
  const out: StatsDay[] = [];
  const end = parseDate(to);
  for (let d = parseDate(from); d <= end; d.setDate(d.getDate() + 1)) {
    const k = isoDate(d);
    out.push(by.get(k) ?? { day: k, views: 0, visitors: 0 });
  }
  return out.slice(-max);
}

/** Visitas de cada hora del día (0–23). */
export function hours24(counts: StatsCount[]): number[] {
  const h = Array(24).fill(0);
  for (const c of counts) { const i = +c.key; if (i >= 0 && i < 24) h[i] += c.views; }
  return h;
}

/** Día con más visitas, o null. */
export function peakDay(days: StatsDay[]): StatsDay | null {
  return days.reduce<StatsDay | null>((best, d) => d.views > (best?.views ?? 0) ? d : best, null);
}

/** Visitas entre dos fechas (incluidas), p. ej. durante los días del torneo. */
export function viewsBetween(days: StatsDay[], from: string, to: string) {
  return days.filter(d => d.day >= from && d.day <= to).reduce((a, d) => a + d.views, 0);
}

/** Texto para nombres de archivo: «Cervezas Sur, S.L.» → «cervezas-sur-s-l». */
export function fileSlug(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'marca';
}

export function dayLabel(d: string) { return `${shortDate(d)} ${parseDate(d).getFullYear()}`; }

/** CSV para Excel con las cifras de los patrocinadores. */
export function sponsorsCsv(rows: StatsSponsorRow[]) {
  return csvText(['Torneo', 'Patrocinador', 'Tipo', 'Impresiones', 'Personas que lo vieron', 'Clics a su web', '% de clics'],
    rows.map(r => [r.tournamentName, r.name, r.tier === 'PRINCIPAL' ? 'Principal' : r.tier ? 'Colaborador' : 'Borrado',
      r.impressions, r.viewers, r.clicks, pct(r.clicks, r.impressions)]));
}

/** CSV para Excel con las visitas por día. */
export function daysCsv(days: StatsDay[]) {
  return csvText(['Día', 'Visitas', 'Personas distintas'], days.map(d => [d.day, d.views, d.visitors]));
}
