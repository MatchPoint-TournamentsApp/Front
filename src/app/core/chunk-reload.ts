// Tras un despliegue cambian los nombres de los archivos de la web (llevan huella). Quien tenga la web abierta
// pide al navegar un archivo que ya no existe y la página se queda en blanco. Aquí se detecta y se recarga
// UNA vez (con la versión nueva). index.html tiene la misma protección para el arranque (antes de Angular).

const KEY = 'mp-chunk-reload';
/** Si ya se recargó hace menos de esto, no se vuelve a recargar (evita bucles si el fallo es otro). */
export const RELOAD_GUARD_MS = 30_000;

const PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Expected a JavaScript.*module script/i,
  /Loading chunk [\w-]+ failed/i,
  /ChunkLoadError/i,
];

export function isChunkLoadError(err: unknown): boolean {
  const text = err instanceof Error ? `${err.name}: ${err.message}` : String(err ?? '');
  return PATTERNS.some(p => p.test(text));
}

/** Recarga si no se ha recargado por lo mismo hace poco. Devuelve si lo ha hecho. */
export function reloadOnce(
  go: () => void,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = safeSession(),
  now = Date.now(),
): boolean {
  const last = Number(storage?.getItem(KEY) ?? 0);
  if (last && now - last < RELOAD_GUARD_MS) return false;
  storage?.setItem(KEY, String(now));
  go();
  return true;
}

function safeSession(): Storage | null {
  try { return sessionStorage; } catch { return null; }
}

/** Para `withNavigationErrorHandler`: si falla la carga de una página, la abre recargando la web. */
export function reloadOnChunkError(err: { error: unknown; url: string }): void {
  if (isChunkLoadError(err.error)) reloadOnce(() => location.assign(err.url));
}
