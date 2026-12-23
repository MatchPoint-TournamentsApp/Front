// Textos que genera el Back en español dentro de los datos (nombres de ronda y huecos por decidir).
// Se traducen al llegar las respuestas de la API (api.service), así todos los componentes los ven ya traducidos.
import { lang, tr } from './i18n';

const consolation = (s: string) => tr('{x} de consolación', { x: s });

/** «Cuartos de final» → «Quarter-finals», «Jornada 3» → «Matchday 3», «Ganador P5» → «Winner M5»… */
export function backLabel(s: string): string {
  const exact: Record<string, () => string> = {
    'Final': () => tr('Final'),
    'Semifinal': () => tr('Semifinal'),
    'Cuartos de final': () => tr('Cuartos de final'),
    'Octavos de final': () => tr('Octavos de final'),
    'Dieciseisavos de final': () => tr('Dieciseisavos de final'),
    'Final de consolación': () => tr('Final de consolación'),
    'Previa de consolación': () => tr('Previa de consolación'),
    '3º y 4º puesto': () => tr('3.º y 4.º puesto'),
    'Final cuadro A': () => tr('Final cuadro {x}', { x: 'A' }),
    'Final cuadro B': () => tr('Final cuadro {x}', { x: 'B' }),
    'Final consolación cuadro A': () => tr('Final consolación cuadro {x}', { x: 'A' }),
    'Final consolación cuadro B': () => tr('Final consolación cuadro {x}', { x: 'B' }),
  };
  if (exact[s]) return exact[s]();
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(.+) de consolación$/)) && m[1] !== s) {
    const base = backLabel(m[1]);
    if (base !== m[1]) return consolation(base);
  }
  if ((m = s.match(/^Jornada (\d+)$/))) return tr('Jornada {n}', { n: m[1] });
  if ((m = s.match(/^Ronda de (\d+)$/))) return tr('Ronda de {n}', { n: m[1] });
  if ((m = s.match(/^Ganador P(\d+)$/))) return tr('Ganador P{n}', { n: m[1] });
  if ((m = s.match(/^Perdedor P(\d+)$/))) return tr('Perdedor P{n}', { n: m[1] });
  if ((m = s.match(/^(.+) si pierden P(\d+)$/))) return tr('{p} si pierden P{n}', { p: m[1], n: m[2] });
  if ((m = s.match(/^(\d+)º Grupo (.+)$/))) return tr('Grupo {g}, n.º {n}', { n: m[1], g: m[2] });
  return s;
}

/** Recorre una respuesta de la API y traduce roundName y placeholder (solo si el idioma no es el español). */
export function localizeBack<T>(data: T): T {
  if (lang() === 'es') return data;
  const walk = (v: unknown) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    for (const k in o) {
      const x = o[k];
      if ((k === 'roundName' || k === 'placeholder') && typeof x === 'string') o[k] = backLabel(x);
      else if (x && typeof x === 'object') walk(x);
    }
  };
  walk(data);
  return data;
}
