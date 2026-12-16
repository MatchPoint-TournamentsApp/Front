/**
 * Nombres de las parejas en las tarjetas del cuadro: si no caben en su línea, se reduce
 * un poco la letra (solo esa línea) en vez de cortarlos.
 */

export const NAME_FONT = 11.5;   // px, la letra normal de la línea
export const NAME_MIN_FONT = 9;  // px, por debajo no se reduce (queda «…» y el título)
const LETTER_SPACING = 0.02;     // em, el de la línea normal (al reducir se quita)

/** Tamaño de letra para que un texto que mide `width` px a NAME_FONT quepa en `avail` px; null si ya cabe. */
export function fitFont(width: number, avail: number): number | null {
  if (width <= avail || avail <= 0) return null;
  const size = Math.floor(NAME_FONT * (avail / width) * 10) / 10;
  return Math.max(NAME_MIN_FONT, size);
}

let ctx: CanvasRenderingContext2D | null | undefined;
const cache = new Map<string, number>();

/**
 * Ancho en px del nombre tal como se pinta (mayúsculas, Barlow, NAME_FONT) sin el espaciado
 * entre letras; null si no se puede medir (sin navegador).
 */
export function measureName(text: string, bold: boolean): number | null {
  if (ctx === undefined) {
    ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  }
  if (!ctx) return null;
  const key = (bold ? 'b|' : 'n|') + text;
  let w = cache.get(key);
  if (w === undefined) {
    ctx.font = `${bold ? 700 : 500} ${NAME_FONT}px Barlow, system-ui, sans-serif`;
    w = ctx.measureText(text.toUpperCase()).width;
    if (cache.size > 2000) cache.clear();
    cache.set(key, w);
  }
  return w;
}

/** Tamaño de letra para la línea del nombre (null = la normal). */
export function nameFont(text: string, bold: boolean, avail: number): number | null {
  const w = measureName(text, bold);
  if (w === null) return null;
  // con el espaciado normal de la línea; un 3 % de margen por si la fuente aún no ha cargado
  const width = (w + text.length * LETTER_SPACING * NAME_FONT) * 1.03;
  return fitFont(width, avail);
}
