import { LoadingComponent } from '../../shared/loading.component';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Club, CopyRequestView, TournamentSummary, TrashedTournament } from '../../core/models';
import { ConfirmService } from '../../core/confirm.service';
import { range, shortDate } from '../../core/format';
import { ToastService } from '../../core/toast.service';
import { TournamentCardComponent } from '../tournament-card.component';
import { AssetPipe } from '../../core/asset-url';
import { TrPipe } from '../../core/tr.pipe';
import { tr } from '../../core/i18n';

@Component({
  selector: 'mp-club',
  imports: [TrPipe, AssetPipe, LoadingComponent, RouterLink, TournamentCardComponent],
  template: `
    <div class="page">
      @if (club(); as c) {
        <div class="head">
          <div class="logo">@if (c.logoUrl) { <img [src]="c.logoUrl | asset" alt=""> } @else { <span>{{ c.name.charAt(0) }}</span> }</div>
          <div class="info">
            <h1>{{ c.name }}</h1>
            <div class="muted">{{ c.address }}@if (c.city) { , {{ c.city }} } <span class="chip grey">{{ '{n} pistas' | tr: { n: c.courts.length } }}</span></div>
          </div>
          <div class="row">
            <a class="btn ghost" [routerLink]="['/panel/club', c.id, 'editar']">{{ 'Datos, horario y pistas' | tr }}</a>
            <a class="btn ball" [routerLink]="['/panel/club', c.id, 'torneo', 'nuevo']">{{ 'Nuevo torneo' | tr }}</a>
          </div>
        </div>
        @if (c.verificationStatus === 'PENDING') {
          <div class="notice verify"><b>{{ 'Club pendiente de verificación.' | tr }}</b> {{ 'Estamos comprobando los datos de la entidad (normalmente en 24–48 h). Mientras tanto puedes crear y preparar tus torneos; cuando lo verifiquemos podrás publicarlos, abrir inscripciones y generar los cuadros.' | tr }}</div>
        } @else if (c.verificationStatus === 'REJECTED') {
          <div class="notice warn verify"><b>{{ 'No hemos podido verificar el club.' | tr }}</b> {{ c.rejectionReason }}
            <a [routerLink]="['/panel/club', c.id, 'editar']">{{ 'Corrige los datos de la entidad' | tr }}</a> {{ 'y lo revisaremos de nuevo.' | tr }}</div>
        }
        <div class="section"><span class="eyebrow">{{ 'Torneos del club' | tr }}</span></div>
        @for (r of copies(); track r.id) {
          <div class="copy-row" [class.rejected]="r.status === 'REJECTED'">
            <div>
              <b>{{ r.name }}</b><span class="tiny muted"> · {{ 'copia de «{s}» · desde el {d}' | tr: { s: r.sourceName, d: day(r.startDate) } }}</span>
              @if (r.status === 'PENDING') {
                <div class="small">{{ 'Copia solicitada' | tr }} · <b>{{ 'pendiente de aprobación' | tr }}</b>. {{ 'Te avisaremos por email cuando esté lista.' | tr }}</div>
              } @else {
                <div class="small"><b>{{ 'No aprobada.' | tr }}</b> {{ r.reason }}</div>
              }
            </div>
            @if (r.status === 'PENDING') { <button class="btn ghost sm" (click)="cancelCopy(r)" [disabled]="busy()">{{ 'Anular' | tr }}</button> }
          </div>
        }
        @if (!tournaments().length) {
          <div class="panel empty">
            <h3>{{ 'Todavía no hay torneos' | tr }}</h3>
            <p>{{ 'Crea el primero: fechas, categorías y en unos minutos tendrás el enlace para que se apunten las parejas.' | tr }}</p>
            <a class="btn" [routerLink]="['/panel/club', c.id, 'torneo', 'nuevo']">{{ 'Crear torneo' | tr }}</a>
          </div>
        } @else {
          <div class="cards">
            @for (t of tournaments(); track t.id) { <mp-tournament-card [t]="t" [link]="'/panel/torneo/' + t.id" /> }
          </div>
        }
        @if (trash().length) {
          <details class="trash">
            <summary><span class="eyebrow">{{ 'Papelera' | tr }}</span> <span class="chip grey">{{ trash().length }}</span></summary>
            <p class="small muted">{{ 'Los torneos eliminados se pueden recuperar durante 30 días. Después se borran del todo.' | tr }}</p>
            @for (t of trash(); track t.id) {
              <div class="trash-row">
                <div><b>{{ t.name }}</b><div class="tiny muted">{{ dates(t) }} · {{ 'se borra el {d}' | tr: { d: day(t.purgeAt) } }}</div></div>
                <button class="btn ghost sm" (click)="restore(t)" [disabled]="busy()">{{ 'Recuperar' | tr }}</button>
              </div>
            }
          </details>
        }
      } @else { <mp-loading [text]="'Cargando el club…' | tr" /> }
    </div>
  `,
  styles: [`
    .verify { margin: 0 0 20px; }
    .head { display: flex; gap: 20px; align-items: center; flex-wrap: wrap; margin-bottom: 36px; }
    .info { flex: 1; min-width: 240px; }
    .info h1 { margin: 0 0 6px; }
    .info .chip { margin-left: 8px; }
    .logo { width: 88px; height: 88px; border-radius: 18px; background: #fff; border: 1px solid var(--rule); display: grid; place-items: center; overflow: hidden; padding: 8px; }
    .logo img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .logo span { font: 300 40px var(--body); color: var(--gold-ink); text-transform: uppercase; }
    .section { margin-bottom: 16px; }
    .trash { margin-top: 36px; border-top: 1px solid var(--rule); padding-top: 18px; }
    .trash summary { cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
    .trash-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; background: #fff;
      border: 1px solid var(--rule); border-radius: var(--r-md); margin-top: 8px; flex-wrap: wrap; }
    .copy-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; margin-bottom: 12px;
      background: var(--warn-bg); border: 1px solid var(--rule); border-radius: var(--r-md); flex-wrap: wrap; }
    .copy-row.rejected { background: #fff; }
    .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr)); gap: 16px; }
  `],
})
export class ClubPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  id = input.required<string>();
  /** Copias de torneo pendientes o rechazadas hace poco (las aprobadas ya son torneos). */
  copies = signal<CopyRequestView[]>([]);
  club = signal<Club | null>(null);
  tournaments = signal<TournamentSummary[]>([]);
  trash = signal<TrashedTournament[]>([]);
  busy = signal(false);

  ngOnInit() { this.load(); }

  async load() {
    try {
      const [c, t, d] = await Promise.all([this.api.club(this.id()), this.api.clubTournaments(this.id()), this.api.trash(this.id()).catch(() => [])]);
      this.club.set(c);
      this.tournaments.set(t);
      this.trash.set(d);
      const month = Date.now() - 30 * 86_400_000;
      const copies = await this.api.tournamentCopies(this.id()).catch(() => []);
      this.copies.set(copies.filter(r => r.status === 'PENDING' || (r.status === 'REJECTED' && Date.parse(r.decidedAt ?? '') > month)));
    } catch (e) { this.toast.error(e); }
  }

  async cancelCopy(r: CopyRequestView) {
    if (!(await this.confirm.ask({ title: tr('¿Anular la copia «{n}»?', { n: r.name }), message: tr('Se borrará la solicitud. Podrás pedirla otra vez cuando quieras.'),
      ok: tr('Anular'), danger: true }))) return;
    this.busy.set(true);
    try { await this.api.cancelTournamentCopy(r.id); this.toast.ok(tr('Solicitud anulada')); await this.load(); }
    catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }

  dates(t: TrashedTournament) { return range(t.startDate, t.endDate); }
  day(instant: string) { return shortDate(instant.slice(0, 10)); }

  async restore(t: TrashedTournament) {
    this.busy.set(true);
    try { await this.api.restoreTournament(t.id); this.toast.ok(tr('«{n}» recuperado', { n: t.name })); await this.load(); }
    catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }
}
