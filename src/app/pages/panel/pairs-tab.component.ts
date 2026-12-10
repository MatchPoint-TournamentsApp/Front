import { LoadingComponent } from '../../shared/loading.component';
import { Component, OnChanges, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Category, PairStatus, PairView, Player, Tournament, Unavailability } from '../../core/models';
import { dayName, hhmm } from '../../core/format';
import { findSimilar, normalizeName } from '../../core/names';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { FORM_KIT } from '../../shared/forms';
import { PhoneInputComponent } from '../../shared/phone-input.component';
import { UnavailabilityEditorComponent } from '../../shared/unavailability-editor.component';

interface Form {
  id?: string;
  /** Categoría donde se apunta (solo al crear: se elige en el formulario). */
  categoryId?: string;
  p1: { id?: string; fullName: string; phone?: string; email?: string; student?: boolean };
  p2: { id?: string; fullName: string; phone?: string; email?: string; student?: boolean };
  seed?: number | null; notes?: string; status: PairStatus;
}

/** Parejas por categoría con sus restricciones horarias. */
@Component({
  selector: 'mp-pairs-tab',
  imports: [LoadingComponent, FormsModule, UnavailabilityEditorComponent, PhoneInputComponent, FORM_KIT],
  template: `
    @if (!t().categories.length) {
      <div class="panel empty"><h3>Primero crea una categoría</h3></div>
    } @else {
      <div class="row between" style="margin-bottom:14px">
        <div class="seg">
          @for (c of t().categories; track c.id) {
            <button [class.on]="c.id === cat()?.id" (click)="select(c.id)">{{ c.name }} <span class="muted">{{ c.confirmedPairs }}</span></button>
          }
        </div>
        <div class="row">
          @if (pendingCount() && !t().started) { <button class="btn ghost" (click)="confirmAll()">Confirmar {{ pendingCount() === 1 ? 'la inscripción pendiente' : pendingCount() + ' pendientes' }}</button> }
          <button class="btn" (click)="edit()" [disabled]="t().started">Añadir pareja</button>
        </div>
      </div>
      @if (t().started) {
        <div class="notice" style="margin-bottom:14px">El torneo ya ha comenzado: no se pueden añadir, quitar ni retirar parejas. Sí puedes corregir sus datos.</div>
      } @else if (cat()?.drawGenerated) {
        <div class="notice" style="margin-bottom:14px">Esta categoría ya tiene cuadro. Si añades, quitas o cambias parejas, tendrás que volver a generar los cuadros (botón de arriba).</div>
      }
      @if (loading()) { <mp-loading text="Cargando parejas…" /> }
      @else if (!pairs().length) {
        <div class="panel empty"><h3>Sin parejas en {{ cat()?.name }}</h3><p>Añádelas tú o abre la inscripción pública en Ajustes.</p></div>
      } @else {
        <div class="panel table-wrap">
          <table class="table">
            <thead><tr><th>#</th><th>Pareja</th><th>Contacto</th><th>No pueden jugar</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              @for (p of pairs(); track p.id; let i = $index) {
                <tr [class.pending]="p.status === 'PENDING'" [class.withdrawn]="p.status === 'WITHDRAWN'">
                  <td class="num muted">{{ i + 1 }}</td>
                  <td>
                    <b>{{ p.player1.fullName }}</b><br><b>{{ p.player2.fullName }}</b><br>
                    @if (p.seed) { <span class="chip ball">Cabeza de serie {{ p.seed }}</span> }
                    @if (p.groupLabel) { <span class="chip grey">{{ cat()?.format === 'LEAGUE' ? 'Grupo' : 'Cuadro' }} {{ p.groupLabel }}</span> }
                  </td>
                  <td class="small">{{ p.player1.phone || '—' }}<br>{{ p.player2.phone || '—' }}</td>
                  <td class="small">
                    @for (u of p.unavailabilities; track $index) { <div>{{ unavText(u) }}</div> } @empty { <span class="muted">Sin restricciones</span> }
                    @if (p.notes) { <div class="muted tiny">“{{ p.notes }}”</div> }
                  </td>
                  <td>
                    @switch (p.status) {
                      @case ('CONFIRMED') { <span class="chip ok">Confirmada</span> }
                      @case ('PENDING') { <span class="chip warn">Pendiente</span> }
                      @case ('WITHDRAWN') { <span class="chip grey">Retirada</span> }
                    }
                    @if (p.source === 'PUBLIC') { <div class="tiny muted">Por enlace</div> }
                  </td>
                  <td class="nowrap" style="text-align:right">
                    @if (p.status === 'PENDING' && !t().started) { <button class="btn sm" (click)="setStatus(p, 'CONFIRMED')">Confirmar</button> }
                    <button class="btn ghost sm" (click)="edit(p)">Editar</button>
                    @if (!t().started) { <button class="btn danger sm" (click)="remove(p)">Eliminar</button> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }

    @if (form(); as f) {
      <!-- no se cierra al pulsar fuera (se perdería lo escrito): solo con la ✕ -->
      <div class="backdrop">
        <form class="modal stack" style="width:min(720px,100%)" #pform="ngForm" mpForm (ngSubmit)="save(f, pform)" novalidate>
          <div class="modal-head"><h3>{{ f.id ? 'Editar pareja' : 'Nueva pareja' }} @if (f.id) { <span class="muted small">{{ cat()?.name }}</span> }</h3>
            <button type="button" class="icon-btn" (click)="form.set(null)" aria-label="Cerrar">✕</button></div>
          <mp-form-errors [form]="pform" />
          @if (!f.id) {
            <label class="field"><span>Categoría</span>
              <select name="cat" [(ngModel)]="f.categoryId" #catRef="ngModel" required>
                <option [ngValue]="undefined" disabled>Elige la categoría</option>
                @for (c of t().categories; track c.id) {
                  <option [ngValue]="c.id">{{ c.name }} ({{ c.confirmedPairs }} {{ c.confirmedPairs === 1 ? 'pareja' : 'parejas' }}{{ c.maxPairs ? ' de ' + c.maxPairs : '' }})</option>
                }
              </select>
              <mp-error [control]="catRef" /></label>
          }
          <datalist id="mp-players">@for (pl of players(); track pl.id) { <option [value]="pl.fullName"></option> }</datalist>
          <div class="grid-2">
            @for (p of [f.p1, f.p2]; track $index; let i = $index) {
              <fieldset class="stack">
                <legend>Jugador {{ i + 1 }}</legend>
                <label class="field"><span>Nombre y apellidos</span>
                  <input [name]="'n' + i" [(ngModel)]="p.fullName" #nRef="ngModel" list="mp-players" required autocomplete="off" (change)="fill(p)">
                  <mp-error [control]="nRef" /></label>
                @if (similar(p); as s) {
                  <div class="notice warn small stack" style="gap:6px">
                    <span>¿Es el mismo jugador que <b>{{ s.fullName }}</b>{{ s.phone ? ' (' + s.phone + ')' : '' }}, ya inscrito en el torneo?</span>
                    <div class="row">
                      <button type="button" class="btn sm" (click)="useExisting(p, s)">Sí, es él</button>
                      <button type="button" class="btn ghost sm" (click)="dismiss(p, s)">No, es otro</button>
                    </div>
                  </div>
                }
                <div class="field"><span>Teléfono</span><mp-phone-input [name]="'t' + i" [(ngModel)]="p.phone" #tRef="ngModel" [label]="'Teléfono del jugador ' + (i + 1)" /><mp-error [control]="tRef" /></div>
                <label class="field"><span>Email</span><input [name]="'e' + i" type="email" [(ngModel)]="p.email" #eRef="ngModel" mpEmail><mp-error [control]="eRef" /></label>
                <label class="check"><input type="checkbox" [name]="'al' + i" [(ngModel)]="p.student"> Alumno del club <span class="tiny muted">(paga la tarifa de alumno)</span></label>
                @if (f.id && p.id) {
                  <button type="button" class="link-danger" (click)="erase(p)">Borrar datos personales del jugador</button>
                }
              </fieldset>
            }
          </div>
          <small class="muted">Si un jugador ya está en otra categoría del torneo, escribe el mismo nombre: así evitamos que le coincidan partidos.</small>
          <div class="field"><span>¿Cuándo NO pueden jugar?</span>
            <mp-unavailability-editor [days]="t().days" [duration]="formCat(f)?.matchDurationMinutes ?? t().matchDurationMinutes" [(items)]="unav" />
          </div>
          <div class="grid-3">
            <label class="field"><span>Cabeza de serie</span><input name="seed" type="number" min="1" [(ngModel)]="f.seed" placeholder="—"></label>
            <label class="field"><span>Estado</span>
              <select name="st" [(ngModel)]="f.status" [disabled]="t().started">
                <option value="CONFIRMED">Confirmada</option><option value="PENDING">Pendiente</option><option value="WITHDRAWN">Retirada</option>
              </select>
            </label>
          </div>
          <label class="field"><span>Notas</span><input name="notes" [(ngModel)]="f.notes"></label>
          @if (formCat(f)?.drawGenerated) { <div class="notice warn">{{ t().started ? 'El torneo ya ha comenzado: los cambios de disponibilidad se aplican al reprogramar los horarios.' : 'Esta categoría ya tiene cuadro: después de guardar, vuelve a generar los cuadros para aplicar los cambios.' }}</div> }
          <div class="modal-foot"><button type="button" class="btn ghost" (click)="form.set(null)">Cancelar</button><button class="btn" type="submit" [disabled]="busy()">Guardar pareja</button></div>
        </form>
      </div>
    }
  `,
  styles: [`
    fieldset { border: 1px solid var(--rule); border-radius: 12px; padding: 14px; margin: 0; }
    legend { font-weight: 700; padding: 0 6px; color: var(--court); }
    .link-danger { align-self: flex-start; background: none; border: 0; padding: 0; color: var(--danger); font: inherit; font-size: .8rem; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
    tr.pending td { background: #fffbef; }
    tr.withdrawn td { opacity: .5; }
    .chip { margin: 4px 4px 0 0; }
  `],
})
export class PairsTabComponent implements OnChanges {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  t = input.required<Tournament>();
  changed = output<void>();
  /** Pareja a abrir al entrar (desde «Parejas con problemas»). */
  open = input<{ categoryId: string; pairId: string } | null>(null);
  opened = output<void>();

  catId = signal<string | null>(null);
  cat = computed<Category | undefined>(() => this.t().categories.find(c => c.id === this.catId()) ?? this.t().categories[0]);
  pairs = signal<PairView[]>([]);
  players = signal<Player[]>([]);
  loading = signal(false);
  form = signal<Form | null>(null);
  unav = signal<Unavailability[]>([]);
  busy = signal(false);
  pendingCount = computed(() => this.pairs().filter(p => p.status === 'PENDING').length);

  ngOnChanges() {
    const o = this.open();
    if (o) this.catId.set(o.categoryId);
    this.load().then(() => {
      if (!o) return;
      const p = this.pairs().find(x => x.id === o.pairId);
      if (p) this.edit(p);
      this.opened.emit();
    });
    this.api.players(this.t().id).then(p => this.players.set(p)).catch(() => {});
  }

  select(id: string) { this.catId.set(id); this.load(); }

  async load() {
    const c = this.cat();
    if (!c) return;
    this.loading.set(true);
    try { this.pairs.set(await this.api.pairs(c.id)); } catch (e) { this.toast.error(e); }
    finally { this.loading.set(false); }
  }

  unavText(u: Unavailability) {
    const d = dayName(u.playDate);
    if (!u.fromTime && !u.toTime) return `${d}: todo el día`;
    if (!u.fromTime) return `${d}: hasta las ${hhmm(u.toTime)}`;
    if (!u.toTime) return `${d}: desde las ${hhmm(u.fromTime)}`;
    return `${d}: de ${hhmm(u.fromTime)} a ${hhmm(u.toTime)}`;
  }

  edit(p?: PairView) {
    this.unav.set(p ? p.unavailabilities.map(u => ({ ...u, fromTime: u.fromTime ? hhmm(u.fromTime) : null, toTime: u.toTime ? hhmm(u.toTime) : null })) : []);
    this.form.set(p ? {
      id: p.id, p1: { ...p.player1 }, p2: { ...p.player2 }, seed: p.seed, notes: p.notes, status: p.status,
    } : { p1: { fullName: '' }, p2: { fullName: '' }, status: 'CONFIRMED' });
  }

  /** Categoría del formulario: la elegida al crear o la de la pareja al editar. */
  formCat(f: Form) { return f.id ? this.cat() : this.t().categories.find(c => c.id === f.categoryId); }

  /** Autocompleta teléfono/email (y si es alumno) si el jugador ya existe en el torneo. */
  fill(p: Form['p1']) {
    const found = this.players().find(x => x.fullName.toLowerCase() === p.fullName.trim().toLowerCase());
    if (found) { p.phone ||= found.phone; p.email ||= found.email; p.student ??= found.student; }
  }

  /** Nombres que el organizador ya ha dicho que son otra persona ("nombre escrito|id del parecido"). */
  private notSame = new Set<string>();

  /** Jugador del torneo con un nombre parecido (pero no igual) al escrito. */
  similar(p: Form['p1']) {
    const s = findSimilar(p.fullName, this.players());
    return s && !this.notSame.has(`${normalizeName(p.fullName)}|${s.id}`) ? s : undefined;
  }

  useExisting(p: Form['p1'], s: Player) {
    p.fullName = s.fullName;
    this.fill(p);
  }

  dismiss(p: Form['p1'], s: Player) { this.notSame.add(`${normalizeName(p.fullName)}|${s.id}`); }

  async save(f: Form, form: NgForm) {
    if (form.invalid) return;
    const body = { player1: f.p1, player2: f.p2, seed: f.seed || null, notes: f.notes, unavailabilities: this.unav(), status: f.status };
    this.busy.set(true);
    try {
      if (f.id) await this.api.updatePair(f.id, body); else await this.api.addPair(f.categoryId!, body);
      const where = f.id ? null : this.t().categories.find(c => c.id === f.categoryId);
      this.toast.ok(where ? `Pareja apuntada en ${where.name}` : 'Pareja guardada');
      this.form.set(null);
      if (where) this.catId.set(where.id); // ver la pareja recién apuntada
      await this.load();
      this.changed.emit();
      this.api.players(this.t().id).then(p => this.players.set(p)).catch(() => {});
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }

  async setStatus(p: PairView, s: PairStatus) {
    try { await this.api.setPairStatus(p.id, s); await this.load(); this.changed.emit(); } catch (e) { this.toast.error(e); }
  }

  async confirmAll() {
    try {
      for (const p of this.pairs().filter(x => x.status === 'PENDING')) await this.api.setPairStatus(p.id, 'CONFIRMED');
      this.toast.ok('Inscripciones confirmadas');
    } catch (e) { this.toast.error(e); }
    await this.load();
    this.changed.emit();
  }

  /** Derecho de supresión (RGPD): sin teléfono ni email y con el nombre "Jugador eliminado"; el cuadro se mantiene. */
  async erase(p: Form['p1']) {
    if (!p.id || !(await this.confirm.ask({ title: `¿Borrar los datos personales de ${p.fullName}?`,
      message: 'Su nombre pasará a ser "Jugador eliminado" y se borrarán su teléfono y su email en todo el torneo. El cuadro y los resultados se mantienen. No se puede deshacer.',
      ok: 'Borrar datos', danger: true }))) return;
    try {
      const pl = await this.api.erasePlayer(p.id);
      p.fullName = pl.fullName; p.phone = undefined; p.email = undefined;
      this.toast.ok('Datos personales borrados');
      this.form.set(null);
      await this.load();
      this.changed.emit();
      this.api.players(this.t().id).then(l => this.players.set(l)).catch(() => {});
    } catch (e) { this.toast.error(e); }
  }

  async remove(p: PairView) {
    if (!(await this.confirm.ask({ title: '¿Eliminar la pareja?', message: `${p.player1.fullName} / ${p.player2.fullName}`,
      ok: 'Eliminar', danger: true }))) return;
    try { await this.api.deletePair(p.id); await this.load(); this.changed.emit(); } catch (e) { this.toast.error(e); }
  }
}
