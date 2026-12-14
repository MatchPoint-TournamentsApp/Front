// Diccionarios de traducción (se cargan solo si el idioma no es el español).
import type { Dict } from '../core/i18n';
import { WEB } from './web';
import { PANEL } from './panel';

export const DICTS: readonly Dict[] = [WEB, PANEL];
