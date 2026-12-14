import { Pipe, PipeTransform } from '@angular/core';
import { tr } from './i18n';

/** Uso: {{ «texto en español» | tr }} o, con marcadores, {{ «Pista {n}» | tr: { n: 3 } }} */
@Pipe({ name: 'tr' })
export class TrPipe implements PipeTransform {
  transform(es: string, params?: Record<string, string | number | null | undefined>): string { return tr(es, params); }
}
