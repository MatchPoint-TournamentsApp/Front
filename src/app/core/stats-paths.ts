// Qué páginas cuentan para las estadísticas y de dónde llega el visitante (sin Angular, para poder probarlo).

/** El panel del club, la administración y las páginas de cuenta no cuentan como visitas del público. */
export function isPrivate(path: string) {
  return /^\/(panel|admin|nueva-contrasena)(\/|$)/.test(path);
}

/** Dominio de la web desde la que se ha llegado (sin «www.»), o null si es directo o desde nuestra propia web. */
export function externalSource(referrer = document.referrer, host = location.hostname): string | null {
  try {
    if (!referrer) return null;
    const h = new URL(referrer).hostname.replace(/^www\./, '');
    return h && h !== host.replace(/^www\./, '') ? h : null;
  } catch { return null; }
}
