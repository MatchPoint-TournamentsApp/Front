import { Component, ElementRef, OnDestroy, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { Board, Sponsor } from '../../core/models';
import { dayName } from '../../core/format';
import { AssetPipe } from '../../core/asset-url';
import { LogoComponent } from '../../shared/logo.component';
import { TvMatch, TvSlide, buildSlides } from './tv-slides';
import { CategoryBoardComponent } from '../../shared/category-board.component';
import { locale } from '../../core/i18n';
import { TrPipe } from '../../core/tr.pipe';

/** Cada cuánto se vuelven a pedir los datos (partidos en juego, resultados). */
const REFRESH_MS = 30_000;
/** Los controles se esconden tras este tiempo sin mover el ratón. */
const CONTROLS_MS = 3_000;

/**
 * Modo TV: el torneo a pantalla completa en un televisor del club, pasando solo de diapositiva en diapositiva
 * (en juego ahora, cada categoría y los patrocinadores), con los patrocinadores siempre abajo.
 * Se abre desde el panel del club (con su sesión) y se cierra con Esc o con ✕.
 */
@Component({
  selector: 'mp-tv-mode',
  imports: [TrPipe, AssetPipe, LogoComponent, NgTemplateOutlet, CategoryBoardComponent],
  template: `
    <div class="tv" [class.idle]="!controls()" (mousemove)="poke()" (click)="poke()" (keydown)="key($event)" tabindex="0" role="dialog" [attr.aria-label]="'Modo TV' | tr">
      <header>
        <div class="who">
          @if (board().club.logoUrl) { <img class="club-logo" [src]="board().club.logoUrl! | asset" [alt]="board().club.name"> }
          <div><span class="club">{{ board().club.name }}</span><h1>{{ board().tournament.name }}</h1></div>
        </div>
        <span class="clock">{{ clock() }}</span>
      </header>

      <main>
        @switch (slide().kind) {
          @case ('live') {
            <h2><span class="live"></span> {{ 'En juego ahora' | tr }}</h2>
            <div class="grid">
              @for (m of liveSlide(); track m.id) { <ng-container *ngTemplateOutlet="match; context: { $implicit: m, showCat: true }" /> }
            </div>
          }
          @case ('category') {
            @if (cat(); as c) {
              <h2><span class="dot" [style.background]="c.color"></span>{{ c.name }}
                @if (c.live) { <span class="live-n"><span class="live"></span> {{ '{n} en juego' | tr: { n: c.live } }}</span> }</h2>
              <!-- El cuadro entero, ajustado al espacio que queda (más pequeño o más grande según la categoría) -->
              <div class="fitbox" #fitbox>
                @if (catBoard(); as cb) {
                  <div class="fit" #fit [style.transform]="'scale(' + fitScale() + ')'"><mp-category-board [board]="cb" [print]="true" /></div>
                }
              </div>
            }
          }
          @case ('sponsors') {
            <div class="sp-slide">
              <span class="eyebrow">{{ 'Gracias a' | tr }}</span>
              <div class="sp-main">
                @for (s of principal(); track s.id) { <div class="sp big">@if (s.logoUrl) { <img [src]="s.logoUrl | asset" [alt]="s.name"> } @else { <span>{{ s.name }}</span> }</div> }
              </div>
              <div class="sp-rest">
                @for (s of collaborators(); track s.id) { <div class="sp">@if (s.logoUrl) { <img [src]="s.logoUrl | asset" [alt]="s.name"> } @else { <span>{{ s.name }}</span> }</div> }
              </div>
            </div>
          }
          @default { <div class="empty"><h2>{{ board().tournament.name }}</h2><p>{{ 'Los partidos aparecerán aquí en cuanto haya horario.' | tr }}</p></div> }
        }
      </main>

      <footer>
        <div class="strip">
          @for (s of sponsors(); track s.id) {
            <div class="logo" [class.main]="s.tier === 'PRINCIPAL'">@if (s.logoUrl) { <img [src]="s.logoUrl | asset" [alt]="s.name"> } @else { <span>{{ s.name }}</span> }</div>
          }
        </div>
        <div class="brand"><mp-logo [size]="34" [inverse]="true" /></div>
      </footer>
      <!-- Un elemento nuevo en cada diapositiva para que la barra empiece de cero -->
      @if (playing()) { @for (k of [tick()]; track k) { <div class="progress"><div [style.animation-duration.s]="seconds()"></div></div> } }

      <div class="controls" (click)="$event.stopPropagation()">
        <button (click)="prev()" [attr.aria-label]="'Anterior' | tr">⏮</button>
        <button (click)="toggle()" [attr.aria-label]="(playing() ? 'Pausa' : 'Seguir') | tr">{{ playing() ? '⏸' : '▶' }}</button>
        <button (click)="next()" [attr.aria-label]="'Siguiente' | tr">⏭</button>
        <select (change)="setSeconds(+$any($event.target).value)" [attr.aria-label]="'Segundos por diapositiva' | tr">
          @for (s of [10, 15, 20, 30]; track s) { <option [value]="s" [selected]="s === seconds()">{{ s }} s</option> }
        </select>
        <span class="pos">{{ index() + 1 }} / {{ slides().length }}</span>
        <button class="close" (click)="exit()" [attr.aria-label]="'Salir del modo TV' | tr">✕ {{ 'Salir' | tr }}</button>
      </div>
    </div>

    <ng-template #match let-m let-showCat="showCat">
      <article class="m" [class.is-live]="m.live" [style.--c]="m.color">
        <div class="meta">
          @if (showCat) { <b class="cat">{{ m.category }}</b> }
          @if (m.round) { <span>{{ m.round }}</span> }
          @if (m.court) { <span class="court">{{ m.court }}</span> }
          @if (!m.live && !m.score.length && m.date) { <span class="when">{{ when(m) }}</span> }
        </div>
        <div class="row" [class.win]="m.winner === 1"><span class="name">{{ m.pair1 }}</span>
          <span class="sets">@for (s of m.score; track $index) { <i>{{ s[0] }}</i> }</span></div>
        <div class="row" [class.win]="m.winner === 2"><span class="name">{{ m.pair2 }}</span>
          <span class="sets">@for (s of m.score; track $index) { <i>{{ s[1] }}</i> }</span></div>
      </article>
    </ng-template>
  `,
  styles: [`
    /* Todo en vw/vh: se ve igual de grande en cualquier televisor */
    .tv { position: fixed; inset: 0; z-index: 1000; background: radial-gradient(ellipse at top, #13202f, var(--night) 70%); color: var(--cream);
      display: grid; grid-template-rows: auto 1fr auto; font-family: var(--body); outline: none; overflow: hidden; }
    .tv.idle { cursor: none; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 2.2vh 3vw 1vh; }
    .who { display: flex; align-items: center; gap: 1.4vw; }
    .club-logo { height: 7vh; max-width: 12vw; object-fit: contain; background: #fff; border-radius: 10px; padding: .4vh .4vw; }
    .club { font-size: 1.4vh; letter-spacing: .3em; text-transform: uppercase; color: var(--gold); }
    h1 { margin: .4vh 0 0; font-size: 4vh; font-weight: 400; color: var(--cream); }
    .clock { font-size: 5vh; font-weight: 300; letter-spacing: .05em; font-variant-numeric: tabular-nums; }
    main { padding: 1vh 3vw; min-height: 0; overflow: hidden; }
    h2 { font-size: 4.6vh; font-weight: 500; margin: 0 0 2.4vh; display: flex; align-items: center; gap: 1vw; color: #fff; }
    h3 { font-size: 2.2vh; letter-spacing: .14em; text-transform: uppercase; color: var(--gold); font-weight: 500; margin: 0 0 1.4vh; display: flex; align-items: center; gap: .6vw; }
    .dot { width: 2.6vh; height: 2.6vh; border-radius: 50%; display: inline-block; }
    .live { width: 1.8vh; height: 1.8vh; border-radius: 50%; background: #e5484d; display: inline-block; animation: pulse 1.6s infinite; }
    @keyframes pulse { 50% { opacity: .35; } }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2vh 2vw; }
    main { display: flex; flex-direction: column; }
    .live-n { margin-left: auto; font-size: 2.4vh; color: var(--cream-2); font-weight: 400; display: flex; align-items: center; gap: .6vw; }
    .fitbox { flex: 1; min-height: 0; background: #fff; border-radius: 16px; padding: 1.6vh 1.2vw; overflow: hidden; display: flex; justify-content: center; }
    .fit { width: max-content; height: max-content; transform-origin: top center; }
    .m { background: rgba(255, 255, 255, .06); border: 1px solid rgba(255, 255, 255, .1); border-left: .5vw solid var(--c, var(--gold));
      border-radius: 12px; padding: 1.3vh 1.2vw; }
    .m.is-live { background: rgba(229, 72, 77, .1); border-color: rgba(229, 72, 77, .45); border-left-color: #e5484d; }
    .meta { display: flex; gap: 1vw; flex-wrap: wrap; font-size: 1.7vh; color: var(--cream-2); margin-bottom: .6vh; }
    .meta .cat { color: #fff; font-weight: 600; }
    .meta .court { color: var(--gold); font-weight: 600; }
    .meta .when { margin-left: auto; color: #fff; font-weight: 600; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 1vw; font-size: 2.4vh; padding: .3vh 0; }
    .row .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--cream); }
    .row.win .name { color: #fff; font-weight: 600; }
    .sets { display: flex; gap: .8vw; font-variant-numeric: tabular-nums; }
    .sets i { font-style: normal; min-width: 1.4vw; text-align: center; }
    .row.win .sets i { color: var(--gold); font-weight: 600; }
    .sp-slide { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5vh; }
    .eyebrow { font-size: 2.2vh; letter-spacing: .4em; text-transform: uppercase; color: var(--gold); }
    .sp-main, .sp-rest { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 3vh 4vw; }
    .sp { background: #fff; border-radius: 16px; padding: 2vh 2vw; display: grid; place-items: center; }
    .sp img { height: 9vh; max-width: 18vw; object-fit: contain; }
    .sp.big img { height: 17vh; max-width: 30vw; }
    .sp span { color: var(--night); font-size: 3vh; letter-spacing: .1em; text-transform: uppercase; }
    .empty { height: 100%; display: grid; place-content: center; text-align: center; }
    .empty p { font-size: 2.6vh; color: var(--cream-2); }
    footer { display: flex; align-items: center; gap: 2vw; padding: 1.4vh 3vw; background: #fff; }
    .strip { flex: 1; display: flex; align-items: center; gap: 3vw; overflow: hidden; }
    .logo img { height: 6vh; max-width: 12vw; object-fit: contain; display: block; }
    .logo.main img { height: 8vh; max-width: 16vw; }
    .logo span { color: var(--night); font-size: 2vh; letter-spacing: .12em; text-transform: uppercase; }
    .brand { flex: none; background: var(--night); border-radius: 12px; padding: 1vh 1.2vw; }
    .progress { position: absolute; left: 0; right: 0; bottom: 0; height: .5vh; }
    .progress div { height: 100%; background: var(--gold); transform-origin: left; animation-name: grow; animation-timing-function: linear; animation-fill-mode: forwards; }
    @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    .controls { position: absolute; top: 2vh; left: 50%; transform: translateX(-50%); display: flex; white-space: nowrap; gap: 8px; align-items: center;
      background: rgba(10, 17, 26, .85); border: 1px solid var(--night-3); border-radius: 999px; padding: 8px 14px; transition: opacity .3s; }
    .tv.idle .controls { opacity: 0; pointer-events: none; }
    .controls button, .controls select { background: none; border: 1px solid var(--night-3); color: var(--cream); border-radius: 999px;
      padding: 6px 12px; font: 500 .95rem var(--body); cursor: pointer; }
    .controls select option { color: var(--ink); }
    .controls .pos { color: var(--cream-2); font-size: .85rem; padding: 0 6px; }
    .controls .close { border-color: var(--gold); color: var(--gold); }
  `],
})
export class TvModeComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Torneo (para volver a pedir los datos) y los datos que ya tenía la página. */
  tournamentId = input.required<string>();
  initial = input.required<Board>();
  closed = output<void>();

  private fresh = signal<Board | null>(null);
  board = computed(() => this.fresh() ?? this.initial());
  slides = computed<TvSlide[]>(() => buildSlides(this.board()));
  index = signal(0);
  slide = computed(() => this.slides()[Math.min(this.index(), this.slides().length - 1)]);
  /** Para reiniciar la barra de progreso en cada diapositiva. */
  tick = signal(0);
  playing = signal(true);
  seconds = signal(readSeconds());
  controls = signal(true);
  clock = signal(time());

  sponsors = computed<Sponsor[]>(() => this.board().tournament.sponsors ?? []);
  principal = computed(() => this.sponsors().filter(s => s.tier === 'PRINCIPAL'));
  collaborators = computed(() => this.sponsors().filter(s => s.tier !== 'PRINCIPAL'));
  liveSlide = computed(() => { const s = this.slide(); return s.kind === 'live' ? s.matches : []; });
  cat = computed(() => { const s = this.slide(); return s.kind === 'category' ? s : null; });
  catBoard = computed(() => { const c = this.cat(); return c ? this.board().categories.find(x => x.category.id === c.id) ?? null : null; });
  fitScale = signal(1);
  private fitbox = viewChild<ElementRef<HTMLElement>>('fitbox');
  private fitEl = viewChild<ElementRef<HTMLElement>>('fit');
  private onResize = () => this.fitBoard();

  private advance?: ReturnType<typeof setTimeout>;
  private timers: ReturnType<typeof setInterval>[] = [];
  private hideControls?: ReturnType<typeof setTimeout>;
  private wakeLock: { release(): Promise<void> } | null = null;
  private onFullscreen = () => { if (!document.fullscreenElement) this.exit(); };
  private onVisible = () => { if (document.visibilityState === 'visible') this.keepAwake(); };

  ngOnInit() {
    const el = this.host.nativeElement.querySelector<HTMLElement>('.tv');
    el?.focus();
    // Pantalla completa: la llamada viene del clic en «Modo TV», así que el navegador la permite
    el?.requestFullscreen?.().then(() => document.addEventListener('fullscreenchange', this.onFullscreen)).catch(() => {});
    this.keepAwake();
    document.addEventListener('visibilitychange', this.onVisible);
    window.addEventListener('resize', this.onResize);
    this.timers.push(setInterval(() => this.clock.set(time()), 10_000));
    this.timers.push(setInterval(() => this.refresh(), REFRESH_MS));
    this.schedule();
    this.poke();
  }

  ngOnDestroy() {
    clearTimeout(this.advance);
    clearTimeout(this.hideControls);
    this.timers.forEach(clearInterval);
    document.removeEventListener('fullscreenchange', this.onFullscreen);
    document.removeEventListener('visibilitychange', this.onVisible);
    window.removeEventListener('resize', this.onResize);
    this.wakeLock?.release().catch(() => {});
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  /** Que el televisor no apague la pantalla (si el navegador lo permite). */
  private async keepAwake() {
    try {
      const wl = (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock;
      if (wl) this.wakeLock = await wl.request('screen');
    } catch { /* sin permiso: la pantalla puede apagarse según la tele */ }
  }

  private async refresh() {
    try { this.fresh.set(await this.api.board(this.tournamentId())); this.fitBoard(); } catch { /* se reintenta en el siguiente */ }
  }

  /** Escala el cuadro para que quepa entero (ancho y alto) en el espacio de la diapositiva. */
  private fitBoard() {
    // Tras pintar la diapositiva nueva (dos fotogramas: Angular y luego el cuadro con sus medidas)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const box = this.fitbox()?.nativeElement, el = this.fitEl()?.nativeElement;
      if (!box || !el) return;
      const cs = getComputedStyle(box);
      const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const s = Math.min(w / el.offsetWidth, h / el.offsetHeight, 1.8);
      this.fitScale.set(s > 0 && isFinite(s) ? +s.toFixed(3) : 1);
    }));
  }

  private schedule() {
    clearTimeout(this.advance);
    this.tick.update(t => t + 1);
    this.fitBoard();
    if (this.playing()) this.advance = setTimeout(() => this.next(), this.seconds() * 1000);
  }

  next() { this.index.set((this.index() + 1) % this.slides().length); this.schedule(); }
  prev() { this.index.set((this.index() - 1 + this.slides().length) % this.slides().length); this.schedule(); }
  toggle() { this.playing.update(p => !p); this.schedule(); }
  setSeconds(s: number) {
    this.seconds.set(s);
    try { localStorage.setItem('mp-tv-seconds', String(s)); } catch { /* sin almacenamiento */ }
    this.schedule();
  }
  exit() { this.closed.emit(); }

  /** Enseñar los controles (y el ratón) un momento. */
  poke() {
    this.controls.set(true);
    clearTimeout(this.hideControls);
    this.hideControls = setTimeout(() => this.controls.set(false), CONTROLS_MS);
  }

  /** Mando o teclado: flechas para pasar, espacio para pausar, Esc para salir. */
  key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') this.next();
    else if (e.key === 'ArrowLeft') this.prev();
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.toggle(); }
    else if (e.key === 'Escape') this.exit();
    this.poke();
  }

  when(m: TvMatch) { return `${dayName(m.date!).slice(0, 3)} ${m.time ?? ''}`.trim(); }
}

function time() { return new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(new Date()); }

/** Segundos por diapositiva elegidos la última vez en esta tele (15 por defecto). */
function readSeconds() {
  try { const s = +(localStorage.getItem('mp-tv-seconds') ?? ''); return [10, 15, 20, 30].includes(s) ? s : 15; } catch { return 15; }
}
