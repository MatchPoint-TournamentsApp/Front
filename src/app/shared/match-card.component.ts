import { Component, computed, input } from '@angular/core';
import { BoardPair, MatchView, SlotView } from '../core/models';
import { hhmm, dayName } from '../core/format';
import { TrPipe } from '../core/tr.pipe';
import { NameFit, pairFit } from './name-fit';

/** Tarjeta de partido del cuadro: parejas, huecos de resultado a la derecha, día/hora/pista. */
@Component({
  selector: 'mp-match-card',
  imports: [TrPipe],
  template: `
    @let mm = m();
    @if (mm.status === 'BYE' && mm.round === 1 && (mm.stage === 'MAIN' || mm.stage === 'CONSOLATION')) {
      <div class="bye">{{ 'Exento' | tr }}</div>
    } @else {
      <div class="card" [class.done]="decided()" [class.warn]="!!mm.warning && admin()" [class.clickable]="admin()" [class.is-live]="mm.live">
        <div class="meta">
          <b class="num">{{ 'P{n}' | tr: { n: mm.number } }}</b>
          @if (mm.status === 'BYE') { <span>{{ 'Pasa directo' | tr }}</span> }
          @else if (mm.live) {
            @if (mm.playDate) { <span>{{ day() }} {{ time() }}</span> }
            <span class="live">{{ mm.courtName || ('En juego' | tr) }}</span>
          }
          @else if (mm.playDate) {
            <span>{{ day() }} {{ time() }}</span>
            @if (mm.courtName) { <span class="court" [class.center]="mm.courtFeatured">{{ mm.courtName }}</span> }
          } @else { <span class="none">{{ 'Sin horario' | tr }}</span> }
          @if (mm.note && mm.status !== 'BYE') { <span class="mnote mc-note" [title]="mm.note"><span>{{ mm.note }}</span></span> }
          @if (mm.locked && admin()) { <span class="lock" [title]="'Horario fijado a mano' | tr">●</span> }
          @if (mm.warning && admin()) { <span class="alert" [title]="mm.warning">!</span> }
        </div>
        @let f1 = fit(mm.slot1);
        @let f2 = fit(mm.slot2);
        <div class="line" [class.win]="isWinner(mm.slot1)">
          <span class="name" [class.ph]="!mm.slot1.pairId" [class.fit]="!!f1" [class.stack]="f1?.stack" [style.font-size.px]="f1?.size" [attr.title]="f1 ? label(mm.slot1) : null">
            @if (f1?.stack) { @for (p of players(mm.slot1); track $index) { <span>{{ p }}</span> } } @else { {{ label(mm.slot1) }} }
          </span>
          <span class="sets">@for (s of sets(); track $index) { <i [class.w]="s[0] > s[1]">{{ s[0] }}</i> } @empty { @if (mm.status === 'WALKOVER' && isWinner(mm.slot1)) { <i class="wo">W.O.</i> } @else { <i></i><i></i> } }</span>
        </div>
        <div class="line" [class.win]="isWinner(mm.slot2)">
          <span class="name" [class.ph]="!mm.slot2.pairId" [class.fit]="!!f2" [class.stack]="f2?.stack" [style.font-size.px]="f2?.size" [attr.title]="f2 ? label(mm.slot2) : null">
            @if (f2?.stack) { @for (p of players(mm.slot2); track $index) { <span>{{ p }}</span> } } @else { {{ label(mm.slot2) }} }
          </span>
          <span class="sets">@for (s of sets(); track $index) { <i [class.w]="s[1] > s[0]">{{ s[1] }}</i> } @empty { @if (mm.status === 'WALKOVER' && isWinner(mm.slot2)) { <i class="wo">W.O.</i> } @else { <i></i><i></i> } }</span>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; position: absolute; width: var(--card-w, 214px); }
    .card {
      background: #fff; border: 1px solid #cfc7b7; border-radius: 8px; overflow: hidden;
      font-size: 12.5px; line-height: 1.2; box-shadow: 0 1px 2px rgba(15, 26, 42, .06);
      transition: border-color .15s, box-shadow .15s;
    }
    .card.clickable { cursor: pointer; }
    .card.clickable:hover { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(201, 164, 106, .25); }
    .card.done { border-color: var(--rule); }
    .card.warn { border-color: var(--warn); }
    .mc-note { color: var(--gold); font-weight: 500; flex: 0 1 auto; }
    .card.done .mc-note { color: var(--cream); }
    .card.is-live { border-color: var(--live); box-shadow: 0 0 0 2px rgba(225, 45, 45, .18); }
    .meta .live { font-size: 10.5px; color: #ff6b6b; }
    .meta .live::before { background: #ff4d4d; }
    .meta {
      display: flex; gap: 6px; align-items: center; padding: 3px 7px; height: 20px;
      background: var(--night); color: var(--cream); font-size: 11px; white-space: nowrap; overflow: hidden;
    }
    .card.done .meta { background: #4b5566; }
    .meta .num { font: 600 12px var(--display); letter-spacing: .04em; color: var(--gold); }
    .card.done .meta .num { color: var(--cream); }
    .meta .none { opacity: .65; }
    .court { margin-left: auto; opacity: .9; overflow: hidden; text-overflow: ellipsis; }
    .court.center { background: var(--gold-grad); color: var(--night); opacity: 1; padding: 0 5px; border-radius: 3px; font-weight: 600; }
    .lock { color: var(--gold); font-size: 9px; }
    .alert { background: var(--gold-hi); color: var(--night); width: 14px; height: 14px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; flex: none; }
    .line { display: flex; align-items: stretch; height: 22px; border-top: 1px solid var(--rule-2); }
    .line .name { flex: 1; padding: 0 7px; display: flex; align-items: center; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 500; color: var(--ink); text-transform: uppercase; font-size: 11.5px; letter-spacing: .02em; }
    .line .name.fit { letter-spacing: 0; }
    .line .name.stack { flex-direction: column; align-items: flex-start; justify-content: center; gap: 0; line-height: 1.05; }
    .line .name.stack > span { flex: none; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
    .line.win .name.stack { position: relative; padding-right: 18px; }
    .line.win .name.stack::after { position: absolute; right: 6px; top: calc(50% - 3px); margin: 0; }
    .line .name.ph { color: var(--ink-3); font-weight: 400; text-transform: none; font-style: italic; letter-spacing: 0; }
    .line.win .name { color: var(--ink); font-weight: 700; }
    .line.win .name::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--gold); margin-left: 6px; flex: none; }
    .sets { display: flex; }
    .sets i { width: 20px; display: grid; place-items: center; font: normal 500 13px var(--display); border-left: 1px solid var(--rule-2); color: var(--ink-3); font-style: normal; }
    .sets i.w { color: var(--ink); font-weight: 700; background: var(--court-3); }
    .sets i.wo { width: 40px; font-size: 11px; color: var(--ink); }
    .bye { height: 30px; margin-top: 18px; border: 1px dashed #d6cebf; border-radius: 8px; display: grid; place-items: center; color: var(--ink-3); font-size: 12px; letter-spacing: .06em; }
  `],
})
export class MatchCardComponent {
  m = input.required<MatchView>();
  pairs = input.required<Map<string, BoardPair>>();
  admin = input(false);

  decided = computed(() => this.m().status === 'PLAYED' || this.m().status === 'WALKOVER');
  sets = computed(() => this.m().score ?? []);
  day = computed(() => this.m().playDate ? dayName(this.m().playDate!).slice(0, 3) : '');
  time = computed(() => hhmm(this.m().startTime));

  label(s: SlotView) {
    if (s.pairId) {
      const p = this.pairs().get(s.pairId);
      return p ? `${p.player1} - ${p.player2}` : '—';
    }
    if (s.empty) return '—';
    return s.placeholder ?? '';
  }

  isWinner(s: SlotView) { return !!s.pairId && s.pairId === this.m().winnerPairId; }

  players(s: SlotView): string[] {
    const p = s.pairId ? this.pairs().get(s.pairId) : undefined;
    return p ? [p.player1, p.player2] : [];
  }

  /** Cómo pintar el nombre de una pareja que no cabe en su línea (null = como siempre). */
  fit(s: SlotView): NameFit | null {
    const [p1, p2] = this.players(s);
    if (p1 === undefined) return null;
    const m = this.m();
    const sets = m.score?.length ? m.score.length * 20 : 40;   // huecos de resultado (W.O. también ocupa 40)
    const win = this.isWinner(s);
    // tarjeta 214 − bordes 2 − relleno 14 − resultados − punto del ganador
    return pairFit(p1, p2, win, 214 - 2 - 14 - sets - (win ? 12 : 0));
  }
}
