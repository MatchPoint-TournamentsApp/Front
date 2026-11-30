import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { StatsTournamentDetail } from '../../core/models';
import { range } from '../../core/format';
import { AssetPipe } from '../../core/asset-url';
import { ToastService } from '../../core/toast.service';
import { LogoComponent } from '../../shared/logo.component';
import { exportToPdf, exportToPng } from '../../shared/pdf';
import { StatsBarsComponent } from './stats-bars.component';
import { dayLabel, fileSlug, fillDays, num, pct, peakDay, viewsBetween } from './stats-format';

/**
 * Informe de visibilidad para enviar a los patrocinadores: cifras del torneo y de cada marca.
 * Se puede sacar para todas las marcas o solo para una (para no enseñar las cifras de las demás).
 */
@Component({
  selector: 'mp-sponsor-report',
  imports: [LogoComponent, StatsBarsComponent, AssetPipe],
  template: `
    <div class="backdrop" (click)="closed.emit()">
      <div class="modal report" (click)="$event.stopPropagation()" role="dialog" aria-modal="true" aria-labelledby="rep-title">
        <div class="modal-head">
          <div>
            <h3 id="rep-title">Informe para patrocinadores</h3>
            <p class="small muted" style="margin:4px 0 0">Elige si es para todas las marcas o solo para una y descárgalo.</p>
          </div>
          <button class="icon-btn" (click)="closed.emit()" aria-label="Cerrar">✕</button>
        </div>

        <label class="pick">Para
          <select [value]="sponsorKey()" (change)="sponsorKey.set($any($event.target).value)">
            <option value="">Todos los patrocinadores</option>
            @for (s of d().sponsors; track s.sponsorId ?? s.name) { <option [value]="key(s)">{{ s.name }}</option> }
          </select>
        </label>

        <div class="preview">
          <article class="sheet" #sheet>
            <header>
              <mp-logo [size]="44" />
              <div class="meta"><span>Informe de visibilidad</span><span>{{ today }}</span></div>
            </header>
            <h1>{{ d().tournament.name }}</h1>
            <p class="sub">{{ d().tournament.clubName }} · {{ dates() }}
              @if (one(); as s) { · <b>Informe para {{ s.name }}</b> }</p>

            <section class="kpis">
              <div><b>{{ n(d().tournament.views) }}</b><span>visitas a la página del torneo</span></div>
              <div><b>{{ n(d().tournament.visitors) }}</b><span>personas distintas (contadas por día)</span></div>
              <div><b>{{ n(during()) }}</b><span>visitas durante los días del torneo</span></div>
              @if (peak(); as p) { <div><b>{{ n(p.views) }}</b><span>visitas el día de más afluencia ({{ dl(p.day) }})</span></div> }
            </section>

            <h2>Visitas por día</h2>
            <mp-stats-bars [bars]="bars()" [height]="150" label="Visitas por día" />
            <p class="legend"><span class="sw"></span> Días del torneo</p>

            <h2>{{ one() ? 'Su marca' : 'Patrocinadores' }}</h2>
            <table>
              <thead><tr><th></th><th>Marca</th><th class="r">Impresiones</th><th class="r">Personas que la vieron</th><th class="r">Clics a su web</th><th class="r">% de clics</th></tr></thead>
              <tbody>
                @for (s of shown(); track s.sponsorId ?? s.name) {
                  <tr>
                    <td class="logo">@if (s.logoUrl) { <img [src]="s.logoUrl | asset" [alt]="s.name" crossorigin="anonymous"> }</td>
                    <td><b>{{ s.name }}</b>@if (s.tier === 'PRINCIPAL') { <span class="tier">Principal</span> }</td>
                    <td class="r">{{ n(s.impressions) }}</td><td class="r">{{ n(s.viewers) }}</td>
                    <td class="r">{{ n(s.clicks) }}</td><td class="r">{{ p(s.clicks, s.impressions) }}</td>
                  </tr>
                } @empty { <tr><td colspan="6" class="muted">Todavía no hay datos de patrocinadores en este torneo.</td></tr> }
              </tbody>
            </table>

            <footer>
              <p><b>Cómo se mide.</b> Una impresión cuenta cuando el logo ha estado al menos un segundo a la vista en la página
                pública del torneo en matchzonesports.com. Las personas se cuentan una vez al día (si alguien vuelve otro día,
                cuenta de nuevo). Datos anónimos, sin cookies, sin contar buscadores ni robots ni al propio club.</p>
              <span>matchzonesports.com</span>
            </footer>
          </article>
        </div>

        <div class="modal-foot">
          <button class="btn ghost" (click)="closed.emit()">Cerrar</button>
          <button class="btn ghost" (click)="download('png')" [disabled]="busy()">Imagen</button>
          <button class="btn" (click)="download('pdf')" [disabled]="busy()">{{ busy() ? 'Preparando…' : 'Descargar PDF' }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .report { width: min(980px, 100%); }
    .pick { display: flex; align-items: center; gap: 10px; margin: 4px 0 14px; font-size: .9rem; }
    .pick select { max-width: 320px; }
    .preview { overflow: auto; border: 1px solid var(--rule); border-radius: var(--r-lg); background: var(--rule-2); padding: 12px; max-height: 62vh; }
    /* Ancho fijo: html2canvas captura lo que se ve; sin ancho fijo el PDF sale distinto según la pantalla */
    .sheet { width: 900px; margin: 0 auto; background: #fff; color: var(--ink); padding: 40px 48px; font-family: var(--body); }
    .sheet header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--gold); padding-bottom: 16px; }
    .meta { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; font-size: .78rem; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-2); }
    h1 { font-size: 1.9rem; margin: 26px 0 4px; }
    .sub { color: var(--ink-2); margin: 0 0 22px; }
    h2 { font-size: 1.05rem; margin: 26px 0 4px; letter-spacing: .04em; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .kpis div { border: 1px solid var(--rule); border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
    .kpis b { font-size: 1.8rem; font-weight: 500; line-height: 1.1; }
    .kpis span { font-size: .8rem; color: var(--ink-2); }
    .legend { font-size: .75rem; color: var(--ink-2); margin: 2px 0 0; display: flex; align-items: center; gap: 6px; }
    .sw { display: inline-block; width: 12px; height: 12px; border-radius: 3px; background: var(--court-3); border: 1px solid var(--gold); }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: .92rem; }
    th { text-align: left; font-weight: 500; font-size: .78rem; color: var(--ink-2); border-bottom: 1px solid var(--rule); padding: 8px 6px; }
    td { border-bottom: 1px solid var(--rule-2); padding: 10px 6px; vertical-align: middle; }
    .r { text-align: right; }
    .logo { width: 70px; }
    .logo img { height: 32px; max-width: 64px; object-fit: contain; display: block; }
    .tier { margin-left: 8px; font-size: .7rem; letter-spacing: .1em; text-transform: uppercase; color: var(--gold-ink); }
    .sheet footer { margin-top: 30px; padding-top: 14px; border-top: 1px solid var(--rule); font-size: .76rem; color: var(--ink-2);
      display: flex; justify-content: space-between; gap: 20px; align-items: flex-end; }
    .sheet footer p { margin: 0; max-width: 640px; line-height: 1.5; }
    .sheet footer span { white-space: nowrap; letter-spacing: .08em; }
  `],
})
export class SponsorReportComponent {
  private toast = inject(ToastService);
  d = input.required<StatsTournamentDetail>();
  closed = output<void>();
  sheet = viewChild.required<ElementRef<HTMLElement>>('sheet');

  busy = signal(false);
  sponsorKey = signal('');
  today = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  n = num;
  p = pct;
  dl = dayLabel;
  key(s: { sponsorId?: string | null; name: string }) { return s.sponsorId ?? 'n:' + s.name; }

  one = computed(() => this.d().sponsors.find(s => this.key(s) === this.sponsorKey()) ?? null);
  shown = computed(() => this.one() ? [this.one()!] : this.d().sponsors);
  dates = computed(() => range(this.d().tournament.startDate, this.d().tournament.endDate));
  during = computed(() => viewsBetween(this.d().days, this.d().tournament.startDate, this.d().tournament.endDate));
  peak = computed(() => peakDay(this.d().days));

  /** Desde una semana antes del torneo (o el primer día con visitas) hasta el final (o el último con visitas). */
  bars = computed(() => {
    const t = this.d().tournament, days = this.d().days;
    const first = days[0]?.day, last = days[days.length - 1]?.day;
    const weekBefore = new Date(t.startDate); weekBefore.setDate(weekBefore.getDate() - 7);
    const wb = weekBefore.toISOString().slice(0, 10);
    const from = first && first < wb ? first : wb;
    const to = last && last > t.endDate ? last : t.endDate;
    return fillDays(days, from, to, 60).map(x => ({
      label: x.day.slice(8, 10) + '/' + x.day.slice(5, 7), value: x.views, title: `${dayLabel(x.day)}: ${x.views} visitas`,
      mark: x.day >= t.startDate && x.day <= t.endDate,
    }));
  });

  async download(kind: 'pdf' | 'png') {
    this.busy.set(true);
    try {
      const who = this.one() ? '-' + fileSlug(this.one()!.name) : '';
      const name = `informe-${this.d().tournament.slug}${who}`;
      if (kind === 'pdf') await exportToPdf(this.sheet().nativeElement, `${name}.pdf`);
      else await exportToPng(this.sheet().nativeElement, `${name}.png`);
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }
}
