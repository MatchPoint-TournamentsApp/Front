import { isChunkLoadError, reloadOnce, RELOAD_GUARD_MS } from './chunk-reload';

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('chunk-reload', () => {
  it('reconoce los fallos de carga de archivos de la web', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/chunk-AB12CD34.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Http failure response for /api: 500'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it('recarga una vez y no vuelve a hacerlo enseguida', () => {
    const s = memory();
    let n = 0;
    expect(reloadOnce(() => n++, s, 1_000_000)).toBe(true);
    expect(reloadOnce(() => n++, s, 1_000_000 + 5_000)).toBe(false);
    expect(n).toBe(1);
    expect(reloadOnce(() => n++, s, 1_000_000 + RELOAD_GUARD_MS + 1)).toBe(true);
    expect(n).toBe(2);
  });

  it('funciona sin sessionStorage', () => {
    let n = 0;
    expect(reloadOnce(() => n++, null)).toBe(true);
    expect(n).toBe(1);
  });
});
