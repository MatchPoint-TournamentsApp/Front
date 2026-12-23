import { LoadingComponent } from './loading.component';
import { ChangeDetectorRef, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { ToastService } from '../core/toast.service';
import { UnpaidCheckService } from '../core/unpaid-check.service';
import { ConfirmService } from '../core/confirm.service';
import { Board, BoardPair, MatchFormat, MatchView, PairView, Player, Unavailability } from '../core/models';
import { dayName, hhmm, MATCH_FORMAT_LABEL, shortDate } from '../core/format';
import { crossesMidnight, isLate } from '../core/playtime';
import { locale, tr } from '../core/i18n';
import { TrPipe } from '../core/tr.pipe';
import { canGiveConsolation, consolationGiven, looksLikeNoShow } from './second-chance';

/**
 * Ventana del organizador para un partido: pista (se elige al empezar a jugarlo),
 * resultado (avanza el cuadro), día/hora e información de contacto de las dos parejas.
 */
@Component({
  selector: 'mp-match-dialog',
  imports: [TrPipe, LoadingComponent, FormsModule],
  template: `
    <div class="backdrop" (click)="closed.emit(formatChanged)">
      <div class="modal" (click)="$event.stopPropagation()" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div>
            <h3>{{ 'P{n}' | tr: { n: m().number } }} <span class="muted small">{{ m().roundName }}</span></h3>
            <div class="small muted">{{ categoryName() }}@if (m().playDate) { · {{ dayLabel(m().playDate!) }} {{ hhmm(m().startTime) }}@if (lateMatch()) { ({{ 'madrugada' | tr }})} }@if (m().note) { · <span class="mnote"><span>{{ m().note }}</span></span> }</div>
          </div>
          <button class="icon-btn" (click)="closed.emit(formatChanged)" [attr.aria-label]="'Cerrar' | tr">✕</button>
        </div>

        @if (m().warning) {
          <div class="notice warn conflict-note">
            <span>{{ m().warning }}</span>
            <button class="btn ghost sm" (click)="conflicts.emit(m().id)">{{ 'Ver parejas con problemas' | tr }}</button>
          </div>
        }
        @if (m().status === 'PENDING' && p1() && p2()) {
          <div class="court-box" [class.on]="m().live">
            @if (m().live) {
              <div class="row-c">
                <span class="live">{{ 'En juego' | tr }} · {{ m().courtName }}</span>
                @if (m().startTime) { <span class="tiny muted">{{ 'previsto a las {h}' | tr: { h: hhmm(m().startTime) } }}</span> }
                @if (m().startedAt) { <span class="tiny muted">{{ 'desde las {h}' | tr: { h: since() } }}</span> }
              </div>
              <div class="row-c">
                <select [(ngModel)]="court" [attr.aria-label]="'Cambiar de pista' | tr">
                  @for (c of courts(); track c.id) { <option [ngValue]="c.id" [disabled]="c.busy && c.id !== m().courtId">{{ c.name }}{{ c.busy && c.id !== m().courtId ? ' ' + ('(ocupada)' | tr) : '' }}</option> }
                </select>
                <button class="btn ghost sm" (click)="start()" [disabled]="busy() || court === m().courtId">{{ 'Cambiar pista' | tr }}</button>
                <button class="btn danger sm" (click)="stop()" [disabled]="busy()">{{ 'Quitar de pista' | tr }}</button>
              </div>
            } @else {
              <div class="row-c">
                <b class="small">{{ '¿Empieza ahora?' | tr }}</b>
                <select [(ngModel)]="court" [attr.aria-label]="'Pista' | tr">
                  @for (c of courts(); track c.id) { <option [ngValue]="c.id" [disabled]="c.busy">{{ c.name }}{{ c.busy ? ' ' + ('(ocupada)' | tr) : '' }}</option> }
                </select>
                <button class="btn sm" (click)="start()" [disabled]="busy() || !court">{{ 'Empezar partido' | tr }}</button>
              </div>
              @if (!freeCourts()) { <p class="tiny muted" style="margin:6px 0 0">{{ 'Todas las pistas están ocupadas: mete el resultado de un partido en juego para liberar la suya.' | tr }}</p> }
            }
          </div>
        } @else if (m().courtName && m().status !== 'PENDING') {
          <p class="small muted" style="margin:0 0 14px">{{ 'Jugado en {c}.' | tr: { c: m().courtName } }}</p>
        }

        <div class="note-box">
          <label class="field"><span>{{ 'Comentario' | tr }}</span>
            <div class="row-c">
              <input type="text" maxlength="60" list="mp-match-notes" [(ngModel)]="note" [placeholder]="'Ej.: Sede Norte' | tr" aria-describedby="note-help">
              <button class="btn ghost sm" (click)="saveNote()" [disabled]="busy() || note.trim() === (m().note ?? '')">{{ 'Guardar comentario' | tr }}</button>
            </div>
          </label>
          <datalist id="mp-match-notes">@for (n of usedNotes(); track n) { <option [value]="n"></option> }</datalist>
          <p id="note-help" class="tiny muted" style="margin:6px 0 0">{{ 'Lo verán los jugadores junto a la hora del partido. Déjalo vacío para quitarlo.' | tr }}</p>
        </div>
        <div class="seg" style="margin-bottom:18px">
          <button [class.on]="tab() === 'result'" (click)="tab.set('result')">{{ 'Resultado' | tr }}</button>
          <button [class.on]="tab() === 'schedule'" (click)="tab.set('schedule')">{{ 'Día y hora' | tr }}</button>
          <button [class.on]="tab() === 'info'" (click)="openInfo()">{{ 'Información' | tr }}</button>
        </div>

        @if (tab() === 'info') {
          @if (infoLoading()) { <mp-loading [text]="'Cargando datos de las parejas…' | tr" [inline]="true" /> }
          @else {
            <div class="info">
              @for (slot of [m().slot1, m().slot2]; track $index) {
                <section class="pair-info">
                  @if (slot.pairId && info().get(slot.pairId); as pv) {
                    @for (pl of [pv.player1, pv.player2]; track pl.id) {
                      <div class="player">
                        <b>{{ pl.fullName }}</b>
                        @if (pl.phone) {
                          <div class="row-c contact">
                            <span class="num">{{ pl.phone }}</span>
                            <a class="btn sm" [href]="'tel:' + digits(pl.phone)">{{ 'Llamar' | tr }}</a>
                            <a class="btn ghost sm" [href]="whatsapp(pl)" target="_blank" rel="noopener">WhatsApp</a>
                          </div>
                        } @else { <span class="tiny muted">{{ 'Sin teléfono' | tr }}</span> }
                        @if (pl.email) { <a class="small" [href]="'mailto:' + pl.email">{{ pl.email }}</a> }
                      </div>
                    }
                    @if (pv.notes) { <p class="small notes"><b>{{ 'Comentarios:' | tr }}</b> {{ pv.notes }}</p> }
                    @if (pv.unavailabilities.length) {
                      <p class="small muted notes"><b>{{ 'No pueden:' | tr }}</b> {{ unavText(pv.unavailabilities) }}</p>
                    }
                  } @else {
                    <span class="muted small">{{ slot.placeholder || ('Pareja por decidir' | tr) }}</span>
                  }
                </section>
              }
            </div>
            <p class="tiny muted" style="margin:10px 0 0">{{ 'Datos de contacto privados: solo los ve el club. Se editan en la pestaña «Parejas».' | tr }}</p>
          }
        } @else if (tab() === 'result') {
          <div class="format-row">
              <label class="field"><span>{{ 'Formato de este partido' | tr }}</span>
                <select [ngModel]="format() ?? ''" (ngModelChange)="setFormat($event)" [disabled]="busy()" [attr.aria-label]="'Formato de este partido' | tr">
                  <option value="">{{ 'Como el torneo ({f})' | tr: { f: formatLabel(tournamentFormat()) } }}</option>
                  <option value="SUPER_TIEBREAK">{{ '2 sets + super tie-break' | tr }}</option>
                  <option value="THREE_SETS">{{ '3 sets' | tr }}</option>
                </select></label>
            </div>
          @if (!p1() || !p2()) {
            <div class="notice">{{ 'Todavía no se conocen las dos parejas de este partido.' | tr }}</div>
          } @else {
            <div style="margin-bottom:14px"><label class="switch"><input type="checkbox" [(ngModel)]="walkover"> {{ 'Victoria por W.O. (no presentado)' | tr }}</label></div>
            @if (walkover) {
              <div class="stack">
                <label class="check"><input type="radio" name="wo" [value]="p1()!.id" [(ngModel)]="woWinner"> {{ 'Gana {p}' | tr: { p: label(p1()) } }}</label>
                <label class="check"><input type="radio" name="wo" [value]="p2()!.id" [(ngModel)]="woWinner"> {{ 'Gana {p}' | tr: { p: label(p2()) } }}</label>
              </div>
              @if (canSecondChance()) {
                <div class="second-chance">
                  <label class="switch"><input type="checkbox" [(ngModel)]="secondChance"> {{ 'Opción de consolación' | tr }}</label>
                  <p class="tiny muted">{{ '{p} no ha llegado a jugar: si pierde su siguiente partido, irá a consolación. {q} queda fuera del torneo.' | tr: { p: label(winnerPair()), q: label(absentPair()) } }}</p>
                </div>
              }
            } @else {
              <table class="score">
                <thead><tr><th></th><th>{{ 'Set {n}' | tr: { n: 1 } }}</th><th>{{ 'Set {n}' | tr: { n: 2 } }}</th><th>{{ threeSets() ? ('Set {n}' | tr: { n: 3 }) : 'Super TB' }}</th></tr></thead>
                <tbody>
                  <tr>
                    <td class="pn">{{ label(p1()) }}</td>
                    @for (i of [0, 1, 2]; track i) { <td><input type="number" min="0" max="30" inputmode="numeric" [(ngModel)]="sets[i][0]" [attr.aria-label]="'Set {n} pareja {p}' | tr: { n: i + 1, p: 1 }"></td> }
                  </tr>
                  <tr>
                    <td class="pn">{{ label(p2()) }}</td>
                    @for (i of [0, 1, 2]; track i) { <td><input type="number" min="0" max="30" inputmode="numeric" [(ngModel)]="sets[i][1]" [attr.aria-label]="'Set {n} pareja {p}' | tr: { n: i + 1, p: 2 }"></td> }
                  </tr>
                </tbody>
              </table>
              <p class="tiny muted" style="margin-top:8px">{{ (threeSets() ? 'Deja el set 3 vacío si el partido acabó en dos sets.' : 'Deja el super tie-break vacío si el partido acabó en dos sets.') | tr }}</p>
            }
            <div class="modal-foot">
              @if (m().status === 'PLAYED' || m().status === 'WALKOVER') {
                <button class="btn danger" (click)="clear()" [disabled]="busy()">{{ 'Borrar resultado' | tr }}</button>
              }
              <span class="spacer"></span>
              <button class="btn ghost" (click)="closed.emit(formatChanged)">{{ 'Cancelar' | tr }}</button>
              <button class="btn" (click)="saveResult()" [disabled]="busy()">{{ 'Guardar resultado' | tr }}</button>
            </div>
          }
        } @else {
          <div class="grid-2">
            <label class="field"><span>{{ 'Día' | tr }}</span>
              <select [(ngModel)]="date" (ngModelChange)="warnings.set(null)">
                <option [ngValue]="null">{{ 'Sin horario' | tr }}</option>
                @for (d of board().tournament.days; track d.playDate) { <option [ngValue]="d.playDate">{{ dayLabel(d.playDate) }}</option> }
              </select>
            </label>
            <label class="field"><span>{{ 'Hora' | tr }}</span><input type="time" step="300" [(ngModel)]="time" (ngModelChange)="warnings.set(null)"></label>
          </div>
          @if (lateDay(); as ld) {
            <p class="tiny muted" style="margin:8px 0 0">{{ 'Ese día se juega de {a} a {b} de la madrugada: para un partido de madrugada elige este mismo día y la hora (por ejemplo, 00:30).' | tr: { a: hhmm(ld.startTime), b: hhmm(ld.endTime) } }}</p>
          }
          <p class="tiny muted" style="margin:8px 0 0">{{ 'La pista se elige cuando el partido empieza.' | tr }}</p>
          <div style="margin-top:14px"><label class="switch"><input type="checkbox" [(ngModel)]="locked"> {{ 'Fijar este horario (no lo cambia «Reprogramar»)' | tr }}</label></div>
          @if (warnings(); as w) {
            <div class="notice warn" style="margin-top:14px">
              <b>{{ 'Este horario tiene avisos:' | tr }}</b>
              <ul>@for (x of w; track x) { <li>{{ x }}</li> }</ul>
              {{ 'Puede retrasar el torneo. ¿Quieres guardarlo igualmente?' | tr }}
            </div>
            <div class="modal-foot">
              <button class="btn ghost" (click)="warnings.set(null)">{{ 'Cancelar' | tr }}</button>
              <button class="btn" (click)="saveSchedule(true)" [disabled]="busy()">{{ 'Continuar' | tr }}</button>
            </div>
          } @else {
            @if (m().warning) { <div class="notice warn" style="margin-top:14px">{{ m().warning }}</div> }
            <div class="modal-foot">
              <button class="btn ghost" (click)="closed.emit(formatChanged)">{{ 'Cancelar' | tr }}</button>
              <button class="btn" (click)="saveSchedule()" [disabled]="busy()">{{ 'Guardar horario' | tr }}</button>
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: [`
    .format-row { margin-bottom: 12px; }
    .format-row .field { max-width: 320px; }
    .score { width: 100%; border-collapse: collapse; }
    .score th { font-size: .8rem; color: var(--ink-2); font-weight: 600; padding: 4px; }
    .score td { padding: 4px; }
    .score td.pn { font-weight: 600; font-size: .9rem; width: 46%; }
    .score input { text-align: center; font: 700 1.2rem var(--display); padding: 6px; }
    .court-box { border: 1px solid var(--rule); border-radius: var(--r-md); padding: 12px 14px; margin-bottom: 16px; background: var(--glass); }
    .court-box.on { border-color: #f1cdc5; border-left: 3px solid var(--live); background: #fff4f2; }
    .row-c { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .row-c + .row-c { margin-top: 10px; }
    .row-c select { width: auto; min-width: 130px; flex: 1; max-width: 220px; }
    ul { margin: 6px 0; padding-left: 18px; }
    .conflict-note { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-bottom: 14px; }
    .note-box { padding-bottom: 14px; margin-bottom: 16px; border-bottom: 1px solid var(--rule-2); }
    .note-box .row-c input { flex: 1; min-width: 160px; }
    .info { display: grid; gap: 12px; }
    .pair-info { border: 1px solid var(--rule); border-radius: var(--r-md); padding: 12px 14px; display: grid; gap: 12px; }
    .player { display: grid; gap: 4px; }
    .player + .player { border-top: 1px solid var(--rule-2); padding-top: 10px; }
    .contact .num { font-family: var(--display); font-size: 1.05rem; min-width: 120px; }
    .notes { margin: 0; max-width: none; }
    .second-chance { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--rule-2); }
    .second-chance p { margin: 6px 0 0; }
  `],
})
export class MatchDialogComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private unpaid = inject(UnpaidCheckService);
  private cdr = inject(ChangeDetectorRef);

  m = input.required<MatchView>();
  board = input.required<Board>();
  closed = output<boolean>();
  /** Abrir las parejas con problemas de este partido. */
  conflicts = output<string>();

  tab = signal<'result' | 'schedule' | 'info'>('result');
  /** Datos completos de las parejas de la categoría (nombre, teléfono, email), cargados al abrir «Información». */
  info = signal(new Map<string, PairView>());
  infoLoading = signal(false);
  private infoLoaded = false;
  busy = signal(false);
  /** Avisos del horario elegido, pendientes de que el club confirme. */
  warnings = signal<string[] | null>(null);
  hhmm = hhmm;
  sets: (number | null)[][] = [[null, null], [null, null], [null, null]];
  walkover = false;
  woWinner: string | null = null;
  /** W.O.: la pareja que gana conserva su sitio en consolación (ver second-chance.ts). */
  secondChance = false;
  date: string | null = null;
  time = '';
  court: string | null = null;
  locked = true;
  note = '';
  /** Formato propio del partido (null = el del torneo). Se guarda al elegirlo, sin cerrar la ventana. */
  format = signal<MatchFormat | null>(null);
  formatChanged = false;
  tournamentFormat = computed<MatchFormat>(() => this.board().tournament.matchFormat ?? 'SUPER_TIEBREAK');
  threeSets = computed(() => (this.format() ?? this.tournamentFormat()) === 'THREE_SETS');
  formatLabel(f: MatchFormat) { return MATCH_FORMAT_LABEL[f]; }

  private cat = computed(() => this.board().categories.find(c => c.matches.some(x => x.id === this.m().id)));
  categoryName = computed(() => this.cat()?.category.name ?? '');
  private pairs = computed(() => new Map<string, BoardPair>((this.cat()?.pairs ?? []).map(p => [p.id, p])));
  p1 = computed(() => this.m().slot1.pairId ? this.pairs().get(this.m().slot1.pairId!) : undefined);
  p2 = computed(() => this.m().slot2.pairId ? this.pairs().get(this.m().slot2.pairId!) : undefined);

  /** Pistas del torneo, marcando las que ya tienen un partido en juego. */
  courts = computed(() => {
    const busy = new Set(this.board().categories.flatMap(c => c.matches).filter(x => x.live && x.courtId).map(x => x.courtId!));
    return this.board().courts.filter(c => c.active).map(c => ({ id: c.id, name: c.name, busy: busy.has(c.id) }));
  });
  freeCourts = computed(() => this.courts().filter(c => !c.busy).length);
  since = computed(() => {
    const s = this.m().startedAt;
    return s ? new Date(s).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }) : '';
  });

  ngOnInit() {
    const m = this.m();
    (m.score ?? []).forEach((s, i) => { if (i < 3) this.sets[i] = [s[0], s[1]]; });
    this.walkover = m.status === 'WALKOVER';
    this.woWinner = m.winnerPairId ?? null;
    this.secondChance = consolationGiven(this.cat(), m);
    this.date = m.playDate ?? null;
    this.time = hhmm(m.startTime) || '';
    this.court = m.courtId ?? this.courts().find(c => !c.busy)?.id ?? null;
    this.locked = m.locked || !m.playDate;
    this.note = m.note ?? '';
    this.format.set(m.matchFormat ?? null);
    if (!this.p1() || !this.p2()) this.tab.set('schedule');
  }

  /** Pestaña «Información»: carga una vez las parejas de la categoría con sus datos de contacto. */
  async openInfo() {
    this.tab.set('info');
    const catId = this.cat()?.category.id;
    if (this.infoLoaded || !catId) return;
    this.infoLoading.set(true);
    try {
      const list = await this.api.pairs(catId);
      this.info.set(new Map(list.map(p => [p.id, p])));
      this.infoLoaded = true;
    } catch (e) { this.toast.error(e); }
    finally { this.infoLoading.set(false); }
  }

  digits(phone: string) { return phone.replace(/[^\d+]/g, ''); }
  whatsapp(pl: Player) {
    const vars = { n: pl.fullName.split(' ')[0], t: this.board().tournament.name, c: this.categoryName() };
    const text = this.m().playDate
      ? tr('Hola {n}, te escribimos del torneo «{t}» por vuestro partido de {c} ({d} a las {h}).', { ...vars, d: this.dayLabel(this.m().playDate!), h: hhmm(this.m().startTime) })
      : tr('Hola {n}, te escribimos del torneo «{t}» por vuestro partido de {c}.', vars);
    return `https://wa.me/${this.digits(pl.phone!).replace('+', '')}?text=${encodeURIComponent(text)}`;
  }
  /** «Viernes 13 nov: hasta las 10:00 · Sábado 14 nov: todo el día». */
  unavText(list: Unavailability[]) {
    return list.map(u => {
      const d = this.dayLabel(u.playDate);
      if (!u.fromTime && !u.toTime) return tr('{d}: todo el día', { d });
      if (!u.fromTime) return tr('{d}: hasta las {h}', { d, h: hhmm(u.toTime) });
      if (!u.toTime) return tr('{d}: desde las {h}', { d, h: hhmm(u.fromTime) });
      return tr('{d}: de {a} a {b}', { d, a: hhmm(u.fromTime), b: hhmm(u.toTime) });
    }).join(' · ');
  }

  label(p?: BoardPair) { return p ? `${p.player1} - ${p.player2}` : ''; }
  dayLabel(d: string) { return `${dayName(d)} ${shortDate(d)}`; }
  /** El partido es de la madrugada de su día (el día cruza medianoche). */
  lateMatch() { return isLate(this.board().tournament.days.find(d => d.playDate === this.m().playDate), this.m().startTime); }
  /** Día elegido en «Día y hora» si termina de madrugada. */
  lateDay() {
    const d = this.board().tournament.days.find(x => x.playDate === this.date);
    return d && crossesMidnight(d.startTime, d.endTime) ? d : null;
  }

  /** Comentarios ya usados en el torneo (sugerencias al escribir). */
  usedNotes = computed(() => [...new Set(this.board().categories.flatMap(c => c.matches).map(x => x.note).filter((n): n is string => !!n))].sort());

  /** Cambia el formato del partido sin cerrar la ventana (para meter después el resultado). */
  async setFormat(v: string) {
    const f = (v || null) as MatchFormat | null;
    const prev = this.format();
    this.format.set(f);
    this.busy.set(true);
    try {
      await this.api.setMatchFormat(this.m().id, f);
      this.formatChanged = true;
      const p = tr('P{n}', { n: this.m().number });
      this.toast.ok(f ? `${p}: ${this.formatLabel(f)}` : `${p}: ${tr('como el torneo')}`);
    } catch (e) { this.format.set(prev); this.toast.error(e); }
    finally { this.busy.set(false); }
  }

  async saveNote() {
    const note = this.note.trim();
    await this.run(() => this.api.setMatchNote(this.m().id, note), note ? tr('Comentario guardado') : tr('Comentario quitado'));
  }

  async start() {
    if (!this.court) return;
    if (!(await this.unpaid.okToStart(this.board().tournament.id, [this.m().slot1.pairId, this.m().slot2.pairId]))) return;
    const name = this.courts().find(c => c.id === this.court)?.name ?? tr('la pista');
    await this.run(() => this.api.startMatch(this.m().id, this.court!), tr('P{n} en juego en {c}', { n: this.m().number, c: name }));
  }

  async stop() {
    await this.run(() => this.api.stopMatch(this.m().id), tr('Partido quitado de la pista'));
  }

  canSecondChance() { return canGiveConsolation(this.cat(), this.m(), this.woWinner); }
  winnerPair() { return this.woWinner === this.p1()?.id ? this.p1() : this.p2(); }
  absentPair() { return this.woWinner === this.p1()?.id ? this.p2() : this.p1(); }

  async saveResult() {
    let body: { sets?: number[][]; walkover: boolean; winnerPairId?: string; secondChance?: boolean };
    const second = this.walkover && this.secondChance && this.canSecondChance();
    if (this.walkover) {
      if (!this.woWinner) { this.toast.error(tr('Elige qué pareja gana por W.O.')); return; }
      body = { walkover: true, winnerPairId: this.woWinner, secondChance: second };
    } else {
      const sets = this.sets.filter(s => s[0] !== null && s[0] !== undefined && s[1] !== null && s[1] !== undefined && (s[0] as unknown) !== '' && (s[1] as unknown) !== '')
        .map(s => [Number(s[0]), Number(s[1])]);
      if (looksLikeNoShow(sets)) {
        const [winner, absent] = sets[0][0] === 6 ? [this.p1(), this.p2()] : [this.p2(), this.p1()];
        if (canGiveConsolation(this.cat(), this.m(), winner?.id) && !(await this.confirm.ask({
          title: tr('¿Se ha jugado este partido?'),
          message: tr('Si {q} no se ha presentado, ponlo como W.O. Así {p} podrá ir a consolación si pierde su siguiente partido.', { p: this.label(winner), q: this.label(absent) }),
          ok: tr('Sí, se ha jugado'), cancel: tr('Ponerlo como W.O.') }))) {
          this.walkover = true;
          this.woWinner = winner!.id;
          this.secondChance = true;
          this.cdr.markForCheck(); // sin Zone.js: walkover no es una señal
          return;
        }
      }
      body = { walkover: false, sets };
    }
    await this.run(async () => {
      await this.api.saveResult(this.m().id, body);
      if (second) await this.moveConsolation();
    }, tr('Resultado guardado'));
  }

  /** El partido de consolación tiene que empezar cuando la pareja del W.O. acabe el siguiente: propone la hora y el club decide. */
  private async moveConsolation() {
    // el resultado ya está guardado: un fallo aquí se avisa, pero no lo deshace
    try {
      const s = await this.api.secondChance(this.m().id);
      if (!s) return;
      const v = { n: s.number, a: s.afterNumber };
      const last = s.lastRound ? '\n\n' + tr('Es la final de consolación: si esta pareja gana P{a}, su rival de P{n} se quedará sin ese partido.', v) : '';
      if (!s.needed) {
        if (last) await this.confirm.ask({ title: tr('Opción de consolación guardada'), message: last.trim(), ok: tr('Entendido'), cancel: '' });
        return;
      }
      const from = `${this.dayLabel(s.fromDate!)} ${hhmm(s.fromTime)}`;
      if (!s.toDate || !s.toTime) {
        await this.confirm.ask({ title: tr('P{n} necesita otra hora', v), ok: tr('Entendido'), cancel: '',
          message: tr('P{n} ({d}) tiene que jugarse después de P{a} y no hay ningún hueco libre antes de la ronda siguiente. Cámbiale la hora a mano en «Día y hora».', { ...v, d: from }) + last });
        return;
      }
      const to = `${this.dayLabel(s.toDate)} ${hhmm(s.toTime)}`;
      if (!(await this.confirm.ask({ title: tr('¿Cambiar la hora de P{n}?', v), ok: tr('Cambiar la hora'), cancel: tr('Dejarlo como está'),
        message: tr('P{n} es el partido de consolación de esta pareja y tiene que jugarse después de P{a}.', v) + `\n\n${from}  →  ${to}` + last }))) return;
      const locked = this.cat()?.matches.find(x => x.id === s.matchId)?.locked ?? false;
      await this.api.scheduleMatch(s.matchId, { playDate: s.toDate, startTime: s.toTime, locked });
    } catch (e) { this.toast.error(e); }
  }

  async clear() {
    if (!(await this.confirm.ask({ title: tr('¿Borrar el resultado de este partido?'),
      message: tr('Si el ganador ya había avanzado, se quitará de su siguiente partido.'), ok: tr('Borrar resultado'), danger: true }))) return;
    await this.run(() => this.api.clearResult(this.m().id), tr('Resultado borrado'));
  }

  /** Guarda día y hora. Si hay avisos (más partidos que pistas, pareja no disponible…) pide confirmación. */
  async saveSchedule(confirmed = false) {
    const empty = !this.date || !this.time;
    if (empty) {
      await this.run(() => this.api.scheduleMatch(this.m().id, { playDate: null, startTime: null, locked: false }), tr('Horario quitado'));
      return;
    }
    if (!confirmed) {
      this.busy.set(true);
      try {
        const w = await this.api.previewSchedule(this.m().id, { playDate: this.date!, startTime: this.time });
        if (w.length) { this.warnings.set(w); return; }
      } catch (e) { this.toast.error(e); return; }
      finally { this.busy.set(false); }
    }
    await this.run(() => this.api.scheduleMatch(this.m().id, { playDate: this.date, startTime: this.time, locked: this.locked }), tr('Horario guardado'));
  }

  private async run(fn: () => Promise<unknown>, ok: string) {
    this.busy.set(true);
    try { await fn(); this.toast.ok(ok); this.closed.emit(true); }
    catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }
}
