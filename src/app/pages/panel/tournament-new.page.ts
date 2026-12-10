import { Component, inject, input, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { TournamentRequest, TournamentSummary } from '../../core/models';
import { isoDate, range } from '../../core/format';
import { ToastService } from '../../core/toast.service';
import { FORM_KIT } from '../../shared/forms';

@Component({
  selector: 'mp-tournament-new',
  imports: [FormsModule, RouterLink, FORM_KIT],
  template: `
    <div class="page narrow">
      <div class="page-head">
        <div><h1>Nuevo torneo</h1><p class="muted">Después añadirás categorías, parejas y patrocinadores.</p></div>
        <a class="btn ghost" [routerLink]="['/panel/club', clubId()]">Cancelar</a>
      </div>
      @if (previous().length) {
        <div class="seg mode">
          <button type="button" [class.on]="mode() === 'new'" (click)="mode.set('new')">Empezar desde cero</button>
          <button type="button" [class.on]="mode() === 'copy'" (click)="mode.set('copy')">Copiar la configuración de un torneo anterior</button>
        </div>
      }
      @if (mode() === 'copy') {
        <form class="panel stack" #cform="ngForm" mpForm (ngSubmit)="requestCopy(cform)" novalidate>
          <mp-form-errors [form]="cform" />
          <label class="field"><span>Torneo que quieres copiar</span>
            <select name="src" [(ngModel)]="c.sourceId" #srcRef="ngModel" required (ngModelChange)="pickSource($event)">
              @for (t of previous(); track t.id) { <option [ngValue]="t.id">{{ t.name }} · {{ dates(t) }}</option> }
            </select><mp-error [control]="srcRef" />
          </label>
          <label class="field"><span>Nombre del torneo nuevo</span><input name="cname" [(ngModel)]="c.name" #cnameRef="ngModel" required maxlength="120"><mp-error [control]="cnameRef" /></label>
          <label class="field" style="max-width:260px"><span>Empieza</span><input name="cstart" type="date" [(ngModel)]="c.startDate" #cstartRef="ngModel" required [mpNotBefore]="today"><mp-error [control]="cstartRef" /></label>
          @if (copyEnd()) { <p class="small muted">Terminará el {{ copyEnd() }}: se mantienen los mismos días de la semana y la misma duración.</p> }
          <div class="info small">
            <p><b>Se copia:</b> duración, descanso y formato de los partidos, normas, precios, pistas, días y horario (pistas por día,
              franjas y tramos), semifinales y finales el último día y las categorías con su formato.</p>
            <p><b>No se copia:</b> patrocinadores, parejas, restricciones, cuadros, resultados ni pagos. La inscripción y la
              visibilidad pública empiezan cerradas.</p>
            <p>El torneo se crea cuando <b>MatchZone apruebe la solicitud</b>; la aprobación lo deja activado para generar los
              cuadros. Te avisaremos por email.</p>
          </div>
          <div class="row end"><button class="btn lg" type="submit" [disabled]="busy()">Solicitar copia</button></div>
        </form>
      } @else {
      <form class="panel stack" #form="ngForm" mpForm (ngSubmit)="save(form)" novalidate>
        <mp-form-errors [form]="form" />
        <label class="field"><span>Nombre del torneo</span><input name="name" [(ngModel)]="f.name" #nameRef="ngModel" required maxlength="120" placeholder="Torneo de Otoño 2026"><mp-error [control]="nameRef" /></label>
        <div class="grid-2">
          <label class="field"><span>Empieza</span><input name="s" type="date" [(ngModel)]="f.startDate" #sRef="ngModel" required><mp-error [control]="sRef" /></label>
          <label class="field"><span>Termina</span><input name="e" type="date" [(ngModel)]="f.endDate" #eRef="ngModel" required [mpNotBefore]="f.startDate"><mp-error [control]="eRef" /></label>
        </div>
        <label class="field"><span>Descripción</span><textarea name="d" [(ngModel)]="f.description" rows="3" placeholder="Premios, regalos de bienvenida, cena de clausura…"></textarea></label>
        <div class="grid-3">
          <label class="field"><span>Duración de cada partido</span>
            <select name="dur" [(ngModel)]="f.matchDurationMinutes">
              @for (m of [60, 75, 90, 105, 120]; track m) { <option [ngValue]="m">{{ m }} min</option> }
            </select>
          </label>
          <label class="field"><span>Descanso mínimo entre partidos</span>
            <select name="rest" [(ngModel)]="f.minRestMinutes">
              @for (m of [0, 15, 30, 45, 60, 90, 120]; track m) { <option [ngValue]="m">{{ m }} min</option> }
            </select>
          </label>
          <label class="field"><span>Inscripción (€ por jugador)</span><input name="fee" type="number" min="0" step="0.5" [(ngModel)]="f.entryFee" #feeRef="ngModel"><mp-error [control]="feeRef" /></label>
        </div>
        <label class="field" style="max-width:200px"><span>Color del torneo</span><input name="color" type="color" [(ngModel)]="f.primaryColor"></label>
        <div class="row end"><button class="btn lg" type="submit" [disabled]="busy()">Crear torneo</button></div>
      </form>
      }
    </div>
  `,
  styles: [`
    .mode { margin-bottom: 16px; flex-wrap: wrap; }
    .info { background: var(--glass); border: 1px solid var(--rule); border-radius: 12px; padding: 12px 14px; color: var(--ink-2); }
    .info p { margin: 0 0 6px; }
    .info p:last-child { margin: 0; }
  `],
})
export class TournamentNewPage {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  clubId = input.required<string>();
  busy = signal(false);
  f: TournamentRequest = (() => {
    const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
    const end = new Date(d); end.setDate(d.getDate() + 2);
    return { name: '', startDate: isoDate(d), endDate: isoDate(end), matchDurationMinutes: 90, minRestMinutes: 30, primaryColor: '#c9a46a', entryFee: null };
  })();

  /** Torneos anteriores del club (para copiar su configuración). */
  previous = signal<TournamentSummary[]>([]);
  mode = signal<'new' | 'copy'>('new');
  today = isoDate(new Date());
  c = { sourceId: '', name: '', startDate: this.f.startDate };

  constructor() {
    queueMicrotask(() => this.api.clubTournaments(this.clubId()).then(list => {
      this.previous.set(list);
      if (list.length) this.pickSource(list[0].id);
    }).catch(() => { /* sin torneos anteriores: solo «desde cero» */ }));
  }

  dates(t: TournamentSummary) { return range(t.startDate, t.endDate); }

  pickSource(id: string) {
    const t = this.previous().find(x => x.id === id);
    this.c.sourceId = id;
    if (t) this.c.name = t.name;
  }

  /** Último día del torneo copiado (misma duración que el de origen). */
  copyEnd() {
    const t = this.previous().find(x => x.id === this.c.sourceId);
    if (!t || !this.c.startDate) return '';
    const days = Math.round((Date.parse(t.endDate) - Date.parse(t.startDate)) / 86_400_000);
    const end = new Date(this.c.startDate + 'T12:00:00');
    end.setDate(end.getDate() + days);
    const text = range(isoDate(end), isoDate(end));
    return text.charAt(0).toLowerCase() + text.slice(1);
  }

  async requestCopy(form: NgForm) {
    if (form.invalid) return;
    this.busy.set(true);
    try {
      await this.api.requestTournamentCopy(this.clubId(), { sourceId: this.c.sourceId, name: this.c.name, startDate: this.c.startDate });
      this.toast.ok('Solicitud enviada: te avisaremos cuando el torneo esté listo.');
      this.router.navigate(['/panel/club', this.clubId()]);
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }

  async save(form: NgForm) {
    if (form.invalid) return;
    this.busy.set(true);
    try {
      const t = await this.api.createTournament(this.clubId(), this.f);
      this.toast.ok('Torneo creado. Ahora añade las categorías.');
      this.router.navigate(['/panel/torneo', t.id], { queryParams: { tab: 'categories' } });
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }
}
