import { LoadingComponent } from '../../shared/loading.component';
import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Board, Club, MatchView, Tournament } from '../../core/models';
import { range, STATUS_LABEL } from '../../core/format';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { MatchDialogComponent } from '../../shared/match-dialog.component';
import { ScheduleComponent } from '../../shared/schedule.component';
import { CategoriesTabComponent } from './categories-tab.component';
import { DrawsTabComponent } from './draws-tab.component';
import { PairsTabComponent } from './pairs-tab.component';
import { SettingsTabComponent } from './settings-tab.component';
import { SponsorsTabComponent } from './sponsors-tab.component';
import { DrawStatusComponent } from './draw-status.component';
import { ExportMenuComponent } from './export-menu.component';
import { QrDialogComponent } from './qr-dialog.component';
import { SetupGuideComponent } from './setup-guide.component';
import { CourtsTabComponent } from './courts-tab.component';
import { PaymentsTabComponent } from './payments-tab.component';
import { courtGroups } from './court-warnings';
import { ConflictsDialogComponent, NoSlotMatch } from './conflicts-dialog.component';
import { AdjustDialogComponent } from './adjust-dialog.component';
import { TrPipe } from '../../core/tr.pipe';
import { tr } from '../../core/i18n';

type Tab = 'courts' | 'settings' | 'categories' | 'pairs' | 'payments' | 'draws' | 'schedule' | 'sponsors';

/** Cada cuánto se refresca el panel de pistas (varias personas pueden llevar el torneo a la vez). */
const REFRESH_MS = 30_000;

/** Gestión completa de un torneo por el organizador. */
@Component({
  selector: 'mp-tournament',
  imports: [TrPipe, LoadingComponent, RouterLink, SettingsTabComponent, CategoriesTabComponent, PairsTabComponent, DrawsTabComponent,
    ScheduleComponent, SponsorsTabComponent, MatchDialogComponent, DrawStatusComponent, ExportMenuComponent, CourtsTabComponent, AdjustDialogComponent, ConflictsDialogComponent, PaymentsTabComponent, QrDialogComponent, SetupGuideComponent],
  template: `
    <div class="page">
      @if (t(); as tt) {
        <div class="page-head">
          <div>
            <a class="back" [routerLink]="['/panel/club', tt.clubId]">← {{ club()?.name ?? ('Club' | tr) }}</a>
            <h1>{{ tt.name }}</h1>
            <div class="row">
              <span class="chip">{{ status() }}</span>
              <span class="muted small">{{ dates() }}</span>
              @if (tt.registrationOpen) { <span class="chip ball">{{ 'Inscripción abierta' | tr }}</span> }
            </div>
          </div>
          <div class="row">
            <button class="btn ghost" (click)="copyLink()">{{ 'Copiar enlace público' | tr }}</button>
            <a class="btn ghost" [href]="'/t/' + tt.slug" target="_blank" rel="noopener">{{ 'Ver página pública' | tr }}</a>
            @if (hasDraws()) { <button class="btn ghost" (click)="qr.set(true)">{{ 'Código QR' | tr }}</button> }
            <mp-export-menu [t]="tt" [board]="board()" />
          </div>
        </div>

        <mp-draw-status [t]="tt" [notes]="noteCount()" [formats]="formatCount()" [unsaved]="unsaved()" (showConflicts)="conflictsFor.set({ matchId: null })" (changed)="reload()" (generated)="tab.set('draws')" />
        @if (club() && club()!.verificationStatus !== 'VERIFIED') {
          <div class="notice warn next">
            @if (club()!.verificationStatus === 'REJECTED') { <b>{{ 'No hemos podido verificar tu club.' | tr }}</b> {{ 'Corrige los datos de la entidad en «Datos del club».' | tr }} }
            @else { <b>{{ 'Tu club está pendiente de verificación.' | tr }}</b> }
            {{ 'Hasta entonces la página pública del torneo no se verá, no se podrán inscribir parejas por el enlace y no podrás generar los cuadros.' | tr }}
          </div>
        }
        @if (next(); as n) { <div class="notice next">{{ n }}</div> }
        @if (warningCount()) {
          <div class="notice warn conflicts-bar">
            @if (noSlot().length === warningCount()) {
              <span><b>{{ warningCount() === 1 ? ('1 partido no cabe en el horario.' | tr) : ('{n} partidos no caben en el horario.' | tr: { n: warningCount() }) }}</b>
                {{ 'Amplía el horario, los días o las pistas, o baja la duración del partido, y pulsa «Reprogramar».' | tr }}</span>
              <button class="btn ghost sm" (click)="conflictsFor.set({ matchId: null })">{{ 'Ver cuáles' | tr }}</button>
            } @else {
              <span><b>{{ warningCount() === 1 ? ('1 partido tiene avisos de horario.' | tr) : ('{n} partidos tienen avisos de horario.' | tr: { n: warningCount() }) }}</b> {{ 'Revisa las parejas afectadas y contacta con ellas.' | tr }}</span>
              <button class="btn ghost sm" (click)="conflictsFor.set({ matchId: null })">{{ 'Ver parejas con problemas' | tr }}</button>
            }
          </div>
        }

        <div class="tabs" role="tablist">
          <!-- Orden: ajustes, herramientas del día del torneo y, al final, la preparación. -->
          <button [class.on]="tab() === 'settings'" (click)="go('settings')">{{ 'Ajustes' | tr }}</button>
          @if (hasMatches()) {
            <button [class.on]="tab() === 'courts'" (click)="go('courts')">{{ 'Panel de control' | tr }}@if (liveCount()) { <span class="live tab-live" [title]="'{n} en juego' | tr: { n: liveCount() }">{{ liveCount() }}</span> }</button>
          }
          <button [class.on]="tab() === 'payments'" (click)="go('payments')">{{ 'Pagos' | tr }}</button>
          <button [class.on]="tab() === 'draws'" (click)="go('draws')">{{ 'Cuadros y resultados' | tr }}@if (liveCount()) { <span class="live tab-live" [title]="'{n} en juego' | tr: { n: liveCount() }">{{ liveCount() }}</span> }</button>
          <button [class.on]="tab() === 'schedule'" (click)="go('schedule')">{{ 'Horario' | tr }}</button>
          <button [class.on]="tab() === 'categories'" (click)="go('categories')">{{ 'Categorías' | tr }} <span class="count">{{ tt.categories.length }}</span></button>
          <button [class.on]="tab() === 'pairs'" (click)="go('pairs')">{{ 'Parejas' | tr }} <span class="count">{{ totalPairs() }}</span>@if (pending()) { <span class="chip warn">{{ '{n} pendientes' | tr: { n: pending() } }}</span> }</button>
          <button [class.on]="tab() === 'sponsors'" (click)="go('sponsors')">{{ 'Patrocinadores' | tr }}</button>
        </div>

        @switch (tab()) {
          @case ('courts') { @if (board(); as b) { <mp-courts-tab [board]="b" (changed)="reload()" (matchClick)="selected.set($event)" /> } }
          @case ('settings') { <mp-settings-tab [t]="tt" [club]="club()" (changed)="reload()" (unsaved)="unsaved.set($event)" (openGuide)="guide.set(true)" /> }
          @case ('categories') { <mp-categories-tab [t]="tt" (changed)="reload()" /> }
          @case ('pairs') { <mp-pairs-tab [t]="tt" [open]="pairToOpen()" (opened)="pairToOpen.set(null)" (changed)="reload()" /> }
          @case ('payments') { <mp-payments-tab [t]="tt" /> }
          @case ('draws') { @if (board(); as b) { <mp-draws-tab [t]="tt" [board]="b" (changed)="reload()" (matchClick)="selected.set($event)" /> } }
          @case ('schedule') {
            @if (board(); as b) {
              <p class="muted small">{{ 'Pulsa en un partido para empezarlo en una pista, cambiar su día u hora o meter el resultado.' | tr }}</p>
              @if (hasMatches()) {
                <div class="sched-tools">
                  <button class="btn ghost sm" (click)="adjusting.set(true)">{{ 'Ajustar horario' | tr }}</button>
                  <button class="btn ghost sm" (click)="conflictsFor.set({ matchId: null })">{{ 'Ver parejas con problemas' | tr }}</button>
                </div>
              }
              <mp-schedule [board]="b" [admin]="true" (matchClick)="selected.set($event)" />
            }
          }
          @case ('sponsors') { <mp-sponsors-tab [t]="tt" (changed)="reload()" /> }
        }
        @if (selected() && board(); as b) {
          <mp-match-dialog [m]="selected()!" [board]="b" (closed)="onDialogClosed($event)"
                           (conflicts)="selected.set(null); conflictsFor.set({ matchId: $event })" />
        }
        @if (guide()) { <mp-setup-guide [t]="tt" [club]="club()" (changed)="reload(true)" (closed)="guideClosed($event.done)" /> }
        @if (qr() && hasDraws()) { <mp-qr-dialog [t]="tt" [club]="club()" (closed)="qr.set(false)" /> }
        @if (conflictsFor(); as cf) {
          <mp-conflicts-dialog [t]="tt" [focusMatchId]="cf.matchId" [noSlot]="noSlot()" [courts]="courts()" (closed)="onConflictsClosed($event)"
                               (editPair)="openPair($event)" (adjust)="onConflictsClosed($event); adjusting.set(true)" />
        }
        @if (adjusting()) { <mp-adjust-dialog [t]="tt" (closed)="adjusting.set(false); $event && reload()" /> }
      } @else { <mp-loading [text]="'Cargando torneo…' | tr" /> }
    </div>
  `,
  styles: [`
    .back { font-size: .74rem; letter-spacing: .2em; text-transform: uppercase; text-decoration: none; color: var(--gold-ink); }
    .back:hover { color: var(--ink); }
    .page-head h1 { margin: 10px 0 10px; }
    .count { font-size: .78rem; color: var(--ink-3); margin-left: 4px; }
    .tabs .chip { margin-left: 6px; }
    .tab-live { margin-left: 6px; font-size: .74rem; vertical-align: middle; }
    .sched-tools { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
    .next { margin-bottom: 18px; }
    .conflicts-bar { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-bottom: 18px; }
  `],
})
export class TournamentPage implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  id = input.required<string>();
  tabParam = input<string>('', { alias: 'tab' });

  t = signal<Tournament | null>(null);
  board = signal<Board | null>(null);
  club = signal<Club | null>(null);
  tab = signal<Tab>('settings');
  selected = signal<MatchView | null>(null);
  /** Ventana de parejas con problemas abierta (opcionalmente centrada en un partido). */
  conflictsFor = signal<{ matchId: string | null } | null>(null);
  /** Ventana del código QR (solo con algún cuadro generado: antes la página pública no tiene nada que enseñar). */
  qr = signal(false);
  /** Guía de configuración: se abre sola al entrar mientras el club no la termine. */
  guide = signal(false);
  hasDraws = computed(() => !!this.t()?.categories.some(c => c.drawGenerated));
  /** Ventana «Ajustar horario» abierta. */
  adjusting = signal(false);
  /** Pareja a abrir en la pestaña Parejas. */
  pairToOpen = signal<{ categoryId: string; pairId: string } | null>(null);
  /** Partidos pendientes con avisos de horario. */
  warningCount = computed(() => this.board()?.categories.reduce((a, c) => a + c.matches.filter(m => m.warning && m.status === 'PENDING').length, 0) ?? 0);

  /** Partidos pendientes a los que el generador no ha encontrado hueco (pueden no tener aún parejas). */
  noSlot = computed<NoSlotMatch[]>(() => this.board()?.categories.flatMap(c => c.matches
    .filter(m => m.status === 'PENDING' && m.warning && !m.playDate)
    .map(m => ({ id: m.id, number: m.number, roundName: m.roundName, categoryName: c.category.name, reason: m.warning! }))) ?? []);
  /** Horas con más partidos a la vez que pistas. */
  courts = computed(() => courtGroups(this.board()));
  /** Apartados de Ajustes editados y sin guardar. */
  unsaved = signal<string[]>([]);

  status = computed(() => this.t() ? STATUS_LABEL[this.t()!.status] : '');
  dates = computed(() => this.t() ? range(this.t()!.startDate, this.t()!.endDate) : '');
  totalPairs = computed(() => this.t()?.categories.reduce((a, c) => a + c.confirmedPairs, 0) ?? 0);
  /** Partidos con comentario del club. */
  /** Partidos con formato propio (se pierde al volver a generar). */
  formatCount = computed(() => this.board()?.categories.reduce((a, c) => a + c.matches.filter(m => m.matchFormat).length, 0) ?? 0);
  noteCount = computed(() => this.board()?.categories.reduce((a, c) => a + c.matches.filter(m => m.note).length, 0) ?? 0);
  /** Hay cuadros generados con partidos (se muestra la pestaña Pistas). */
  hasMatches = computed(() => this.board()?.categories.some(c => c.matches.length) ?? false);
  private timer?: ReturnType<typeof setInterval>;
  /** Partidos en juego ahora mismo (punto rojo en la pestaña de cuadros). */
  liveCount = computed(() => this.board()?.categories.reduce((a, c) => a + c.matches.filter(m => m.live).length, 0) ?? 0);
  pending = computed(() => this.t()?.categories.reduce((a, c) => a + c.pendingPairs, 0) ?? 0);

  /** Siguiente paso sugerido al organizador. */
  next = computed(() => {
    const t = this.t();
    if (!t) return '';
    if (!t.categories.length) return tr('Siguiente paso: crea las categorías del torneo (por ejemplo «Cuarta masculina» o «Primera mixta»).');
    if (!this.totalPairs() && !this.pending()) return tr('Siguiente paso: inscribe parejas o abre la inscripción pública en Ajustes y comparte el enlace.');
    if (this.pending()) return tr('Tienes {n} inscripciones pendientes de confirmar en la pestaña Parejas.', { n: this.pending() });
    return '';
  });

  async ngOnInit() {
    const p = this.tabParam() as Tab;
    await this.reload();
    if (this.t() && !this.t()!.setupCompleted) this.guide.set(true);
    if (['courts', 'settings', 'categories', 'pairs', 'payments', 'draws', 'schedule', 'sponsors'].includes(p)) this.tab.set(p);
    else if (this.t()?.status === 'IN_PROGRESS' && this.hasMatches()) this.tab.set('courts');
    // Panel de pistas: refresco periódico mientras está a la vista y sin ventana abierta
    this.timer = setInterval(() => {
      if (this.tab() === 'courts' && !this.selected() && document.visibilityState === 'visible') this.reload(true);
    }, REFRESH_MS);
    if (this.t()) this.api.club(this.t()!.clubId).then(c => this.club.set(c)).catch(() => {});
  }

  ngOnDestroy() { clearInterval(this.timer); }

  /** Al terminar la guía, a por las parejas (lo siguiente que toca). */
  guideClosed(done: boolean) {
    this.guide.set(false);
    if (done && this.t()?.categories.length) this.tab.set('pairs');
  }

  /** @param silent refresco automático: sin avisos de error */
  async reload(silent = false) {
    try {
      const [t, b] = await Promise.all([this.api.tournament(this.id()), this.api.board(this.id())]);
      this.t.set(t);
      this.board.set(b);
    } catch (e) { if (!silent) this.toast.error(e); }
  }

  /** Cambiar de pestaña avisando si en Ajustes hay cambios sin guardar (se perderían). */
  async go(tab: Tab) {
    if (tab === this.tab()) return;
    if (this.tab() === 'settings' && this.unsaved().length && !(await this.confirm.ask({
      title: tr('Tienes cambios sin guardar'),
      message: tr('En {x}. Si sales ahora se perderán. Pulsa Cancelar y guárdalos con su botón «Guardar».', { x: this.unsaved().join(', ') }),
      ok: tr('Salir sin guardar'), danger: true,
    }))) return;
    this.unsaved.set([]);
    this.tab.set(tab);
  }

  onConflictsClosed(changed: boolean) {
    this.conflictsFor.set(null);
    if (changed) this.reload();
  }

  /** Desde «Parejas con problemas»: abrir la ficha de la pareja para cambiar sus restricciones. */
  openPair(p: { categoryId: string; pairId: string }) {
    this.conflictsFor.set(null);
    this.pairToOpen.set(p);
    this.go('pairs');
  }

  onDialogClosed(changed: boolean) {
    this.selected.set(null);
    if (changed) this.reload();
  }

  copyLink() {
    const url = `${location.origin}/t/${this.t()!.slug}`;
    navigator.clipboard?.writeText(url).then(() => this.toast.ok(tr('Enlace copiado: {u}', { u: url })), () => this.toast.show(url));
  }
}
