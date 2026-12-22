import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AdjustMove, AdjustPlan, Tournament } from '../../core/models';
import { dayName, hhmm, shortDate } from '../../core/format';
import { ToastService } from '../../core/toast.service';
import { TrPipe } from '../../core/tr.pipe';
import { tr } from '../../core/i18n';
import { LoadingComponent } from '../../shared/loading.component';

/**
 * «Ajustar horario»: cambios de hora que evitan que un jugador de dos categorías coincida en dos partidos, sin tocar los
 * cuadros. Enseña la lista y no cambia nada hasta que el club la acepta. Solo para el club.
 */
@Component({
  selector: 'mp-adjust-dialog',
  imports: [TrPipe, LoadingComponent],
  template: `
    <div class="backdrop" (click)="close()">
      <div class="modal adjust" (click)="$event.stopPropagation()" role="dialog" aria-modal="true" aria-labelledby="adj-title">
        <div class="modal-head">
          <div>
            <h3 id="adj-title">{{ 'Ajustar horario' | tr }}</h3>
            <p class="small muted" style="margin:4px 0 0">{{ 'Evita que quien juega dos categorías coincida en dos partidos, moviendo solo horas. Los cuadros no cambian, ni los partidos jugados o en juego.' | tr }}</p>
          </div>
          <button class="icon-btn" (click)="close()" [disabled]="busy()" [attr.aria-label]="'Cerrar' | tr">✕</button>
        </div>

        <label class="check small"><input type="checkbox" [checked]="includeFixed()" [disabled]="loading() || busy()" (change)="toggleFixed()">
          {{ 'Mover también los partidos cuya hora puse a mano' | tr }}</label>

        @if (loading()) { <mp-loading [text]="'Buscando huecos…' | tr" [inline]="true" /> }
        @else if (plan(); as p) {
          @if (p.moves.length) {
            <p class="head"><b>{{ p.moves.length === 1 ? ('1 partido cambiaría de hora' | tr) : ('{n} partidos cambiarían de hora' | tr: { n: p.moves.length }) }}</b></p>
            <ul class="moves">
              @for (m of p.moves; track m.matchId) {
                <li>
                  <div class="what"><b>{{ 'P{n}' | tr: { n: m.number } }}</b> · {{ m.categoryName }}@if (m.roundName) { · {{ m.roundName }} }
                    @if (m.pair1 && m.pair2) { <span class="muted pairs">{{ m.pair1 }} – {{ m.pair2 }}</span> }</div>
                  <div class="when"><span class="muted">{{ when(m.fromDate, m.fromTime) }}</span> <span class="to" aria-hidden="true">→</span>
                    <b>{{ m.toDate === m.fromDate ? time(m.toTime) : when(m.toDate, m.toTime) }}</b></div>
                </li>
              }
            </ul>
          } @else if (!p.stillClashing.length) {
            <div class="notice ok-box"><b>{{ 'No hay nada que ajustar.' | tr }}</b> {{ 'Ningún jugador puede coincidir en dos partidos.' | tr }}</div>
          } @else {
            <div class="notice warn">{{ 'No hay ningún cambio que mejore el horario sin empeorar otra cosa.' | tr }}</div>
          }
          @if (p.stillClashing.length) {
            <p class="small still">{{ 'Aún podrían coincidir en dos partidos: {x}.' | tr: { x: p.stillClashing.join(', ') } }}</p>
          } @else if (p.moves.length) {
            <p class="small still">{{ 'Después, ningún jugador podrá coincidir en dos partidos.' | tr }}</p>
          }
          @if (p.moves.length && t().publicVisible) {
            <p class="small muted">{{ 'La página pública mostrará las horas nuevas al momento: avisa a las parejas.' | tr }}</p>
          }
        }

        <div class="modal-foot">
          <button class="btn ghost" (click)="close()" [disabled]="busy()">{{ (plan()?.moves?.length ? 'Cancelar' : 'Cerrar') | tr }}</button>
          @if (plan()?.moves?.length && !loading()) {
            <button class="btn" (click)="apply()" [disabled]="busy()">{{ 'Aplicar cambios' | tr }}</button>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .adjust { width: min(680px, 100%); }
    .check { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
    .ok-box { border-left-color: var(--ok); }
    .head { margin: 0 0 8px; }
    .moves { list-style: none; padding: 0; margin: 0; border: 1px solid var(--rule); border-radius: var(--r-md); background: #fff; }
    .moves li { display: flex; justify-content: space-between; align-items: center; gap: 6px 16px; flex-wrap: wrap; padding: 10px 14px; font-size: .9rem; }
    .moves li + li { border-top: 1px solid var(--rule-2); }
    .what { flex: 1 1 260px; }
    .pairs { display: block; font-size: .82rem; }
    .when { white-space: nowrap; font-variant-numeric: tabular-nums; }
    .to { margin: 0 8px; color: var(--ink-3); }
    .still { margin: 12px 0 0; }
  `],
})
export class AdjustDialogComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  t = input.required<Tournament>();
  /** true si se han aplicado cambios (hay que recargar el torneo). */
  closed = output<boolean>();

  plan = signal<AdjustPlan | null>(null);
  loading = signal(true);
  busy = signal(false);
  includeFixed = signal(false);

  ngOnInit() { this.load(); }

  async load() {
    this.loading.set(true);
    this.plan.set(null);
    try { this.plan.set(await this.api.previewAdjust(this.t().id, this.includeFixed())); }
    catch (e) { this.toast.error(e); }
    finally { this.loading.set(false); }
  }

  toggleFixed() {
    this.includeFixed.update(v => !v);
    this.load();
  }

  async apply() {
    const moves: AdjustMove[] = this.plan()?.moves ?? [];
    if (this.busy() || !moves.length) return;
    this.busy.set(true);
    try {
      await this.api.applyAdjust(this.t().id, this.includeFixed(), moves);
      this.toast.ok(moves.length === 1 ? tr('1 partido cambiado de hora') : tr('{n} partidos cambiados de hora', { n: moves.length }));
      this.closed.emit(true);
    } catch (e) {
      this.toast.error(e);
      await this.load(); // si el horario ha cambiado mientras tanto, se enseñan los cambios nuevos
    } finally { this.busy.set(false); }
  }

  close() { if (!this.busy()) this.closed.emit(false); }

  time(t: string) { return hhmm(t); }
  when(d: string, t: string) { return `${dayName(d)} ${shortDate(d)} ${hhmm(t)}`; }
}
