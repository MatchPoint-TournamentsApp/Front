import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DICTS } from '../i18n';
import { detectLang, tr, useDictionaries } from './i18n';

/** Todos los textos marcados para traducir en el código: tr('…') y '…' | tr. */
function keysInCode(): Map<string, string> {
  const found = new Map<string, string>();
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) { if (f !== 'i18n') walk(p); continue; }
      if (!f.endsWith('.ts') || f.endsWith('.spec.ts')) continue;
      const s = readFileSync(p, 'utf8');
      const unq = (v: string) => v.replace(/\\(.)/g, '$1');
      for (const m of s.matchAll(/\btr\(\s*'((?:[^'\\]|\\.)*)'/g)) found.set(unq(m[1]), p);
      for (const m of s.matchAll(/\btr\(\s*"((?:[^"\\]|\\.)*)"/g)) found.set(unq(m[1]), p);
      for (const m of s.matchAll(/'((?:[^'\\]|\\.)*)'\s*\|\s*tr\b/g)) found.set(unq(m[1]), p);
      for (const m of s.matchAll(/"((?:[^"\\]|\\.)*)"\s*\|\s*tr\b/g)) found.set(unq(m[1]), p);
      // (cond ? 'a' : 'b') | tr: los textos tras ? y : dentro del paréntesis
      for (const m of s.matchAll(/\)\s*\|\s*tr\b/g)) {
        let depth = 0, i = m.index!;
        for (; i >= 0; i--) { if (s[i] === ')') depth++; else if (s[i] === '(' && --depth === 0) break; }
        for (const q of s.slice(i, m.index!).matchAll(/[?:]\s*'((?:[^'\\]|\\.)*)'/g)) found.set(unq(q[1]), p);
      }
    }
  };
  walk(join(process.cwd(), 'src', 'app'));
  return found;
}

const marks = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');

describe('i18n', () => {
  afterEach(() => useDictionaries('es', []));

  it('elige el idioma: ?lang > guardado > navegador > español', () => {
    expect(detectLang('?lang=ca', 'en', ['pt-PT'])).toBe('ca');
    expect(detectLang('', 'en', ['pt-PT'])).toBe('en');
    expect(detectLang('?lang=xx', null, ['pt-BR', 'es'])).toBe('pt');
    expect(detectLang('', null, ['de-DE', 'en-US'])).toBe('en');
    expect(detectLang('', null, ['de-DE', 'fr'])).toBe('es');
    expect(detectLang('', 'zz', ['ca-ES', 'es-ES'])).toBe('ca');
  });

  it('traduce con marcadores y, si falta, deja el español', () => {
    useDictionaries('en', [{ 'Pista {n}': ['Court {n}', 'Campo {n}', 'Pista {n}'] }]);
    expect(tr('Pista {n}', { n: 3 })).toBe('Court 3');
    expect(tr('Sin traducir')).toBe('Sin traducir');
    useDictionaries('es', []);
    expect(tr('Pista {n}', { n: 3 })).toBe('Pista 3');
  });

  it('todos los textos del código están traducidos a los tres idiomas, sin sobrantes', () => {
    const code = keysInCode();
    const dict = new Map<string, readonly string[]>();
    for (const d of DICTS) for (const k in d) {
      expect(dict.has(k), `repetido en los diccionarios: «${k}»`).toBe(false);
      dict.set(k, d[k]);
    }
    const missing = [...code.keys()].filter(k => !dict.has(k)).map(k => `${k}  (${code.get(k)})`);
    expect(missing, 'sin traducir').toEqual([]);
    const unused = [...dict.keys()].filter(k => !code.has(k));
    expect(unused, 'traducciones que ya no se usan').toEqual([]);
    for (const [k, v] of dict) {
      expect(v.length).toBe(3);
      for (const x of v) {
        expect(x.trim(), `traducción vacía: «${k}»`).not.toBe('');
        expect(marks(x), `marcadores distintos en «${k}» → «${x}»`).toBe(marks(k));
      }
    }
  });
});
