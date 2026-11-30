import { Component, computed, input } from '@angular/core';

export interface Bar { label: string; value: number; title?: string; mark?: boolean; }

/** Gráfico de barras sencillo (sin librerías), con el mismo estilo que el de Contabilidad. */
@Component({
  selector: 'mp-stats-bars',
  template: `
    <div class="chart" role="img" [attr.aria-label]="aria()" [style.grid-template-columns]="'repeat(' + bars().length + ', minmax(0, 1fr))'"
         [style.height.px]="height()">
      @for (b of bars(); track $index) {
        <div class="col" [class.mark]="b.mark" [title]="b.title ?? (b.label + ': ' + b.value)">
          <div class="bar-area">
            @if (b.value > 0) { <div class="bar" [style.height.%]="b.value / max() * 100"></div> }
          </div>
          @if (showLabel($index)) { <span class="lbl">{{ b.label }}</span> } @else { <span class="lbl"></span> }
        </div>
      }
    </div>
  `,
  styles: [`
    .chart { display: grid; gap: 2px; margin: 14px 0 4px; }
    .col { display: flex; flex-direction: column; align-items: center; min-width: 0; border-radius: 4px; }
    .col.mark { background: var(--court-3); }
    .bar-area { flex: 1; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
    .bar { width: min(26px, 72%); min-height: 2px; background: var(--court); border-radius: 3px 3px 0 0; transition: background .15s; }
    .col.mark .bar { background: var(--gold-ink); }
    .col:hover .bar { background: var(--gold-ink); }
    .lbl { font-size: .68rem; color: var(--ink-2); height: 1.4em; white-space: nowrap; margin-top: 4px; }
  `],
})
export class StatsBarsComponent {
  bars = input.required<Bar[]>();
  height = input(200);
  /** Texto para lectores de pantalla. */
  label = input('Gráfico');
  max = computed(() => Math.max(...this.bars().map(b => b.value), 1));
  aria = computed(() => this.label() + ': ' + this.bars().map(b => `${b.label} ${b.value}`).join(', '));
  /** Con muchas barras solo se ponen algunas etiquetas para que no se pisen. */
  showLabel(i: number) {
    const n = this.bars().length;
    const step = n <= 14 ? 1 : n <= 31 ? 3 : n <= 62 ? 7 : 14;
    return i % step === 0;
  }
}
