// Idiomas de la web. El texto en español es la clave: si falta una traducción se ve el español.
// El idioma se decide al arrancar (antes de cargar la app, ver main.ts) y cambiarlo recarga la página:
// así LOCALE_ID, los Intl y las etiquetas que se calculan al cargar cada archivo quedan siempre coherentes.

export type Lang = 'es' | 'en' | 'pt' | 'ca';
export const LANGS: readonly Lang[] = ['es', 'en', 'pt', 'ca'];
export const LANG_NAME: Record<Lang, string> = { es: 'Español', en: 'English', pt: 'Português', ca: 'Català' };
/** Locale para Intl (fechas, números). */
export const INTL_LOCALE: Record<Lang, string> = { es: 'es-ES', en: 'en-GB', pt: 'pt-PT', ca: 'ca-ES' };
/** Locale registrado en Angular (LOCALE_ID). */
export const NG_LOCALE: Record<Lang, string> = { es: 'es', en: 'en-GB', pt: 'pt-PT', ca: 'ca' };

/** Traducciones: [inglés, portugués, catalán] por cada texto en español. */
export type Dict = Record<string, readonly [en: string, pt: string, ca: string]>;

const KEY = 'mp-lang';
const INDEX: Record<Exclude<Lang, 'es'>, 0 | 1 | 2> = { en: 0, pt: 1, ca: 2 };

export function isLang(v: unknown): v is Lang { return typeof v === 'string' && (LANGS as readonly string[]).includes(v); }

/** Idioma: ?lang= en la dirección > el elegido antes > el del navegador > español. */
export function detectLang(search: string, stored: string | null, browser: readonly string[]): Lang {
  const q = new URLSearchParams(search).get('lang');
  if (isLang(q)) return q;
  if (isLang(stored)) return stored;
  for (const b of browser) {
    const l = (b || '').toLowerCase().split('-')[0];
    if (isLang(l)) return l;
  }
  return 'es';
}

let current: Lang = 'es';
let table: Record<string, string> = {};

export function lang(): Lang { return current; }
export function locale(): string { return INTL_LOCALE[current]; }

/** Traduce un texto en español. Admite marcadores {nombre}: tr(«Pista {n}», { n: 3 }). */
export function tr(es: string, params?: Record<string, string | number | null | undefined>): string {
  const s = table[es] || es;
  return params ? s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k] ?? '') : m)) : s;
}

/** Carga el idioma (solo en el navegador). Se llama una vez antes de arrancar Angular. */
export async function initI18n(): Promise<void> {
  let stored: string | null = null;
  try { stored = localStorage.getItem(KEY); } catch { /* sin almacenamiento */ }
  const l = detectLang(location.search, stored, navigator.languages ?? [navigator.language]);
  if (new URLSearchParams(location.search).has('lang')) {
    try { localStorage.setItem(KEY, l); } catch { /* sin almacenamiento */ }
  }
  if (l !== 'es') {
    try {
      const { DICTS } = await import('../i18n');
      useDictionaries(l, DICTS);
    } catch (e) {
      console.error('No se pudieron cargar las traducciones', e);
    }
  }
  document.documentElement.lang = current;
  if (current !== 'es') document.title = 'MatchZone Sports · ' + tr('Gestión de torneos');
}

/** Pone el idioma con sus diccionarios (también para los tests). */
export function useDictionaries(l: Lang, dicts: readonly Dict[]) {
  current = l;
  table = {};
  if (l === 'es') return;
  const i = INDEX[l];
  for (const d of dicts) for (const k in d) if (d[k][i]) table[k] = d[k][i];
}

/** Cambia de idioma y recarga la página. */
export function setLang(l: Lang) {
  try { localStorage.setItem(KEY, l); } catch { /* sin almacenamiento */ }
  const u = new URL(location.href);
  if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); location.replace(u.toString()); }
  else location.reload();
}
