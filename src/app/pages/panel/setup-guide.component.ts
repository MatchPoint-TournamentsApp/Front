import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Capacity, Club, Day, MatchFormat, Tournament, TournamentRequest } from '../../core/models';
import { dayName, hhmm, MATCH_FORMAT_LABEL, range, shortDate } from '../../core/format';
import { crossesMidnight, dayHoursProblem } from '../../core/playtime';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { CategoriesTabComponent } from './categories-tab.component';
import { SponsorsTabComponent } from './sponsors-tab.component';
import { STEPS, copyHours, requestFrom, saveStep, savedStep } from './setup-guide';
import { TrPipe } from '../../core/tr.pipe';
import { tr } from '../../core/i18n';

/**
 * Guía paso a paso para configurar un torneo nuevo: fechas y partidos, días y horario, pistas, categorías,
 * inscripción y precios, patrocinadores y resumen. Se abre al entrar al torneo hasta terminarla
 * (o «No volver a mostrar»); cada paso se guarda al pulsar «Siguiente».
 */
@Component({
  selector: 'mp-setup-guide',
  imports: [TrPipe, FormsModule, RouterLink, CategoriesTabComponent, SponsorsTabComponent],
  template: `
    <div class="backdrop">
      <div class="modal guide" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <div class="modal-head">
          <div>
            <span class="eyebrow">{{ 'Configura tu torneo · paso {n} de {m}' | tr: { n: step() + 1, m: steps.length } }}</span>
            <h3 id="guide-title">{{ steps[step()].title }}</h3>
          </div>
          <button class="icon-btn" (click)="later()" [attr.aria-label]="'Terminar más tarde' | tr" [title]="'Terminar más tarde' | tr">✕</button>
        </div>
        <ol class="progress" aria-hidden="true">
          @for (s of steps; track s.key; let i = $index) {
            <li [class.done]="i < step()" [class.on]="i === step()"><button type="button" (click)="goTo(i)" [disabled]="busy()">{{ i + 1 }}</button><span>{{ s.title }}</span></li>
          }
        </ol>

        <div class="body">
          @switch (steps[step()].key) {
            @case ('match') {
              <p class="muted">{{ 'Empezamos por lo básico. Todo esto se puede cambiar después en Ajustes.' | tr }}</p>
              <div class="grid-2">
                <label class="field"><span>{{ 'Empieza' | tr }}</span><input type="date" [(ngModel)]="req.startDate"></label>
                <label class="field"><span>{{ 'Termina' | tr }}</span><input type="date" [(ngModel)]="req.endDate" [min]="req.startDate"></label>
              </div>
              <div class="grid-2">
                <label class="field"><span>{{ 'Duración de cada partido' | tr }}</span>
                  <select [(ngModel)]="req.matchDurationMinutes">@for (m of [45, 60, 75, 90, 105, 120]; track m) { <option [ngValue]="m">{{ m }} min</option> }</select></label>
                <label class="field"><span>{{ 'Descanso mínimo entre partidos de una pareja' | tr }}</span>
                  <select [(ngModel)]="req.minRestMinutes">@for (m of [0, 15, 30, 45, 60, 90, 120]; track m) { <option [ngValue]="m">{{ m }} min</option> }</select></label>
              </div>
              <div class="field"><span>{{ 'Formato de los partidos' | tr }}</span>
                <div class="seg">
                  @for (fm of formats; track fm) { <button type="button" [class.on]="req.matchFormat === fm" (click)="req.matchFormat = fm">{{ formatLabel[fm] }}</button> }
                </div>
              </div>
            }
            @case ('days') {
              <p class="muted">{{ '¿A qué horas se puede jugar cada día? Los partidos se colocan solo dentro de estas franjas. Para jugar de madrugada, pon el cierre del día siguiente (por ejemplo, de 16:00 a 01:00).' | tr }}</p>
              <div class="days">
                @for (d of days; track d.playDate; let i = $index) {
                  <div class="drow">
                    <b>{{ label(d.playDate) }}</b>
                    <input type="time" [(ngModel)]="d.startTime" [attr.aria-label]="'Desde el {d}' | tr: { d: label(d.playDate) }">
                    <span class="muted">{{ 'a' | tr }}</span>
                    <input type="time" [(ngModel)]="d.endTime" [attr.aria-label]="'Hasta el {d}' | tr: { d: label(d.playDate) }">
                    @if (i === 0 && days.length > 1) { <button type="button" class="btn ghost sm" (click)="days = copy(days)">{{ 'Copiar a todos los días' | tr }}</button> }
                    @if (hint(d); as h) { <small class="hint" [class.bad]="h.bad">{{ h.text }}</small> }
                  </div>
                }
              </div>
            }
            @case ('courts') {
              @if (club(); as c) {
                @if (!c.courts.length) {
                  <div class="notice warn">{{ 'Tu club no tiene pistas dadas de alta. Añádelas en' | tr }}
                    <a [routerLink]="['/panel/club', c.id, 'editar']" (click)="later()">{{ 'Datos del club' | tr }}</a> {{ 'y vuelve aquí.' | tr }}</div>
                } @else {
                  <p class="muted">{{ '¿Qué pistas se usan para el torneo?' | tr }}</p>
                  <div class="courts">
                    @for (ct of c.courts; track ct.id) {
                      <label class="check" [class.off]="!ct.active">
                        <input type="checkbox" [checked]="courtIds.has(ct.id)" [disabled]="!ct.active" (change)="toggleCourt(ct.id)"> {{ ct.name }}
                        @if (!ct.active) { <span class="tiny muted">{{ '(inactiva)' | tr }}</span> }
                      </label>
                    }
                  </div>
                  @if (courtIds.size > 1) {
                    <p class="muted" style="margin-top:18px">{{ '¿Usáis todas cada día? Si algún día hay menos (por ejemplo, el club sigue abierto), indícalo.' | tr }}</p>
                    <div class="days">
                      @for (d of days; track d.playDate) {
                        <div class="drow"><b>{{ label(d.playDate) }}</b>
                          <select [ngModel]="d.courtCount ?? 0" (ngModelChange)="d.courtCount = $event || null" [attr.aria-label]="'Pistas el {d}' | tr: { d: label(d.playDate) }">
                            <option [ngValue]="0">{{ 'Todas ({n})' | tr: { n: courtIds.size } }}</option>
                            @for (n of courtOptions(); track n) { <option [ngValue]="n">{{ n }}</option> }
                          </select></div>
                      }
                    </div>
                  }
                }
              }
            }
            @case ('categories') {
              <p class="muted">{{ 'Crea las categorías del torneo (por ejemplo «3.ª masculina» o «Mixta»). Puedes añadir varias seguidas.' | tr }}</p>
              <mp-categories-tab [t]="t()" (changed)="changed.emit()" />
            }
            @case ('registration') {
              <label class="switch"><input type="checkbox" [(ngModel)]="req.registrationOpen"> {{ 'Inscripción pública abierta' | tr }}</label>
              <small class="muted">{{ 'Las parejas se apuntan desde el enlace del torneo; llegan como pendientes y tú las confirmas.' | tr }}</small>
              <label class="switch"><input type="checkbox" [(ngModel)]="req.publicVisible"> {{ 'Torneo visible en la web' | tr }}</label>
              <h4>{{ 'Precio por jugador' | tr }}</h4>
              <div class="fees">
                <span></span><span class="tiny muted">{{ '1.ª inscripción' | tr }}</span><span class="tiny muted">{{ '2.ª y siguientes' | tr }}</span>
                <b>{{ 'General' | tr }}</b>
                <input type="number" min="0" step="0.5" [(ngModel)]="req.entryFee" [attr.aria-label]="'Precio general' | tr" placeholder="0">
                <input type="number" min="0" step="0.5" [(ngModel)]="req.entryFeeSecond" [attr.aria-label]="'Precio general de 2.ª inscripción' | tr" [placeholder]="'Igual' | tr">
                <b>{{ 'Alumno del club' | tr }}</b>
                <input type="number" min="0" step="0.5" [(ngModel)]="req.entryFeeStudent" [attr.aria-label]="'Precio de alumno' | tr" [placeholder]="'Igual que general' | tr">
                <input type="number" min="0" step="0.5" [(ngModel)]="req.entryFeeStudentSecond" [attr.aria-label]="'Precio de alumno de 2.ª inscripción' | tr" [placeholder]="'Igual' | tr">
              </div>
              <small class="muted">{{ 'Vacío = el mismo que a su izquierda o que el general. Solo sirve para llevar los pagos en la pestaña Pagos.' | tr }}</small>
            }
            @case ('sponsors') {
              <p class="muted">{{ 'Opcional. Los logos salen en la página pública, en los carteles y en el Modo TV. Puedes saltar este paso.' | tr }}</p>
              <mp-sponsors-tab [t]="t()" (changed)="changed.emit()" />
            }
            @case ('summary') {
              <ul class="summary">
                <li><span>{{ 'Fechas' | tr }}</span><b>{{ dates() }}</b></li>
                <li><span>{{ 'Partidos' | tr }}</span><b>{{ t().matchDurationMinutes }} min · {{ 'descanso {n} min' | tr: { n: t().minRestMinutes } }} · {{ formatLabel[t().matchFormat ?? 'SUPER_TIEBREAK'] }}</b></li>
                <li><span>{{ 'Horario' | tr }}</span><b>@for (d of t().days; track d.playDate) { <span class="d">{{ label(d.playDate) }} {{ hh(d.startTime) }}–{{ hh(d.endTime) }}</span> }</b></li>
                <li><span>{{ 'Pistas' | tr }}</span><b>{{ t().courtIds.length }}</b></li>
                <li><span>{{ 'Categorías' | tr }}</span><b>{{ t().categories.length ? catNames() : ('Ninguna todavía' | tr) }}</b></li>
                <li><span>{{ 'Inscripción' | tr }}</span><b>{{ (t().registrationOpen ? 'Abierta' : 'Cerrada') | tr }} · {{ (t().publicVisible ? 'visible en la web' : 'oculto') | tr }}</b></li>
                <li><span>{{ 'Patrocinadores' | tr }}</span><b>{{ t().sponsors.length || ('Ninguno' | tr) }}</b></li>
              </ul>
              @if (capacity(); as c) {
                <div class="notice" [class.ok-box]="c.ok && !c.tight" [class.warn]="c.ok && c.tight" [class.err]="!c.ok">{{ c.message }}</div>
              }
              @if (!t().categories.length) { <div class="notice warn">{{ 'Te falta crear al menos una categoría para poder inscribir parejas.' | tr }}</div> }
              <p class="muted">{{ 'Siguiente paso: inscribe parejas o comparte el enlace del torneo. Cuando estén todas, genera los cuadros con el botón de arriba.' | tr }}</p>
            }
          }
        </div>

        <div class="modal-foot">
          <button class="btn ghost sm never" (click)="finish()" [disabled]="busy()">{{ 'No volver a mostrar' | tr }}</button>
          <button class="btn ghost" (click)="later()" [disabled]="busy()">{{ 'Terminar más tarde' | tr }}</button>
          @if (step() > 0) { <button class="btn ghost" (click)="back()" [disabled]="busy()">{{ 'Atrás' | tr }}</button> }
          @if (step() < steps.length - 1) {
            <button class="btn" (click)="next()" [disabled]="busy()">{{ busy() ? ('Guardando…' | tr) : (steps[step()].key === 'sponsors' && !t().sponsors.length ? 'Saltar' : 'Siguiente') | tr }}</button>
          } @else {
            <button class="btn ball" (click)="finish()" [disabled]="busy()">{{ 'Terminar' | tr }}</button>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .guide { width: min(860px, 100%); display: flex; flex-direction: column; }
    .eyebrow { color: var(--gold-ink); }
    h3 { margin: 4px 0 0; }
    .progress { list-style: none; padding: 0; margin: 0 0 18px; display: flex; gap: 6px; flex-wrap: wrap; }
    .progress li { display: flex; align-items: center; gap: 6px; font-size: .78rem; color: var(--ink-2); }
    .progress li span { display: none; }
    .progress li.on span { display: inline; color: var(--ink); font-weight: 500; }
    .progress button { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--rule); background: #fff; font: 500 .8rem var(--body); cursor: pointer; color: var(--ink-2); }
    .progress li.done button { background: var(--court-3); border-color: var(--gold); color: var(--gold-ink); }
    .progress li.on button { background: var(--night); border-color: var(--night); color: var(--cream); }
    .body { flex: none; min-height: 260px; display: flex; flex-direction: column; gap: 12px; }
    .body .seg { width: fit-content; }
    .body h4 { margin: 10px 0 0; }
    .days { display: flex; flex-direction: column; gap: 8px; }
    .drow { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .drow b { min-width: 150px; }
    .drow input[type=time] { width: 120px; }
    .drow select { width: auto; min-width: 140px; }
    .hint { width: 100%; color: var(--ink-2); }
    .hint.bad { color: var(--danger); }
    .courts { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
    .check.off { opacity: .5; }
    .fees { display: grid; grid-template-columns: auto 1fr 1fr; gap: 8px 12px; align-items: center; max-width: 520px; }
    .summary { list-style: none; padding: 0; margin: 0; }
    .summary li { display: flex; gap: 14px; padding: 9px 0; border-bottom: 1px solid var(--rule-2); }
    .summary li > span { width: 130px; flex: none; color: var(--ink-2); }
    .summary li b { font-weight: 500; display: flex; flex-wrap: wrap; gap: 4px 14px; }
    .notice.err { background: var(--danger-bg); color: var(--danger); }
    .never { margin-right: auto; }
    @media (max-width: 600px) { .drow b { min-width: 100%; } .never { margin-right: 0; } }
  `],
})
export class SetupGuideComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  t = input.required<Tournament>();
  club = input<Club | null>(null);
  /** Algo guardado: el torneo se vuelve a cargar. */
  changed = output<void>();
  /** Cerrada: {@code done} si la ha terminado (o no quiere verla más). */
  closed = output<{ done: boolean }>();

  steps = STEPS;
  formats: MatchFormat[] = ['SUPER_TIEBREAK', 'THREE_SETS'];
  formatLabel = MATCH_FORMAT_LABEL;
  step = signal(0);
  busy = signal(false);
  capacity = signal<Capacity | null>(null);

  /** Borradores de los pasos (se guardan al pulsar «Siguiente»). */
  req!: TournamentRequest;
  days: Day[] = [];
  courtIds = new Set<string>();

  dates = computed(() => range(this.t().startDate, this.t().endDate));
  catNames = computed(() => this.t().categories.map(c => c.name).join(', '));

  ngOnInit() {
    this.load();
    this.step.set(savedStep(this.t().id));
    if (this.steps[this.step()].key === 'summary') this.loadCapacity();
  }

  /** Borradores con lo que hay guardado ahora. */
  private load() {
    const t = this.t();
    this.req = requestFrom(t);
    this.days = t.days.map(d => ({ ...d, startTime: hhmm(d.startTime), endTime: hhmm(d.endTime),
      courtCount: d.courtCount && d.courtCount < t.courtIds.length ? d.courtCount : null }));
    this.courtIds = new Set(t.courtIds);
  }

  label(d: string) { return `${dayName(d)} ${shortDate(d)}`; }
  hh(t: string) { return hhmm(t); }
  copy(days: Day[]) { return copyHours(days); }
  toggleCourt(id: string) { this.courtIds.has(id) ? this.courtIds.delete(id) : this.courtIds.add(id); }
  courtOptions() { return Array.from({ length: Math.max(0, this.courtIds.size - 1) }, (_, i) => i + 1); }

  hint(d: Day): { text: string; bad: boolean } | null {
    const problem = d.startTime && d.endTime ? dayHoursProblem(d) : tr('falta la hora de inicio o de fin');
    if (problem) return { text: problem, bad: true };
    return crossesMidnight(d.startTime, d.endTime) ? { text: tr('Termina de madrugada: hasta las {h} cuenta como del {d}.', { h: d.endTime, d: this.label(d.playDate) }), bad: false } : null;
  }

  /** Guarda el paso actual. false si hay algo que corregir. */
  private async save(): Promise<boolean> {
    const t = this.t();
    switch (this.steps[this.step()].key) {
      case 'match': {
        if (!this.req.startDate || !this.req.endDate || this.req.endDate < this.req.startDate) {
          this.toast.error(tr('Revisa las fechas: el final no puede ser antes del inicio')); return false;
        }
        const datesChanged = this.req.startDate !== t.startDate || this.req.endDate !== t.endDate;
        const saved = await this.api.updateTournament(t.id, this.req);
        // Con fechas nuevas cambian los días: el siguiente paso los enseña ya actualizados
        if (datesChanged) this.days = saved.days.map(d => ({ ...d, startTime: hhmm(d.startTime), endTime: hhmm(d.endTime) }));
        return true;
      }
      case 'days':
      case 'courts': {
        for (const d of this.days) {
          const p = dayHoursProblem(d);
          if (p) { this.toast.error(tr('Revisa el {d}: {p}.', { d: this.label(d.playDate), p })); return false; }
        }
        if (this.steps[this.step()].key === 'courts') {
          if (!this.club()?.courts.length) return true;
          if (!this.courtIds.size) { this.toast.error(tr('Elige al menos una pista')); return false; }
          await this.api.setCourts(t.id, [...this.courtIds]);
        }
        // Si ya hay parejas con restricciones en días que cambian, que el club lo vea antes
        const losses = await this.api.previewDays(t.id, this.days, !!t.finalsLastDay);
        if (losses.length && !(await this.confirm.ask({ title: tr('Se quitarán restricciones de algunas parejas'),
          message: losses.map(l => `${this.label(l.date)}: ${l.pairs.join(', ')}`).join('. '), ok: tr('Guardar igualmente'), danger: true }))) return false;
        await this.api.setDays(t.id, this.days, !!t.finalsLastDay);
        return true;
      }
      case 'registration':
        await this.api.updateTournament(t.id, { ...requestFrom(t), registrationOpen: this.req.registrationOpen,
          publicVisible: this.req.publicVisible, entryFee: this.req.entryFee, entryFeeSecond: this.req.entryFeeSecond,
          entryFeeStudent: this.req.entryFeeStudent, entryFeeStudentSecond: this.req.entryFeeStudentSecond });
        return true;
      default:
        return true;   // categorías y patrocinadores se guardan en su propia ventana
    }
  }

  async next() { await this.move(this.step() + 1, true); }
  async back() { await this.move(this.step() - 1, false); }
  async goTo(i: number) { if (i !== this.step()) await this.move(i, i > this.step()); }

  private async move(to: number, saveFirst: boolean) {
    this.busy.set(true);
    try {
      if (saveFirst && !(await this.save())) return;
      if (saveFirst) this.changed.emit();
      this.step.set(to);
      saveStep(this.t().id, to);
      if (this.steps[to].key === 'summary') this.loadCapacity();
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }

  private loadCapacity() {
    this.api.capacity(this.t().id).then(c => this.capacity.set(c)).catch(() => this.capacity.set(null));
  }

  /** Cerrar sin terminar: se volverá a abrir la próxima vez (en el mismo paso). */
  later() { this.closed.emit({ done: false }); }

  /** Terminada (o «No volver a mostrar», sin guardar el paso a medias): no se abre más. */
  async finish() {
    this.busy.set(true);
    try {
      await this.api.setSetupCompleted(this.t().id, true);
      saveStep(this.t().id, 0);
      this.changed.emit();
      this.closed.emit({ done: true });
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }
}
