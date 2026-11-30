import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { StatsSite, StatsSponsorRow, StatsTournamentDetail, StatsTournamentRow } from '../../core/models';
import { isoDate, range, STATUS_LABEL } from '../../core/format';
import { ToastService } from '../../core/toast.service';
import { LoadingComponent } from '../../shared/loading.component';
import { saveFile } from '../../shared/files';
import { StatsBarsComponent, Bar } from './stats-bars.component';
import { SponsorReportComponent } from './sponsor-report.component';
import {
  DEVICE_LABEL, TAB_LABEL, dayLabel, daysCsv, fillDays, groupBy, hours24, num, pageLabel, pct, peakDay,
  sourceLabel, sponsorsCsv, viewsBetween,
} from './stats-format';

type View = 'site' | 'tournaments' | 'sponsors';
type Period = '7' | '30' | '90' | '365' | 'all' | 'custom';
/** Primer día con datos posibles (las estadísticas empezaron en diciembre de 2026). */
const START = '2026-11-01';

/**
 * Estadísticas anónimas: visitas a toda la web, a cada torneo y logos de patrocinadores vistos o pulsados.
 * Para dar cifras a los patrocinadores (informe en PDF por torneo y marca).
 */
@Component({
  selector: 'mp-admin-stats',
  imports: [LoadingComponent, StatsBarsComponent, SponsorReportComponent],
  template: `
    <div class="bar-top">
      <div class="seg" role="tablist">
        <button [class.on]="view() === 'site'" (click)="go('site')">General</button>
        <button [class.on]="view() === 'tournaments'" (click)="go('tournaments')">Torneos</button>
        <button [class.on]="view() === 'sponsors'" (click)="go('sponsors')">Patrocinadores</button>
      </div>
      <div class="period">
        <select [value]="period()" (change)="period.set($any($event.target).value)" aria-label="Periodo">
          <option value="7">Últimos 7 días</option>
          <option value="30">Últimos 30 días</option>
          <option value="90">Últimos 90 días</option>
          <option value="365">Último año</option>
          <option value="all">Desde el principio</option>
          <option value="custom">Fechas…</option>
        </select>
        @if (period() === 'custom') {
          <input type="date" [value]="customFrom()" (change)="customFrom.set($any($event.target).value)" aria-label="Desde">
          <input type="date" [value]="customTo()" (change)="customTo.set($any($event.target).value)" aria-label="Hasta">
        }
      </div>
    </div>
    <p class="small muted note">Visitas anónimas de la web pública (sin cookies). No cuentan el panel del club, la administración, los
      buscadores ni las personas con sesión iniciada. «Personas» se cuentan una vez al día.</p>

    @if (loading()) { <mp-loading text="Cargando estadísticas…" /> }
    @else if (detail(); as d) {
      <!-- Ficha de un torneo -->
      <button class="btn ghost sm back" (click)="detail.set(null)">← Volver</button>
      <div class="row between head">
        <div>
          <h2>{{ d.tournament.name }}</h2>
          <p class="muted">{{ d.tournament.clubName }} · {{ dates(d.tournament) }} · {{ statusLabel[d.tournament.status] }}</p>
        </div>
        <div class="actions">
          <button class="btn ghost sm" (click)="csvDays(d)">Visitas por día (Excel)</button>
          <button class="btn ghost sm" (click)="csvSponsors(d.sponsors, d.tournament.slug)">Patrocinadores (Excel)</button>
          <button class="btn sm" (click)="report.set(true)">Informe para patrocinadores</button>
        </div>
      </div>
      <div class="tiles">
        <div class="tile"><span>Visitas</span><b>{{ n(d.tournament.views) }}</b></div>
        <div class="tile"><span>Personas (por día)</span><b>{{ n(d.tournament.visitors) }}</b></div>
        <div class="tile"><span>Durante el torneo</span><b>{{ n(during(d)) }}</b></div>
        <div class="tile"><span>Logos vistos</span><b>{{ n(d.tournament.sponsorImpressions) }}</b></div>
        <div class="tile"><span>Clics a patrocinadores</span><b>{{ n(d.tournament.sponsorClicks) }}</b></div>
      </div>
      <section class="panel">
        <h3>Visitas por día</h3>
        @if (detailBars().length) {
          <mp-stats-bars [bars]="detailBars()" label="Visitas por día" />
          <p class="small muted">En dorado, los días del torneo.@if (peak(d); as p) { Día con más visitas: {{ dl(p.day) }} ({{ n(p.views) }}). }</p>
        } @else { <p class="muted">Todavía no hay visitas.</p> }
      </section>
      <div class="grid2">
        <section class="panel"><h3>Por hora</h3><mp-stats-bars [bars]="hourBars(d.hours)" [height]="140" label="Visitas por hora" /></section>
        <section class="panel">
          <h3>Pestañas vistas</h3>
          <ul class="list">@for (x of tabs(d); track x.label) { <li><span>{{ x.label }}</span><b>{{ n(x.views) }}</b></li> } @empty { <li class="muted">Sin datos</li> }</ul>
        </section>
        <section class="panel">
          <h3>De dónde llegan</h3>
          <ul class="list">@for (x of sources(d.sources); track x.label) { <li><span>{{ x.label }}</span><b>{{ n(x.views) }}</b></li> } @empty { <li class="muted">Sin datos</li> }</ul>
        </section>
        <section class="panel">
          <h3>Dispositivo</h3>
          <ul class="list">@for (x of devices(d.devices); track x.label) { <li><span>{{ x.label }}</span><b>{{ n(x.views) }} · {{ p(x.views, d.tournament.views) }}</b></li> } @empty { <li class="muted">Sin datos</li> }</ul>
        </section>
      </div>
      <section class="panel table-wrap">
        <h3>Patrocinadores</h3>
        <table class="table">
          <thead><tr><th>Marca</th><th>Tipo</th><th class="r">Impresiones</th><th class="r">Personas</th><th class="r">Clics</th><th class="r">% clics</th></tr></thead>
          <tbody>
            @for (s of d.sponsors; track s.sponsorId ?? s.name) {
              <tr><td><b>{{ s.name }}</b></td><td>{{ tier(s) }}</td><td class="r">{{ n(s.impressions) }}</td><td class="r">{{ n(s.viewers) }}</td>
                <td class="r">{{ n(s.clicks) }}</td><td class="r">{{ p(s.clicks, s.impressions) }}</td></tr>
            } @empty { <tr><td colspan="6" class="muted">Ningún logo visto todavía (o el torneo no tiene patrocinadores).</td></tr> }
          </tbody>
        </table>
      </section>
      @if (report()) { <mp-sponsor-report [d]="d" (closed)="report.set(false)" /> }
    }
    @else {
      @switch (view()) {
        @case ('site') {
          @if (site(); as s) {
            <div class="tiles">
              <div class="tile"><span>Visitas</span><b>{{ n(s.views) }}</b></div>
              <div class="tile"><span>Personas (por día)</span><b>{{ n(s.visitors) }}</b></div>
              <div class="tile"><span>Media diaria</span><b>{{ n(avg(s)) }}</b></div>
              <div class="tile"><span>Páginas por persona</span><b>{{ perPerson(s) }}</b></div>
            </div>
            <section class="panel">
              <h3>Visitas por día</h3>
              <mp-stats-bars [bars]="siteBars()" label="Visitas por día" />
              @if (peak(s); as p) { <p class="small muted">Día con más visitas: {{ dl(p.day) }} ({{ n(p.views) }}).</p> }
            </section>
            <div class="grid2">
              <section class="panel"><h3>Por hora</h3><mp-stats-bars [bars]="hourBars(s.hours)" [height]="140" label="Visitas por hora" /></section>
              <section class="panel">
                <h3>Dispositivo</h3>
                <ul class="list">@for (x of devices(s.devices); track x.label) { <li><span>{{ x.label }}</span><b>{{ n(x.views) }} · {{ p(x.views, s.views) }}</b></li> } @empty { <li class="muted">Sin datos</li> }</ul>
              </section>
              <section class="panel">
                <h3>Páginas más vistas</h3>
                <ul class="list">@for (x of s.pages; track x.path) { <li><span>{{ page(x) }}</span><b>{{ n(x.views) }}</b></li> } @empty { <li class="muted">Sin datos</li> }</ul>
              </section>
              <section class="panel">
                <h3>De dónde llegan</h3>
                <ul class="list">@for (x of sources(s.sources); track x.label) { <li><span>{{ x.label }}</span><b>{{ n(x.views) }}</b></li> } @empty { <li class="muted">Sin datos</li> }</ul>
              </section>
            </div>
          }
        }
        @case ('tournaments') {
          <section class="panel table-wrap">
            <table class="table">
              <thead><tr>
                <th><button class="sort" (click)="sortBy('name')">Torneo</button></th><th>Fechas</th>
                <th class="r"><button class="sort" (click)="sortBy('views')">Visitas</button></th>
                <th class="r"><button class="sort" (click)="sortBy('visitors')">Personas</button></th>
                <th class="r"><button class="sort" (click)="sortBy('sponsorImpressions')">Logos vistos</button></th>
                <th class="r"><button class="sort" (click)="sortBy('sponsorClicks')">Clics</button></th>
              </tr></thead>
              <tbody>
                @for (t of sortedTournaments(); track t.id) {
                  <tr class="link" (click)="open(t.id)">
                    <td><b>{{ t.name }}</b><div class="small muted">{{ t.clubName }}</div></td>
                    <td class="nowrap small">{{ dates(t) }}</td>
                    <td class="r">{{ n(t.views) }}</td><td class="r">{{ n(t.visitors) }}</td>
                    <td class="r">{{ n(t.sponsorImpressions) }}</td><td class="r">{{ n(t.sponsorClicks) }}</td>
                  </tr>
                } @empty { <tr><td colspan="6" class="muted">Ningún torneo con visitas en este periodo.</td></tr> }
              </tbody>
            </table>
          </section>
        }
        @case ('sponsors') {
          <div class="row between sp-head">
            <input type="search" placeholder="Buscar marca o torneo" [value]="q()" (input)="q.set($any($event.target).value)" aria-label="Buscar">
            <button class="btn ghost sm" (click)="csvSponsors(filteredSponsors(), 'todos')" [disabled]="!filteredSponsors().length">Descargar Excel</button>
          </div>
          <section class="panel table-wrap">
            <table class="table">
              <thead><tr><th>Marca</th><th>Torneo</th><th class="r">Impresiones</th><th class="r">Personas</th><th class="r">Clics</th><th class="r">% clics</th></tr></thead>
              <tbody>
                @for (s of filteredSponsors(); track s.tournamentId + (s.sponsorId ?? s.name)) {
                  <tr class="link" (click)="open(s.tournamentId)">
                    <td><b>{{ s.name }}</b><div class="small muted">{{ tier(s) }}</div></td><td>{{ s.tournamentName }}</td>
                    <td class="r">{{ n(s.impressions) }}</td><td class="r">{{ n(s.viewers) }}</td>
                    <td class="r">{{ n(s.clicks) }}</td><td class="r">{{ p(s.clicks, s.impressions) }}</td>
                  </tr>
                } @empty { <tr><td colspan="6" class="muted">Ningún logo visto en este periodo.</td></tr> }
              </tbody>
            </table>
          </section>
          <p class="small muted">Pulsa una fila para ver el torneo y sacar el informe en PDF para esa marca.</p>
        }
      }
    }
  `,
  styles: [`
    .bar-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .period { display: flex; gap: 8px; flex-wrap: wrap; }
    .note { margin: 10px 0 18px; }
    .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 18px; }
    .tile { background: #fff; border: 1px solid var(--rule); border-radius: var(--r-lg); padding: 14px 18px; display: flex; flex-direction: column; gap: 2px; }
    .tile span { font-size: .85rem; color: var(--ink-2); }
    .tile b { font-size: 1.7rem; font-weight: 500; line-height: 1.15; }
    .panel { margin-bottom: 18px; }
    .panel h3 { margin: 0; }
    .grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 18px; }
    @media (max-width: 760px) { .grid2 { grid-template-columns: 1fr; } }
    .list { list-style: none; margin: 10px 0 0; padding: 0; }
    .list li { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid var(--rule-2); font-size: .9rem; }
    .list li span { min-width: 0; overflow-wrap: anywhere; }
    .list li b { font-weight: 500; white-space: nowrap; }
    .r { text-align: right; }
    .sort { border: 0; background: none; font: inherit; color: inherit; cursor: pointer; padding: 0; }
    .sort:hover { color: var(--gold-ink); }
    tr.link { cursor: pointer; }
    tr.link:hover td { background: var(--court-3); }
    .back { margin-bottom: 12px; }
    .head { align-items: flex-start; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
    .head h2 { margin: 0; }
    .head p { margin: 4px 0 0; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .sp-head { gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
    .sp-head input { flex: 1; min-width: 200px; max-width: 360px; }
  `],
})
export class AdminStatsComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  view = signal<View>('site');
  period = signal<Period>('30');
  customFrom = signal(isoDate(new Date(Date.now() - 29 * 86_400_000)));
  customTo = signal(isoDate(new Date()));
  loading = signal(false);
  site = signal<StatsSite | null>(null);
  tournaments = signal<StatsTournamentRow[]>([]);
  sponsors = signal<StatsSponsorRow[]>([]);
  detail = signal<StatsTournamentDetail | null>(null);
  report = signal(false);
  q = signal('');
  sort = signal<keyof StatsTournamentRow>('views');

  n = num;
  p = pct;
  dl = dayLabel;
  page = pageLabel;
  statusLabel = STATUS_LABEL;

  /** Fechas del periodo elegido (AAAA-MM-DD). */
  range = computed(() => {
    const today = isoDate(new Date());
    const p = this.period();
    if (p === 'custom') return { from: this.customFrom() || START, to: this.customTo() || today };
    if (p === 'all') return { from: START, to: today };
    return { from: isoDate(new Date(Date.now() - (+p - 1) * 86_400_000)), to: today };
  });

  constructor() {
    // Recargar al cambiar de apartado o de periodo
    effect(() => { const v = this.view(), r = this.range(); untracked(() => this.load(v, r.from, r.to)); });
  }

  go(v: View) { this.detail.set(null); this.view.set(v); }

  private async load(v: View, from: string, to: string) {
    if (from > to) return;
    this.loading.set(true);
    try {
      if (this.detail()) { this.detail.set(await this.api.adminStatsTournament(this.detail()!.tournament.id, from, to)); return; }
      if (v === 'site') this.site.set(await this.api.adminStatsSite(from, to));
      if (v === 'tournaments') this.tournaments.set(await this.api.adminStatsTournaments(from, to));
      if (v === 'sponsors') this.sponsors.set(await this.api.adminStatsSponsors(from, to));
    } catch (e) { this.toast.error(e); }
    finally { this.loading.set(false); }
  }

  async open(id: string) {
    this.loading.set(true);
    try { const r = this.range(); this.detail.set(await this.api.adminStatsTournament(id, r.from, r.to)); }
    catch (e) { this.toast.error(e); }
    finally { this.loading.set(false); }
  }

  siteBars = computed<Bar[]>(() => {
    const s = this.site();
    if (!s) return [];
    return this.dayBars(fillDays(s.days, s.from, s.to));
  });

  /** Del primer día con visitas (o una semana antes del torneo) al último (o el final del torneo), dentro del periodo. */
  detailBars = computed<Bar[]>(() => {
    const d = this.detail();
    if (!d || (!d.days.length && !d.tournament.views)) return [];
    const t = d.tournament, r = this.range();
    const wb = new Date(t.startDate); wb.setDate(wb.getDate() - 7);
    let from = [d.days[0]?.day, wb.toISOString().slice(0, 10)].filter(Boolean).sort()[0]!;
    let to = [d.days[d.days.length - 1]?.day, t.endDate].filter(Boolean).sort().reverse()[0]!;
    if (from < r.from) from = r.from;
    if (to > r.to) to = r.to;
    return this.dayBars(fillDays(d.days, from, to), t.startDate, t.endDate);
  });

  private dayBars(days: { day: string; views: number; visitors: number }[], markFrom?: string, markTo?: string): Bar[] {
    return days.map(x => ({
      label: x.day.slice(8, 10) + '/' + x.day.slice(5, 7), value: x.views,
      title: `${dayLabel(x.day)}: ${x.views} visitas, ${x.visitors} personas`,
      mark: !!markFrom && x.day >= markFrom && x.day <= markTo!,
    }));
  }

  hourBars(hours: { key: string; views: number }[]): Bar[] {
    return hours24(hours).map((v, h) => ({ label: String(h), value: v, title: `${h}:00–${h}:59: ${v} visitas` }));
  }

  sources(c: { key: string; views: number }[]) { return groupBy(c, sourceLabel); }
  devices(c: { key: string; views: number }[]) { return groupBy(c, k => DEVICE_LABEL[k] ?? k); }
  tabs(d: StatsTournamentDetail) { return groupBy(d.tabs, k => TAB_LABEL[k] ?? k); }
  peak(x: { days: { day: string; views: number; visitors: number }[] }) { return peakDay(x.days); }
  during(d: StatsTournamentDetail) { return viewsBetween(d.days, d.tournament.startDate, d.tournament.endDate); }
  avg(s: StatsSite) {
    const days = Math.max(1, Math.round((Date.parse(s.to) - Date.parse(s.from)) / 86_400_000) + 1);
    return Math.round(s.views / days);
  }
  perPerson(s: StatsSite) { return s.visitors ? (s.views / s.visitors).toLocaleString('es-ES', { maximumFractionDigits: 1 }) : '—'; }
  dates(t: StatsTournamentRow) { return range(t.startDate, t.endDate); }
  tier(s: StatsSponsorRow) { return s.tier === 'PRINCIPAL' ? 'Principal' : s.tier ? 'Colaborador' : 'Patrocinador borrado'; }

  sortBy(k: keyof StatsTournamentRow) { this.sort.set(k); }
  sortedTournaments = computed(() => {
    const k = this.sort();
    return [...this.tournaments()].sort((a, b) => k === 'name'
      ? a.name.localeCompare(b.name, 'es') : (b[k] as number) - (a[k] as number));
  });

  filteredSponsors = computed(() => {
    const q = this.q().trim().toLowerCase();
    return q ? this.sponsors().filter(s => (s.name + ' ' + s.tournamentName).toLowerCase().includes(q)) : this.sponsors();
  });

  csvDays(d: StatsTournamentDetail) {
    saveFile(`visitas-${d.tournament.slug}.csv`, daysCsv(d.days), 'text/csv;charset=utf-8');
  }
  csvSponsors(rows: StatsSponsorRow[], name: string) {
    saveFile(`patrocinadores-${name}.csv`, sponsorsCsv(rows), 'text/csv;charset=utf-8');
  }
}
