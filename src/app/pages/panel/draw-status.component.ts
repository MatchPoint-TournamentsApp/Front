import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { Capacity, DrawSummary, Tournament } from '../../core/models';
import { dayName, shortDate } from '../../core/format';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { LoadingOverlayComponent } from '../../shared/loading-overlay.component';
import { DrawSealDialogComponent } from './draw-seal-dialog.component';
import { TrPipe } from '../../core/tr.pipe';
import { tr } from '../../core/i18n';

/** Texto provisional: más adelante incluirá las instrucciones del pago. */
const REQUESTED = tr('Se ha enviado la solicitud a nuestro equipo para la aceptación del torneo.');

type State = 'empty' | 'request' | 'requested' | 'pending' | 'outdated' | 'ready' | 'locked' | 'sealed';

/**
 * Estado de los cuadros y acción principal del torneo, siempre visible en la cabecera.
 * Hasta que empieza el torneo se pueden volver a generar tantas veces como haga falta.
 * Generar requiere que MatchZone haya activado el torneo: si no, "Generar" envía la solicitud.
 */
@Component({
  selector: 'mp-draw-status',
  imports: [TrPipe, LoadingOverlayComponent, DrawSealDialogComponent],
  template: `
    <!-- Con el torneo en juego no se muestra nada (la cabecera ya dice "En juego"), salvo si hay horarios por reprogramar -->
    @if (state() !== 'locked' || t().drawsOutdated) {
    <section class="status" [class]="'s-' + state()">
      <span class="icon" aria-hidden="true">{{ icon() }}</span>
      <div class="text">
        <b>{{ title() }}</b>
        <span>{{ detail() }}</span>
        @if (capacityProblem(); as msg) { <span class="cap-err">{{ msg }} {{ 'Revisa Ajustes → Días y horario de juego.' | tr }}</span> }
      </div>
      <div class="actions">
        @switch (state()) {
          @case ('request') { <button class="btn ball" (click)="requestGeneration()">{{ 'Generar cuadros' | tr }}</button> }
          @case ('pending') { <button class="btn ball" (click)="regenerate()">{{ 'Generar cuadros' | tr }}</button> }
          @case ('outdated') {
            @if (onlyTiming()) { <button class="btn ghost" (click)="reschedule()">{{ 'Solo reprogramar horarios' | tr }}</button> }
            <button class="btn ball" (click)="regenerate()">{{ 'Regenerar cuadros' | tr }}</button>
            @if (generatedCats().length) { <button class="btn ghost" (click)="seal.set('lock')">🔒 {{ 'Bloquear' | tr }}</button> }
          }
          @case ('ready') {
            <button class="btn ghost" (click)="seal.set('lock')">🔒 {{ 'Bloquear' | tr }}</button>
            <button class="btn ghost" (click)="regenerate()">{{ 'Volver a generar' | tr }}</button>
          }
          @case ('sealed') { <button class="btn ghost" (click)="seal.set('unlock')">🔓 {{ 'Desbloquear' | tr }}</button> }
          @case ('locked') {
            @if (t().drawsOutdated) { <button class="btn ghost" (click)="reschedule()">{{ 'Reprogramar horarios' | tr }}</button> }
          }
        }
      </div>
    </section>
    }
    @if (summary(); as s) {
      <div class="notice summary" [class.warn]="s.unscheduled > 0 || s.warnings > 0">
        <b>{{ '{n} partidos, {k} con día y hora.' | tr: { n: s.matches, k: s.scheduled } }}</b>
        @for (m of s.messages; track $index) { <div>{{ m }}</div> }
        @if (s.warnings > 0) { <button class="btn ghost sm" style="margin-top:8px" (click)="showConflicts.emit()">{{ 'Ver parejas con problemas' | tr }}</button> }
        <button class="icon-btn close" (click)="summary.set(null)" [attr.aria-label]="'Cerrar resumen' | tr">✕</button>
      </div>
    }
    @if (busy(); as b) { <mp-loading-overlay [title]="b" /> }
    @if (seal(); as mode) {
      <mp-draw-seal-dialog [tournamentId]="t().id" [mode]="mode" [offer]="sealOffer()" (close)="sealClosed($event)" />
    }
  `,
  styles: [`
    .status { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding: 16px 20px; margin-bottom: 18px;
      border-radius: var(--r-lg); border: 1px solid var(--rule); background: #fff; border-left: 3px solid var(--rule); }
    .status.s-pending, .status.s-outdated, .status.s-request, .status.s-requested { border-left-color: var(--gold); background: linear-gradient(90deg, var(--court-3), #fff 60%); }
    .status.s-ready { border-left-color: var(--ok); }
    .status.s-locked, .status.s-sealed { border-left-color: var(--night); background: #fbfaf7; }
    .icon { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; flex: none; font-size: .95rem;
      background: var(--rule-2); color: var(--ink-2); }
    .s-pending .icon, .s-outdated .icon, .s-request .icon, .s-requested .icon { background: var(--gold-grad); color: var(--night); }
    .s-ready .icon { background: var(--ok-bg); color: var(--ok); }
    .s-locked .icon, .s-sealed .icon { background: var(--night); color: var(--gold); }
    .text { flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 2px; }
    .text b { font-weight: 600; }
    .text span { font-size: .88rem; color: var(--ink-2); }
    .text .cap-err { color: var(--danger); font-weight: 500; }
    .actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .summary { position: relative; margin: -6px 0 18px; padding-right: 44px; }
    .close { position: absolute; top: 8px; right: 8px; }
    @media (max-width: 560px) { .actions { width: 100%; } .actions .btn { flex: 1; } }
  `],
})
export class DrawStatusComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  t = input.required<Tournament>();
  /** Partidos con comentario (se pierden al volver a generar). */
  notes = input(0);
  /** Partidos con formato propio (también se pierde al volver a generar). */
  formats = input(0);
  /** Apartados de Ajustes con cambios sin guardar: generar con ellos usaría los datos anteriores. */
  unsaved = input<string[]>([]);
  /** Tras generar o reprogramar: recargar el torneo. */
  changed = output<void>();
  /** Abrir la ventana de parejas con problemas. */
  showConflicts = output<void>();
  /** Tras generar: ir a ver los cuadros. */
  generated = output<void>();

  busy = signal<string | null>(null);
  /** Ventana del candado abierta: poner contraseña o escribirla para quitarlo. */
  seal = signal<'lock' | 'unlock' | null>(null);
  /** La ventana se abrió sola tras generar (pregunta si se quiere bloquear). */
  sealOffer = signal(false);
  summary = signal<DrawSummary | null>(null);
  /** Capacidad del horario (si no caben los partidos, no se puede generar). */
  capacity = signal<Capacity | null>(null);
  /** Solo antes de generar o regenerar: con el torneo empezado se reprograma lo que quepa. */
  capacityProblem = computed(() => {
    const c = this.capacity(), st = this.state();
    return c && !c.ok && ['pending', 'outdated', 'ready'].includes(st) ? c.message : '';
  });

  constructor() {
    effect(() => {
      const t = this.t();
      if (t.started) { this.capacity.set(null); return; }
      this.api.capacity(t.id).then(c => this.capacity.set(c)).catch(() => this.capacity.set(null));
    });
  }

  private playable = computed(() => this.t().categories.filter(c => c.confirmedPairs >= 2));
  generatedCats = computed(() => this.t().categories.filter(c => c.drawGenerated));
  private pendingCats = computed(() => this.playable().filter(c => !c.drawGenerated));

  state = computed<State>(() => {
    const t = this.t();
    // con candado solo se ve el candado: ni «Has hecho cambios…» ni botones para regenerar
    if (t.drawSealed) return 'sealed';
    if (t.started) return 'locked';
    if (!this.playable().length) return 'empty';
    if (!t.canGenerate) return t.generationRequestedAt ? 'requested' : 'request';
    if (!this.generatedCats().length) return 'pending';
    if (this.pendingCats().length || t.drawsOutdated) return 'outdated';
    return 'ready';
  });

  /** Solo han cambiado horarios (días, pistas, restricciones): basta con reprogramar sin volver a sortear. */
  onlyTiming = computed(() => this.t().drawsOutdated && !this.pendingCats().length);

  icon = computed(() => ({ empty: '·', request: '▶', requested: '✉', pending: '▶', outdated: '↻', ready: '✓', locked: '●', sealed: '🔒' })[this.state()]);

  title = computed(() => ({
    empty: tr('Todavía no se pueden generar los cuadros'),
    request: tr('Cuadros sin generar'),
    requested: tr('Solicitud enviada'),
    pending: tr('Cuadros sin generar'),
    outdated: tr('Has hecho cambios desde la última generación'),
    ready: tr('Cuadros generados y al día'),
    locked: tr('Hay cambios de horario'),
    sealed: tr('Cuadros bloqueados'),
  })[this.state()]);

  detail = computed(() => {
    const starts = this.startsText();
    switch (this.state()) {
      case 'empty': return tr('Crea las categorías y añade al menos 2 parejas confirmadas en alguna.');
      case 'requested': return REQUESTED;
      case 'request':
      case 'pending': {
        const n = this.playable().reduce((a, c) => a + c.confirmedPairs, 0);
        return tr('{n} parejas en {k} categorías. Se colocan según su disponibilidad.', { n, k: this.playable().length });
      }
      case 'outdated': {
        const cats = this.pendingCats().map(c => c.name);
        const what = cats.length ? tr('Pendientes de generar: {x}.', { x: cats.join(', ') }) : tr('Han cambiado horarios, pistas o disponibilidad.');
        return `${what} ${starts ? tr('Puedes regenerar hasta el {d}.', { d: starts }) : tr('Puedes regenerar hasta que empiece el torneo.')}`;
      }
      case 'ready': return starts ? tr('Puedes editar y volver a generar hasta el {d}.', { d: starts }) : tr('Puedes editar y volver a generar hasta que empiece el torneo.');
      case 'sealed': return tr('Para volver a generarlos o reprogramarlos, desbloquéalos con la contraseña.');
      case 'locked': return this.t().drawsOutdated
        ? tr('Puedes reprogramar el día y la hora de los partidos pendientes.')
        : '';
    }
  });

  private startsText() {
    const s = this.t().startsAt;
    if (!s) return '';
    const [d, time] = s.split('T');
    return tr('{d} a las {h}', { d: `${dayName(d).toLowerCase()} ${shortDate(d)}`, h: time.slice(0, 5) });
  }

  /** Si hay cambios sin guardar en Ajustes, avisa antes de generar o reprogramar con los datos anteriores. */
  private async unsavedOk(action: string) {
    if (!this.unsaved().length) return true;
    return this.confirm.ask({
      title: tr('Tienes cambios sin guardar en Ajustes'),
      message: tr('En {x}. Si continúas, se usarán los datos guardados, no los que acabas de escribir. Pulsa Cancelar y guárdalos con su botón «Guardar».', { x: this.unsaved().join(', ') }),
      ok: action, danger: true,
    });
  }

  async regenerate() {
    if (this.busy()) return; // ya está generando: nunca dos a la vez
    const t = this.t();
    // Si ya se sabe que no caben los partidos, se dice directamente (el servidor tampoco dejaría generar)
    if (this.capacityProblem()) { this.toast.error(this.capacityProblem() + ' ' + tr('Revisa Ajustes → Días y horario de juego.')); return; }
    if (!(await this.unsavedOk(this.generatedCats().length ? tr('Regenerar sin guardar') : tr('Generar sin guardar')))) return;
    const pendingInscriptions = t.categories.filter(c => c.pendingPairs > 0).map(c => c.name);
    const n = this.notes(), f = this.formats();
    if (this.generatedCats().length && !(await this.confirm.ask({ title: tr('¿Volver a generar los cuadros?'),
      message: tr('Se volverán a colocar todas las parejas y a calcular todos los horarios desde cero.')
        + (n ? ' ' + (n === 1 ? tr('Se perderá el comentario de 1 partido.') : tr('Se perderán los comentarios de {n} partidos.', { n })) : '')
        + (f ? ' ' + (f === 1 ? tr('El partido con formato propio vuelve al formato del torneo.') : tr('Los {n} partidos con formato propio vuelven al formato del torneo.', { n: f })) : ''),
      ok: tr('Volver a generar') }))) return;
    if (pendingInscriptions.length && !(await this.confirm.ask({ title: tr('Hay inscripciones sin confirmar'),
      message: tr('En {x}. Las parejas pendientes no entrarán en los cuadros.', { x: pendingInscriptions.join(', ') }), ok: tr('Generar igualmente') }))) return;
    await this.run(this.generatedCats().length ? tr('Regenerando cuadros y horarios…') : tr('Generando cuadros y horarios…'),
      () => this.api.regenerate(t.id), tr('Cuadros generados'), true);
  }

  /** El torneo aún no está activado: generar envía la solicitud a MatchZone. */
  async requestGeneration() {
    try {
      await this.api.requestGeneration(this.t().id);
      this.toast.ok(REQUESTED);
      this.changed.emit();
    } catch (e) { this.toast.error(e); }
  }

  async reschedule() {
    if (!(await this.unsavedOk(tr('Reprogramar sin guardar')))) return;
    await this.run(tr('Recalculando pistas y horarios…'), () => this.api.reschedule(this.t().id), tr('Horarios recalculados'), false);
  }

  private async run(label: string, call: () => Promise<DrawSummary>, ok: string, wasGenerate: boolean) {
    if (this.busy()) return;
    this.busy.set(label);
    this.summary.set(null);
    try {
      this.summary.set(await call());
      this.toast.ok(ok);
      this.changed.emit();
      if (wasGenerate) {
        this.generated.emit();
        // los cuadros ya sirven: se ofrece ponerles el candado para que nadie los regenere sin querer
        this.sealOffer.set(true);
        this.seal.set('lock');
      }
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(null); }
  }

  sealClosed(changed: boolean) {
    this.seal.set(null);
    this.sealOffer.set(false);
    if (changed) this.changed.emit();
  }
}
