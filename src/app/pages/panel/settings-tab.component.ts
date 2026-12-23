import { LoadingComponent } from '../../shared/loading.component';
import { Component, OnChanges, OnDestroy, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FORM_KIT } from '../../shared/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Capacity, Club, CourtBand, Day, DurationBand, Tournament, TournamentRequest } from '../../core/models';
import { dayName, hhmm, shortDate } from '../../core/format';
import { crossesMidnight, dayHoursProblem, dayMinute, dayRange } from '../../core/playtime';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { TrPipe } from '../../core/tr.pipe';
import { tr } from '../../core/i18n';

type Section = 'general' | 'days' | 'courts' | 'bands' | 'courtBands';
const SECTION_LABEL: Record<Section, string> = {
  general: tr('Datos del torneo (duración del partido, descanso…)'),
  days: tr('Días y horario de juego'),
  courts: tr('Pistas del torneo'),
  bands: tr('Duración por franjas horarias'),
  courtBands: tr('Pistas por tramos horarios'),
};

/** Ajustes del torneo: datos, días y franjas, pistas, inscripción y normas. */
@Component({
  selector: 'mp-settings-tab',
  imports: [TrPipe, LoadingComponent, FormsModule, FORM_KIT],
  template: `
    <div class="guide-link"><button type="button" class="link-btn" (click)="openGuide.emit()">{{ 'Abrir la guía de configuración paso a paso' | tr }}</button></div>
    <div class="grid-2 top">
      <section class="panel stack">
        <h3>{{ 'Inscripciones y visibilidad' | tr }}</h3>
        <label class="switch"><input type="checkbox" [(ngModel)]="f.registrationOpen" (change)="saveGeneral()"> {{ 'Inscripción pública abierta' | tr }}</label>
        <small class="muted">{{ 'Con la inscripción abierta, las parejas se apuntan desde el enlace del torneo. Llegan como pendientes y tú las confirmas.' | tr }}</small>
        <label class="switch"><input type="checkbox" [(ngModel)]="f.publicVisible" (change)="saveGeneral()"> {{ 'Torneo visible para invitados' | tr }}</label>
        <label class="switch"><input type="checkbox" [(ngModel)]="f.liveVisible" (change)="saveGeneral()"> {{ 'Mostrar en directo los partidos en pista' | tr }}</label>
        <small class="muted">{{ 'Si lo desactivas, la página pública no enseña qué partidos se están jugando ni en qué pista. El panel, el modo TV y los resultados siguen igual.' | tr }}</small>
        <label class="switch"><input type="checkbox" disabled [ngModel]="false"> {{ 'Pago online de la inscripción' | tr }}</label>
        <small class="muted">{{ 'Próximamente: cobrar la inscripción al apuntarse.' | tr }}</small>
      </section>
      <section class="panel stack">
        <h3>{{ 'Pistas del torneo' | tr }}</h3>
        @if (club(); as c) {
          <div class="courts">
            @for (ct of c.courts; track ct.id) {
              <label class="check" [class.off]="!ct.active">
                <input type="checkbox" [checked]="courtIds.has(ct.id)" [disabled]="!ct.active" (change)="toggleCourt(ct.id); touch('courts')">
                {{ ct.name }} @if (ct.featured) { <span class="chip ball">{{ 'Central' | tr }}</span> } @if (!ct.active) { <span class="tiny muted">{{ '(inactiva)' | tr }}</span> }
              </label>
            }
          </div>
          <div class="row"><button class="btn ghost sm" (click)="saveCourts()">{{ 'Guardar pistas' | tr }}</button>@if (isDirty('courts')) { <span class="chip warn">{{ 'Sin guardar' | tr }}</span> }</div>
        } @else { <mp-loading [text]="'Cargando pistas…' | tr" [inline]="true" /> }
      </section>
    </div>

    <section class="panel">
      <h3>{{ 'Días y horario de juego' | tr }}</h3>
      <p class="small muted">{{ 'Franja en la que se pueden programar partidos cada día y cuántas pistas dedicas al torneo ese día. Los cuadros se generan dentro de estas franjas sin pasar de esas pistas. Para jugar de madrugada, pon la hora de cierre del día siguiente (por ejemplo, el viernes de 16:00 a 01:00): esos partidos cuentan como del viernes.' | tr }}</p>
      <div class="days" (input)="touch('days')" (change)="touch('days')">
        <div class="drow head" aria-hidden="true"><span></span><span>{{ 'Desde' | tr }}</span><span></span><span>{{ 'Hasta' | tr }}</span><span>{{ 'Pistas' | tr }}</span><span>{{ 'Restricciones' | tr }}</span><span></span></div>
        @for (d of days; track d.playDate; let i = $index) {
          <div class="drow">
            <b>{{ label(d.playDate) }}</b>
            <input type="time" [(ngModel)]="d.startTime" [attr.aria-label]="'Desde el {d}' | tr: { d: label(d.playDate) }">
            <span class="muted">{{ 'a' | tr }}</span>
            <input type="time" [(ngModel)]="d.endTime" [attr.aria-label]="'Hasta el {d}' | tr: { d: label(d.playDate) }">
            <select [(ngModel)]="d.courtCount" [attr.aria-label]="'Pistas el {d}' | tr: { d: label(d.playDate) }">
              <option [ngValue]="null">{{ 'Todas ({n})' | tr: { n: courtsTotal() } }}</option>
              @for (n of courtOptions(); track n) { <option [ngValue]="n">{{ n === 1 ? ('1 pista' | tr) : ('{n} pistas' | tr: { n }) }}</option> }
            </select>
            <label class="check allow" [title]="(isLastAndFinals(i) ? 'Con semifinales y finales el último día, ese día no admite restricciones' : 'Las parejas pueden indicar a qué horas no pueden este día') | tr">
              <input type="checkbox" [checked]="d.restrictionsAllowed !== false && !isLastAndFinals(i)" [disabled]="isLastAndFinals(i)"
                     (change)="d.restrictionsAllowed = $any($event.target).checked" [attr.aria-label]="'Admite restricciones el {d}' | tr: { d: label(d.playDate) }">
              <span class="small">{{ 'Admite' | tr }}</span>
            </label>
            <button class="icon-btn" (click)="removeDay(i); touch('days')" [attr.aria-label]="'Quitar día' | tr">✕</button>
          </div>
          @if (lateHint(d); as h) { <div class="late-hint small" [class.bad]="h.bad">{{ h.text }}</div> }
        }
      </div>
      <label class="switch finals" (change)="touch('days')">
        <input type="checkbox" [(ngModel)]="finalsLastDay"> {{ 'Semifinales y finales el último día, sí o sí' | tr }}
      </label>
      <small class="muted finals-help">{{ 'Todas las semifinales y finales (también de consolación y el 3.º/4.º puesto) se jugarán el último día. Ese día no admite restricciones de las parejas; el resto de partidos intentará no ocuparlo.' | tr }}</small>
      <div class="row" style="margin-top:12px"><button class="btn ghost sm" (click)="saveDays()">{{ 'Guardar horario' | tr }}</button>@if (isDirty('days')) { <span class="chip warn">{{ 'Sin guardar' | tr }}</span> }</div>

      <details class="adv" [open]="bands.length > 0 || isDirty('bands')">
        <summary>
          <span>{{ 'Duración avanzada por franjas horarias' | tr }}</span>
          <span class="small muted">@if (savedBands()) { {{ savedBands() === 1 ? ('1 franja con otra duración' | tr) : ('{n} franjas con otra duración' | tr: { n: savedBands() }) }} } @else { {{ 'Opcional: todo el torneo usa {n} min' | tr: { n: t().matchDurationMinutes } }} }</span>
        </summary>
        <p class="small muted">{{ 'Por ejemplo, el viernes de 16:00 a 19:00 partidos de 45 min y de 19:00 a 23:59 de 60 min. Los partidos que empiezan dentro de una franja duran lo que diga la franja, también en categorías con duración propia. Fuera de las franjas se usa la duración general (o la de la categoría).' | tr }}</p>
        <div class="bands" (input)="touch('bands')" (change)="touch('bands')">
          @if (bands.length) {
            <div class="brow head" aria-hidden="true"><span>{{ 'Día' | tr }}</span><span>{{ 'Desde' | tr }}</span><span></span><span>{{ 'Hasta' | tr }}</span><span>{{ 'Duración' | tr }}</span><span></span></div>
          }
          @for (b of bands; track $index; let i = $index) {
            <div class="brow">
              <select [(ngModel)]="b.playDate" [attr.aria-label]="'Día de la franja' | tr">
                @for (d of t().days; track d.playDate) { <option [ngValue]="d.playDate">{{ label(d.playDate) }}</option> }
              </select>
              <input type="time" [(ngModel)]="b.fromTime" [attr.aria-label]="'Desde' | tr">
              <span class="muted">{{ 'a' | tr }}</span>
              <input type="time" [(ngModel)]="b.toTime" [attr.aria-label]="'Hasta' | tr">
              <span class="mins"><input type="number" min="30" max="240" step="5" [(ngModel)]="b.minutes" [attr.aria-label]="'Duración en minutos' | tr"> min</span>
              <button class="icon-btn" (click)="removeBand(i)" [attr.aria-label]="'Quitar franja' | tr">✕</button>
            </div>
          }
        </div>
        <div class="row" style="margin-top:12px">
          <button class="btn ghost sm" (click)="addBand()" [disabled]="!t().days.length">+ {{ 'Añadir franja' | tr }}</button>
          <button class="btn ghost sm" (click)="saveBands()">{{ 'Guardar franjas' | tr }}</button>
          @if (isDirty('bands')) { <span class="chip warn">{{ 'Sin guardar' | tr }}</span> }
        </div>
      </details>

      <details class="adv" [open]="courtBands.length > 0 || isDirty('courtBands')">
        <summary>
          <span>{{ 'Pistas por tramos horarios' | tr }}</span>
          <span class="small muted">@if (savedCourtBands()) { {{ savedCourtBands() === 1 ? ('1 tramo con otro número de pistas' | tr) : ('{n} tramos con otro número de pistas' | tr: { n: savedCourtBands() }) }} } @else { {{ 'Opcional: cada día usa el número de pistas de arriba' | tr }} }</span>
        </summary>
        <p class="small muted">{{ 'Por ejemplo, el viernes de 20:00 a 23:59 solo 5 pistas para el torneo. Dentro de un tramo, el horario no pondrá más partidos a la vez que esas pistas (tampoco partidos que empiecen antes y sigan en juego). Fuera de los tramos se usa el número de pistas del día. En el panel de control seguirás teniendo todas las pistas para elegir.' | tr }}</p>
        <div class="bands" (input)="touch('courtBands')" (change)="touch('courtBands')">
          @if (courtBands.length) {
            <div class="brow head" aria-hidden="true"><span>{{ 'Día' | tr }}</span><span>{{ 'Desde' | tr }}</span><span></span><span>{{ 'Hasta' | tr }}</span><span>{{ 'Pistas' | tr }}</span><span></span></div>
          }
          @for (b of courtBands; track $index; let i = $index) {
            <div class="brow">
              <select [(ngModel)]="b.playDate" [attr.aria-label]="'Día del tramo' | tr">
                @for (d of t().days; track d.playDate) { <option [ngValue]="d.playDate">{{ label(d.playDate) }}</option> }
              </select>
              <input type="time" [(ngModel)]="b.fromTime" [attr.aria-label]="'Desde' | tr">
              <span class="muted">{{ 'a' | tr }}</span>
              <input type="time" [(ngModel)]="b.toTime" [attr.aria-label]="'Hasta' | tr">
              <select [(ngModel)]="b.courts" [attr.aria-label]="'Pistas en el tramo' | tr">
                @for (n of allCourtOptions(); track n) { <option [ngValue]="n">{{ n === 1 ? ('1 pista' | tr) : ('{n} pistas' | tr: { n }) }}</option> }
              </select>
              <button class="icon-btn" (click)="removeCourtBand(i)" [attr.aria-label]="'Quitar tramo' | tr">✕</button>
            </div>
          }
        </div>
        <div class="row" style="margin-top:12px">
          <button class="btn ghost sm" (click)="addCourtBand()" [disabled]="!t().days.length || !courtsTotal()">+ {{ 'Añadir tramo' | tr }}</button>
          <button class="btn ghost sm" (click)="saveCourtBands()">{{ 'Guardar tramos' | tr }}</button>
          @if (isDirty('courtBands')) { <span class="chip warn">{{ 'Sin guardar' | tr }}</span> }
        </div>
      </details>

      @if (capacity(); as cap) {
        @if (cap.matches > 0) {
          <div class="capacity" [class.bad]="!cap.ok" [class.tight]="cap.tight">
            <div class="cap-head">
              <b>{{ (!cap.ok ? 'Configuración no válida: no caben todos los partidos' : cap.tight ? 'Caben, pero muy justo' : 'Caben todos los partidos') | tr }}</b>
              <span class="small">{{ '{n} partidos · caben como máximo {m}' | tr: { n: cap.matches, m: cap.maxMatches } }}</span>
            </div>
            @if (cap.lastDayMatches != null) {
              <div class="small">{{ 'Último día: {n} semifinales y finales · caben como máximo {m}' | tr: { n: cap.lastDayMatches, m: cap.lastDayMax } }}</div>
            }
            <div class="small cap-hours">
              {{ 'Horas de pista:' | tr }} @for (d of cap.days; track d.date) { {{ label(d.date) }} {{ hours(d.courtHours) }} h · } <b>{{ 'total {n} h' | tr: { n: hours(cap.courtHours) } }}</b>
              @if (cap.neededHours != null) { · {{ 'horas de partido necesarias:' | tr }} <b>{{ hours(cap.neededHours) }} h</b> }
            </div>
            @if (cap.message) { <div class="small cap-msg">{{ cap.message }}</div> }
            <div class="tiny muted">{{ 'Es un máximo: el orden de las rondas, los descansos y las restricciones de las parejas pueden hacer que quepan algunos menos.' | tr }}</div>
          </div>
        }
      }
    </section>

    <form class="panel stack" #gform="ngForm" mpForm (ngSubmit)="gform.valid ? saveGeneral(true) : advOpen.set(advInvalid(gform))" novalidate
          (input)="touch('general')" (change)="touch('general')">
      <mp-form-errors [form]="gform" />
      <h3>{{ 'Datos del torneo' | tr }}</h3>
      <label class="field"><span>{{ 'Nombre' | tr }}</span><input name="n" [(ngModel)]="f.name" #nRef="ngModel" required><mp-error [control]="nRef" /></label>
      <div class="grid-3">
        <label class="field"><span>{{ 'Empieza' | tr }}</span><input name="s" type="date" [(ngModel)]="f.startDate" #sRef="ngModel" required><mp-error [control]="sRef" /></label>
        <label class="field"><span>{{ 'Termina' | tr }}</span><input name="e" type="date" [(ngModel)]="f.endDate" #eRef="ngModel" required [mpNotBefore]="f.startDate"><mp-error [control]="eRef" /></label>
        <label class="field"><span>{{ 'Color' | tr }}</span><input name="c" type="color" [(ngModel)]="f.primaryColor"></label>
      </div>
      <label class="field"><span>{{ 'Descripción pública' | tr }}</span><textarea name="d" [(ngModel)]="f.description" rows="3"></textarea></label>
      <div class="grid-3">
        <label class="field"><span>{{ 'Duración del partido (min)' | tr }}</span><input name="du" type="number" min="30" max="240" step="5" [(ngModel)]="f.matchDurationMinutes" #duRef="ngModel" required><mp-error [control]="duRef" />
          @if (savedBands()) { <small>{{ 'Algunas franjas horarias tienen otra duración (Días y horario de juego).' | tr }}</small> }</label>
        <label class="field"><span>{{ 'Formato de los partidos' | tr }}</span>
          <select name="mf" [(ngModel)]="f.matchFormat">
            <option value="SUPER_TIEBREAK">{{ '2 sets + super tie-break' | tr }}</option>
            <option value="THREE_SETS">{{ '3 sets' | tr }}</option>
          </select>
          <small>{{ 'Cada partido puede cambiarlo (p. ej. la final a 3 sets) en su ventana, pestaña Resultado.' | tr }}</small></label>
      </div>
      <div class="field fees">
        <span>{{ 'Precio de inscripción por jugador (€)' | tr }}</span>
        <table>
          <thead><tr><th></th><th>{{ '1.ª inscripción' | tr }}</th><th>{{ '2.ª y siguientes' | tr }}</th></tr></thead>
          <tbody>
            <tr><th>{{ 'General' | tr }}</th>
              <td><input name="fe" type="number" min="0" step="0.5" [(ngModel)]="f.entryFee" [placeholder]="'Sin precio' | tr" [attr.aria-label]="'General, 1.ª inscripción' | tr"></td>
              <td><input name="fe2" type="number" min="0" step="0.5" [(ngModel)]="f.entryFeeSecond" [placeholder]="f.entryFee != null ? ('Igual: {x}' | tr: { x: f.entryFee }) : '—'" [attr.aria-label]="'General, 2.ª inscripción' | tr"></td></tr>
            <tr><th>{{ 'Alumno del club' | tr }}</th>
              <td><input name="fs" type="number" min="0" step="0.5" [(ngModel)]="f.entryFeeStudent" [placeholder]="f.entryFee != null ? ('Igual: {x}' | tr: { x: f.entryFee }) : '—'" [attr.aria-label]="'Alumno, 1.ª inscripción' | tr"></td>
              <td><input name="fs2" type="number" min="0" step="0.5" [(ngModel)]="f.entryFeeStudentSecond" [placeholder]="studentSecondHint()" [attr.aria-label]="'Alumno, 2.ª inscripción' | tr"></td></tr>
          </tbody>
        </table>
        <small>{{ 'La 2.ª inscripción es cuando un jugador se apunta en otra categoría del torneo (la 3.ª paga igual). Vacío = el precio de la izquierda (o, en alumno, el general). Marca quién es alumno en la ficha de cada pareja.' | tr }}</small>
      </div>
      <label class="field"><span>{{ 'Normas del torneo (públicas)' | tr }}</span><textarea name="r" [(ngModel)]="f.rules" rows="6"></textarea></label>
      <label class="field"><span>{{ 'Notas del organizador (privadas)' | tr }}</span><textarea name="o" [(ngModel)]="f.organizerNotes" rows="3"
        [placeholder]="'Ajustes pendientes, peticiones de parejas, recordatorios…' | tr"></textarea></label>
      <details class="adv" [open]="advOpen()" (toggle)="advOpen.set($any($event.target).open)">
        <summary>
          <span>{{ 'Opciones avanzadas' | tr }}</span>
          <span class="small muted">{{ 'Descanso {r} min · escalonar {s} min · cuadro A/B desde {n} parejas' | tr: { r: f.minRestMinutes, s: f.courtStaggerMinutes || 0, n: f.splitThreshold } }}</span>
        </summary>
        <div class="grid-3">
          <label class="field"><span>{{ 'Descanso mínimo (min)' | tr }}</span><input name="re" type="number" min="0" max="600" step="5" [(ngModel)]="f.minRestMinutes" #reRef="ngModel" required><mp-error [control]="reRef" />
            <small>{{ 'Entre dos partidos de una misma pareja.' | tr }}</small></label>
          <label class="field"><span>{{ 'Escalonar pistas (min)' | tr }}</span><input name="st" type="number" min="0" max="120" step="5" [(ngModel)]="f.courtStaggerMinutes" #stRef="ngModel"><mp-error [control]="stRef" />
            <small>{{ 'Las pistas pares empiezan este tiempo más tarde para alternar horas.' | tr }}</small></label>
          <label class="field"><span>{{ 'Dividir en cuadro A y B desde' | tr }}</span><input name="sp" type="number" min="8" [(ngModel)]="f.splitThreshold" #spRef="ngModel"><mp-error [control]="spRef" />
            <small>{{ 'parejas (cuando el cuadro no cabe en una hoja)' | tr }}</small></label>
        </div>
        <label class="field"><span>{{ 'Formato de juego' | tr }}</span><input name="sf" [(ngModel)]="f.scoringFormat"></label>
      </details>
      <div class="row between">
        <button type="button" class="btn danger" (click)="remove()">{{ 'Eliminar torneo' | tr }}</button>
        <span class="row">@if (isDirty('general')) { <span class="chip warn">{{ 'Cambios sin guardar' | tr }}</span> }
          <button class="btn" type="submit">{{ 'Guardar datos' | tr }}</button></span>
      </div>
    </form>
  `,
  styles: [`
    .guide-link { display: flex; justify-content: flex-end; margin: -6px 0 10px; }
    .link-btn { background: none; border: 0; padding: 4px 0; font: 500 .85rem var(--body); color: var(--ink-2); cursor: pointer; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--rule); }
    .link-btn:hover { color: var(--gold-ink); }
    .top { margin-bottom: 16px; }
    .top .panel + .panel { margin-top: 0; }
    .courts { display: flex; flex-direction: column; gap: 8px; }
    .off { opacity: .55; }
    .days { display: grid; gap: 8px; }
    .drow { display: grid; grid-template-columns: minmax(100px, 160px) minmax(88px, 120px) 16px minmax(88px, 120px) minmax(96px, 130px) 88px 32px; gap: 8px; align-items: center; }
    .allow { display: inline-flex; align-items: center; gap: 6px; }
    .finals { margin-top: 14px; display: flex; }
    .finals-help { display: block; margin-top: 4px; }
    .drow.head span, .brow.head span { font-size: .72rem; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-3); }
    .adv { margin-top: 16px; border-top: 1px solid var(--rule-2); padding-top: 12px; }
    .adv > summary { cursor: pointer; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; font-weight: 600; list-style: none; }
    .adv > summary::-webkit-details-marker { display: none; }
    .adv > summary::before { content: '▸'; color: var(--gold-ink); transition: transform .15s; display: inline-block; }
    .adv[open] > summary::before { transform: rotate(90deg); }
    .adv[open] > summary { margin-bottom: 10px; }
    .late-hint { margin: -2px 0 4px; padding: 6px 10px; border-radius: var(--r-md); background: var(--glass); color: var(--ink-2); }
    .late-hint.bad { background: var(--danger-bg); color: var(--danger); }
    .bands { display: grid; gap: 8px; }
    .brow { display: grid; grid-template-columns: minmax(100px, 160px) minmax(88px, 120px) 16px minmax(88px, 120px) minmax(96px, 130px) 32px; gap: 8px; align-items: center; }
    .mins { display: inline-flex; align-items: center; gap: 6px; }
    .mins input { width: 80px; }
    .fees table { border-collapse: collapse; }
    .fees th, .fees td { padding: 4px 8px 4px 0; text-align: left; font-weight: 500; }
    .fees thead th { font-size: .72rem; letter-spacing: .1em; text-transform: uppercase; color: var(--ink-3); }
    .fees tbody th { padding-right: 14px; white-space: nowrap; }
    .fees input { width: 120px; }
    .capacity { margin-top: 16px; padding: 12px 14px; border-radius: var(--r-md); border: 1px solid var(--rule); border-left: 3px solid var(--ok); background: #fff; display: grid; gap: 4px; }
    .capacity.tight { border-left-color: var(--gold); }
    .capacity.bad { border-left-color: var(--danger); background: var(--danger-bg); }
    .cap-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; }
    .capacity.bad .cap-head b, .capacity.bad .cap-msg { color: var(--danger); }
    @media (max-width: 600px) {
      .drow, .brow { grid-template-columns: 1fr 1fr; }
      .drow.head, .brow.head { display: none; }
      .drow > span.muted, .brow > span.muted { display: none; }
    }
  `],
})
export class SettingsTabComponent implements OnChanges, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private router = inject(Router);
  t = input.required<Tournament>();
  club = input<Club | null>(null);
  changed = output<void>();
  /** Apartados con cambios sin guardar (para avisar antes de generar o de salir de Ajustes). */
  unsaved = output<string[]>();
  /** Volver a abrir la guía de configuración paso a paso. */
  openGuide = output<void>();

  f: TournamentRequest = { name: '', startDate: '', endDate: '' };
  days: Day[] = [];
  /** Franjas con otra duración (borrador; se guardan con «Guardar franjas»). */
  bands: DurationBand[] = [];
  /** Tramos con otro número de pistas (borrador; se guardan con «Guardar tramos»). */
  courtBands: CourtBand[] = [];
  /** Semifinales y finales el último día (borrador; se guarda con «Guardar horario»). */
  finalsLastDay = false;
  /** ¿Caben todos los partidos con la configuración guardada? */
  capacity = signal<Capacity | null>(null);
  /** Desplegable «Opciones avanzadas» de los datos del torneo. */
  advOpen = signal(false);
  courtIds = new Set<string>();
  busy = signal(false);
  /** Apartados editados y aún sin guardar: al recargar el torneo no se pisan. */
  private dirty = signal<ReadonlySet<Section>>(new Set());

  isDirty(s: Section) { return this.dirty().has(s); }
  touch(s: Section) { if (!this.isDirty(s)) this.setDirty(s, true); }
  private setDirty(s: Section, on: boolean) {
    const n = new Set(this.dirty());
    on ? n.add(s) : n.delete(s);
    this.dirty.set(n);
    this.unsaved.emit([...n].map(x => SECTION_LABEL[x]));
  }

  ngOnDestroy() { if (this.dirty().size) this.unsaved.emit([]); }

  ngOnChanges() {
    const t = this.t();
    if (!this.isDirty('general')) this.f = {
      name: t.name, description: t.description, rules: t.rules, organizerNotes: t.organizerNotes, startDate: t.startDate,
      endDate: t.endDate, matchDurationMinutes: t.matchDurationMinutes, minRestMinutes: t.minRestMinutes,
      matchFormat: t.matchFormat ?? 'SUPER_TIEBREAK',
      courtStaggerMinutes: t.courtStaggerMinutes, splitThreshold: t.splitThreshold, entryFee: t.entryFee ?? null,
      entryFeeSecond: t.entryFeeSecond ?? null, entryFeeStudent: t.entryFeeStudent ?? null, entryFeeStudentSecond: t.entryFeeStudentSecond ?? null,
      scoringFormat: t.scoringFormat, primaryColor: t.primaryColor, registrationOpen: t.registrationOpen,
      publicVisible: t.publicVisible, liveVisible: t.liveVisible !== false,
    };
    if (!this.isDirty('days')) {
      this.days = t.days.map(d => ({ ...d, startTime: hhmm(d.startTime), endTime: hhmm(d.endTime),
        courtCount: d.courtCount && d.courtCount < t.courtIds.length ? d.courtCount : null, restrictionsAllowed: d.restrictionsAllowed !== false }));
      this.finalsLastDay = !!t.finalsLastDay;
    }
    if (!this.isDirty('courts')) this.courtIds = new Set(t.courtIds);
    if (!this.isDirty('bands')) this.bands = (t.durationBands ?? []).map(b => ({ ...b, fromTime: hhmm(b.fromTime), toTime: hhmm(b.toTime) }));
    if (!this.isDirty('courtBands')) this.courtBands = (t.courtBands ?? []).map(b => ({ ...b, fromTime: hhmm(b.fromTime), toTime: hhmm(b.toTime) }));
    this.api.capacity(t.id).then(c => this.capacity.set(c)).catch(() => this.capacity.set(null));
  }

  savedCourtBands() { return this.t().courtBands?.length ?? 0; }
  /** 1..pistas del torneo (en un tramo puede haber incluso todas). */
  allCourtOptions() { return Array.from({ length: this.courtsTotal() }, (_, i) => i + 1); }
  hours(h: number) { return Number.isInteger(h) ? String(h) : h.toFixed(1).replace('.', ','); }

  /** Aviso bajo un día: termina de madrugada (bien) o el cierre de madrugada no vale (mal). */
  lateHint(d: { playDate: string; startTime: string; endTime: string }): { text: string; bad: boolean } | null {
    const problem = d.startTime && d.endTime ? dayHoursProblem(d) : '';
    if (problem) return { text: tr('El {d} {p}.', { d: this.label(d.playDate), p: problem }), bad: true };
    if (!crossesMidnight(d.startTime, d.endTime)) return null;
    return { text: tr('Termina de madrugada: los partidos hasta las {h} cuentan como del {d}.', { h: hhmm(d.endTime), d: this.label(d.playDate) }), bad: false };
  }

  /** Fin de una franja o tramo y cierre del día, en minutos del día de juego (la madrugada va después de las 23:59). */
  private bandEnd(day: Day, to: string) { return dayRange(day, day.startTime, to)[1]; }
  private dayEnd(day: Day) { return dayRange(day, day.startTime, day.endTime)[1]; }

  addCourtBand() {
    const days = this.t().days;
    const day = days.find(d => !this.courtBands.some(b => b.playDate === d.playDate && this.bandEnd(d, b.toTime) >= this.dayEnd(d))) ?? days[0];
    const last = this.courtBands.filter(b => b.playDate === day.playDate).sort((a, b) => this.bandEnd(day, a.toTime) - this.bandEnd(day, b.toTime)).at(-1);
    this.courtBands = [...this.courtBands, { playDate: day.playDate, fromTime: last?.toTime ?? hhmm(day.startTime),
      toTime: hhmm(day.endTime), courts: Math.max(1, Math.min(day.courtCount ?? this.courtsTotal(), this.courtsTotal())) }];
    this.touch('courtBands');
  }

  removeCourtBand(i: number) {
    this.courtBands = this.courtBands.filter((_, k) => k !== i);
    this.touch('courtBands');
  }

  async saveCourtBands() {
    for (const b of this.courtBands) {
      const day = this.t().days.find(d => d.playDate === b.playDate);
      const where = b.fromTime ? tr('el tramo del {d} desde las {h}', { d: this.label(b.playDate), h: b.fromTime }) : tr('el tramo del {d}', { d: this.label(b.playDate) });
      const r = b.fromTime && b.toTime ? dayRange(day, b.fromTime, b.toTime) : [0, 0];
      const problem = !b.fromTime || !b.toTime ? tr('falta la hora de inicio o de fin')
        : b.toTime === b.fromTime || r[1] <= r[0] ? tr('la hora de fin debe ser posterior a la de inicio (usa 23:59 para medianoche)')
        : day && (r[0] < dayMinute(day, day.startTime) || r[1] > this.dayEnd(day)) ? tr('debe estar dentro del horario de ese día ({a} a {b})', { a: hhmm(day.startTime), b: hhmm(day.endTime) })
        : !(b.courts >= 1 && b.courts <= this.courtsTotal()) ? tr('el número de pistas debe estar entre 1 y {n}', { n: this.courtsTotal() })
        : '';
      if (problem) { this.toast.error(tr('Revisa {w}: {p}.', { w: where, p: problem })); return; }
    }
    try {
      await this.api.setCourtBands(this.t().id, this.courtBands);
      this.setDirty('courtBands', false);
      this.toast.ok(this.courtBands.length ? tr('Tramos guardados') : tr('Tramos quitados: cada día usa su número de pistas'));
      this.changed.emit();
    } catch (e) { this.toast.error(e); }
  }

  /** Qué vale la 2.ª de alumno si se deja vacía (como su 1.ª o, sin precio de alumno, como la 2.ª general). */
  studentSecondHint() {
    const v = this.f.entryFeeStudent ?? this.f.entryFeeSecond ?? this.f.entryFee;
    return v != null ? tr('Igual: {x}', { x: v }) : '—';
  }

  /** Franjas guardadas en el torneo. */
  savedBands() { return this.t().durationBands?.length ?? 0; }

  /** Hay algún error en las opciones avanzadas (para abrir el desplegable al guardar). */
  advInvalid(form: { controls: Record<string, { invalid: boolean }> }) {
    return ['re', 'st', 'sp'].some(k => form.controls[k]?.invalid) || this.advOpen();
  }

  /** Nueva franja: el primer día sin franjas que lleguen al cierre, desde donde acabe la última hasta el cierre. */
  addBand() {
    const days = this.t().days;
    const day = days.find(d => !this.bands.some(b => b.playDate === d.playDate && this.bandEnd(d, b.toTime) >= this.dayEnd(d))) ?? days[0];
    const last = this.bands.filter(b => b.playDate === day.playDate).sort((a, b) => this.bandEnd(day, a.toTime) - this.bandEnd(day, b.toTime)).at(-1);
    const from = last?.toTime ?? hhmm(day.startTime);
    this.bands = [...this.bands, { playDate: day.playDate, fromTime: from, toTime: hhmm(day.endTime),
      minutes: this.f.matchDurationMinutes ?? this.t().matchDurationMinutes }];
    this.touch('bands');
  }

  removeBand(i: number) {
    this.bands = this.bands.filter((_, k) => k !== i);
    this.touch('bands');
  }

  async saveBands() {
    for (const b of this.bands) {
      const where = b.fromTime ? tr('la franja del {d} desde las {h}', { d: this.label(b.playDate), h: b.fromTime }) : tr('la franja del {d}', { d: this.label(b.playDate) });
      const day = this.t().days.find(d => d.playDate === b.playDate);
      const r = b.fromTime && b.toTime ? dayRange(day, b.fromTime, b.toTime) : [0, 0];
      const problem = !b.fromTime || !b.toTime ? tr('falta la hora de inicio o de fin')
        : b.toTime === b.fromTime || r[1] <= r[0] ? tr('la hora de fin debe ser posterior a la de inicio (usa 23:59 para medianoche)')
        : !(b.minutes >= 30 && b.minutes <= 240) ? tr('la duración debe estar entre 30 y 240 minutos')
        : '';
      if (problem) { this.toast.error(tr('Revisa {w}: {p}.', { w: where, p: problem })); return; }
    }
    try {
      await this.api.setDurationBands(this.t().id, this.bands);
      this.setDirty('bands', false);
      this.toast.ok(this.bands.length ? tr('Franjas guardadas') : tr('Franjas quitadas: todo el torneo usa la duración general'));
      this.changed.emit();
    } catch (e) { this.toast.error(e); }
  }

  label(d: string) { return `${dayName(d)} ${shortDate(d)}`; }

  async saveGeneral(notify = false) {
    try {
      await this.api.updateTournament(this.t().id, this.f);
      this.setDirty('general', false);
      this.toast.ok(notify ? tr('Datos guardados') : tr('Guardado'));
      this.changed.emit();
    } catch (e) { this.toast.error(e); }
  }

  toggleCourt(id: string) { this.courtIds.has(id) ? this.courtIds.delete(id) : this.courtIds.add(id); }

  async saveCourts() {
    if (!this.courtIds.size) { this.toast.error(tr('Selecciona al menos una pista')); return; }
    try { await this.api.setCourts(this.t().id, [...this.courtIds]); this.setDirty('courts', false); this.toast.ok(tr('Pistas guardadas')); this.changed.emit(); }
    catch (e) { this.toast.error(e); }
  }

  removeDay(i: number) { this.days.splice(i, 1); }
  /** Pistas del torneo (guardadas): máximo que se puede elegir cada día. */
  courtsTotal() { return this.t().courtIds.length; }
  courtOptions() { return Array.from({ length: Math.max(0, this.courtsTotal() - 1) }, (_, i) => i + 1); }

  /** El último día con «semis y finales el último día» no admite restricciones (no se puede marcar). */
  isLastAndFinals(i: number) {
    if (!this.finalsLastDay) return false;
    const last = [...this.days].sort((a, b) => a.playDate.localeCompare(b.playDate)).at(-1);
    return this.days[i] === last;
  }

  /** Antes de guardar: si se quitarían restricciones de parejas, el club lo confirma viendo a quién afecta. */
  async saveDays() {
    for (const d of this.days) {
      const problem = dayHoursProblem(d);
      if (problem) { this.toast.error(tr('Revisa el {d}: {p}.', { d: this.label(d.playDate), p: problem })); return; }
    }
    try {
      const losses = await this.api.previewDays(this.t().id, this.days, this.finalsLastDay);
      if (losses.length) {
        const n = losses.reduce((a, l) => a + l.pairs.length, 0);
        const detail = losses.map(l => `${this.label(l.date)}: ${l.pairs.join(', ')}`).join('. ');
        const ok = await this.confirm.ask({
          title: n === 1 ? tr('Se quitarán las restricciones de 1 pareja') : tr('Se quitarán las restricciones de {n} parejas', { n }),
          message: tr('Esos días ya no admitirán restricciones. {x}. Avísales si hace falta.', { x: detail }),
          ok: tr('Guardar y quitarlas'), danger: true,
        });
        if (!ok) return;
      }
      await this.api.setDays(this.t().id, this.days, this.finalsLastDay);
      this.setDirty('days', false);
      this.toast.ok(losses.length ? tr('Horario guardado y restricciones quitadas') : tr('Horario guardado'));
      this.changed.emit();
    } catch (e) { this.toast.error(e); }
  }

  async remove() {
    if (!(await this.confirm.ask({ title: tr('¿Eliminar «{n}»?', { n: this.t().name }),
      message: tr('Irá a la papelera del club: podrás recuperarlo durante 30 días; después se borrará del todo con sus categorías, parejas y resultados.'),
      ok: tr('Enviar a la papelera'), danger: true }))) return;
    try {
      await this.api.deleteTournament(this.t().id);
      this.toast.ok(tr('Torneo enviado a la papelera'));
      this.router.navigate(['/panel/club', this.t().clubId]);
    }
    catch (e) { this.toast.error(e); }
  }
}
