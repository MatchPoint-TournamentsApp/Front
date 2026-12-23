import { BoardPair } from '../core/models';

/**
 * Nombres completos en las tarjetas del cuadro, con el mismo aspecto en toda la categoría:
 * las tarjetas se ensanchan lo justo para que quepa en una línea el nombre más largo; si ni
 * con el ancho máximo cabe, toda la categoría usa la misma letra algo más pequeña.
 */

export const NAME_FONT = 11.5;     // px, la letra normal de los nombres
export const NAME_MIN_FONT = 9.5;  // px, por debajo no se reduce (queda «…» y el título)
export const CARD_W = 214;         // px, el ancho normal de la tarjeta
export const CARD_MAX_W = 330;     // px, lo más que se ensancha
const LETTER_SPACING = 0.02;       // em
/** Lo que ocupa la tarjeta además del nombre: bordes 2, relleno 14, dos sets 40, punto del ganador 12. */
export const CARD_FIXED = 2 + 14 + 40 + 12;

export interface BoardFit { width: number; font: number; }
export const DEFAULT_FIT: BoardFit = { width: CARD_W, font: NAME_FONT };

/** Ancho de tarjeta y letra para que quepa un nombre que mide `longest` px a NAME_FONT. */
export function fitFor(longest: number): BoardFit {
  const need = Math.ceil(longest + CARD_FIXED);
  if (need <= CARD_W) return DEFAULT_FIT;
  if (need <= CARD_MAX_W) return { width: need, font: NAME_FONT };
  const font = Math.floor(NAME_FONT * (CARD_MAX_W - CARD_FIXED) / longest * 10) / 10;
  return { width: CARD_MAX_W, font: Math.max(NAME_MIN_FONT, font) };
}

let ctx: CanvasRenderingContext2D | null | undefined;

/** Ancho en px del nombre como se pinta (mayúsculas, Barlow en negrita, NAME_FONT); null sin navegador. */
export function measureName(text: string): number | null {
  if (ctx === undefined) {
    ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  }
  if (!ctx) return null;
  ctx.font = `700 ${NAME_FONT}px Barlow, system-ui, sans-serif`;
  // espaciado entre letras y un 3 % de margen por si la fuente aún no ha cargado
  return (ctx.measureText(text.toUpperCase()).width + text.length * LETTER_SPACING * NAME_FONT) * 1.03;
}

/**
 * Ancho de tarjeta y letra de una categoría según sus parejas. `waits`: textos largos de huecos por decidir («X - Y si pierden
 * P12»): ensanchan la tarjeta hasta el máximo, pero no reducen la letra.
 */
export function boardFit(pairs: BoardPair[], waits: string[] = []): BoardFit {
  let longest = 0;
  for (const p of pairs) {
    const w = measureName(`${p.player1} - ${p.player2}`);
    if (w === null) return DEFAULT_FIT;
    longest = Math.max(longest, w);
  }
  const fit = fitFor(longest);
  const wait = Math.max(0, ...waits.map(w => measureName(w) ?? 0));
  const width = Math.min(CARD_MAX_W, Math.max(fit.width, Math.ceil(wait + CARD_FIXED)));
  return wait && width > fit.width ? { width, font: fit.font } : fit;
}

/** Variables CSS para el contenedor de las tarjetas (las lee mp-match-card). */
export function cardVars(f: BoardFit): Record<string, string> {
  return { '--card-w': f.width + 'px', '--name-fs': f.font + 'px' };
}
