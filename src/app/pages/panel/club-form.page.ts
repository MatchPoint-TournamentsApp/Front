import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ClubRequest, ClubRole, Court, VerificationStatus } from '../../core/models';
import { CLUB_ROLE, DAYS } from '../../core/format';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { normalizeTaxId, normalizeUrl } from '../../core/validation';
import { AddressFieldsComponent } from '../../shared/address-fields.component';
import { FORM_KIT } from '../../shared/forms';
import { ImageUploadComponent } from '../../shared/image-upload.component';
import { PhoneInputComponent } from '../../shared/phone-input.component';
import { TrPipe } from '../../core/tr.pipe';
import { tr } from '../../core/i18n';

interface DayHours { open: boolean; from: string; to: string; }

/** Alta y edición del club: datos, logo, horario de apertura y pistas. */
@Component({
  selector: 'mp-club-form',
  imports: [TrPipe, FormsModule, RouterLink, ImageUploadComponent, AddressFieldsComponent, PhoneInputComponent, FORM_KIT],
  template: `
    <div class="page narrow">
      <div class="page-head">
        <div><h1>{{ (id() ? 'Datos del club' : 'Alta de club') | tr }}</h1>
        <p class="muted">{{ (id() ? 'Los cambios se verán en todos tus torneos.' : 'Al dar de alta el club serás su administrador.') | tr }}</p></div>
        @if (id()) { <a class="btn ghost" [routerLink]="['/panel/club', id()]">{{ 'Volver al club' | tr }}</a> }
      </div>

      <form #form="ngForm" mpForm (ngSubmit)="save(form)" novalidate>
        <mp-form-errors [form]="form" />
        <section class="panel stack">
          <h3>{{ 'Club' | tr }}</h3>
          <label class="field"><span>{{ 'Nombre del club' | tr }}</span><input name="name" [(ngModel)]="f.name" #nameRef="ngModel" required maxlength="120"><mp-error [control]="nameRef" /></label>
          <div class="field"><span>Logo</span><mp-image-upload [(url)]="logo" folder="clubs" /></div>
          <label class="field"><span>{{ 'Descripción' | tr }}</span><textarea name="desc" [(ngModel)]="f.description" rows="3" [placeholder]="'Instalaciones, servicios, cómo llegar…' | tr"></textarea></label>
        </section>

        <section class="panel stack">
          <h3>{{ 'Dirección y contacto' | tr }}</h3>
          <label class="field"><span>{{ 'Dirección' | tr }}</span><input name="addr" [(ngModel)]="f.address" autocomplete="street-address" [placeholder]="'Calle, número' | tr"></label>
          <mp-address-fields [(city)]="f.city" [(province)]="f.province" [(postalCode)]="f.postalCode" />
          <div class="grid-2">
            <div class="field"><span>{{ 'Teléfono' | tr }}</span><mp-phone-input name="tel" [(ngModel)]="f.phone" #telRef="ngModel" [label]="'Teléfono del club' | tr" /><mp-error [control]="telRef" /></div>
            <label class="field"><span>Email</span><input name="mail" type="email" [(ngModel)]="f.email" #mailRef="ngModel" mpEmail autocomplete="email" placeholder="info@miclub.es"><mp-error [control]="mailRef" /></label>
            <label class="field"><span>{{ 'Web' | tr }}</span><input name="web" [(ngModel)]="f.website" #webRef="ngModel" mpUrl inputmode="url" placeholder="https://miclub.es"><mp-error [control]="webRef" /></label>
            <label class="field"><span>Instagram</span><input name="ig" [(ngModel)]="f.instagram" placeholder="@miclub"></label>
          </div>
        </section>

        <section class="panel stack">
          <h3>{{ 'Datos de la entidad' | tr }}</h3>
          <p class="small muted">{{ 'Antes de publicar torneos comprobamos que el club existe y que puedes representarlo. Son los datos oficiales de la asociación, club o empresa (los que usaremos también en las facturas). No se muestran en la web.' | tr }}</p>
          @if (status() === 'REJECTED') {
            <div class="notice warn small"><b>{{ 'No pudimos verificar el club.' | tr }}</b> {{ rejection() }} {{ 'Corrige los datos y guarda: volveremos a revisarlos.' | tr }}</div>
          }
          <label class="field"><span>{{ 'Razón social o nombre oficial' | tr }}</span>
            <input name="legal" [(ngModel)]="f.legalName" #legalRef="ngModel" required maxlength="200" placeholder="Club Deportivo Es+Padel">
            <mp-error [control]="legalRef" /></label>
          <div class="grid-2">
            <label class="field"><span>{{ 'CIF / NIF de la entidad' | tr }}</span>
              <input name="tax" [(ngModel)]="f.taxId" #taxRef="ngModel" required mpTaxId maxlength="15" autocomplete="off" placeholder="G12345678"
                     (blur)="f.taxId = normalize(f.taxId)">
              <mp-error [control]="taxRef" /></label>
            <label class="field"><span>{{ 'Tu cargo en la entidad' | tr }}</span>
              <select name="role" [(ngModel)]="f.contactRole" #roleRef="ngModel" required>
                <option [ngValue]="undefined" disabled>{{ 'Elige tu cargo' | tr }}</option>
                @for (r of roles; track r.value) { <option [ngValue]="r.value">{{ r.label }}</option> }
              </select>
              <mp-error [control]="roleRef" /></label>
          </div>
          <label class="field"><span>{{ 'Domicilio fiscal' | tr }}</span>
            <input name="fiscal" [(ngModel)]="f.fiscalAddress" #fiscalRef="ngModel" required maxlength="300" [placeholder]="'Calle, número, código postal y municipio' | tr">
            <mp-error [control]="fiscalRef" /></label>
        </section>

        <section class="panel">
          <h3>{{ 'Horario de apertura' | tr }}</h3>
          <p class="small muted">{{ 'Se usa como horario por defecto de los torneos. Podrás ajustarlo en cada torneo.' | tr }}</p>
          <div class="hours">
            @for (d of days; track $index; let i = $index) {
              <div class="hrow">
                <label class="switch"><input type="checkbox" [name]="'o' + i" [(ngModel)]="hours[i].open"> {{ d }}</label>
                @if (hours[i].open) {
                  <input type="time" [name]="'f' + i" [(ngModel)]="hours[i].from" [attr.aria-label]="'Apertura' | tr">
                  <input type="time" [name]="'t' + i" [(ngModel)]="hours[i].to" [attr.aria-label]="'Cierre' | tr">
                } @else { <span class="muted small">{{ 'Cerrado' | tr }}</span> }
              </div>
            }
          </div>
        </section>

        @if (!id()) {
          <section class="panel stack">
            <h3>{{ 'Pistas' | tr }}</h3>
            <label class="field" style="max-width:220px"><span>{{ 'Número de pistas' | tr }}</span><input name="courts" type="number" min="1" max="40" [(ngModel)]="courtCount" #courtsRef="ngModel" required><mp-error [control]="courtsRef" /></label>
            <small class="muted">{{ 'Se crearán como «Pista 1», «Pista 2»… y después podrás ponerles el nombre que quieras.' | tr }}</small>
          </section>
        }

        @if (!id()) {
          <section class="panel stack">
            <label class="check terms">
              <input type="checkbox" name="terms" [(ngModel)]="terms" #termsRef="ngModel" required>
              <span>{{ 'Acepto las' | tr }} <a routerLink="/condiciones" target="_blank">{{ 'condiciones de uso' | tr }}</a>{{ ', incluido el encargo de tratamiento de datos. Como organizador, informaré a los jugadores que inscriba yo mismo y contaré con su autorización para tratar sus datos.' | tr }}</span>
            </label>
            <mp-error [control]="termsRef" [requiredText]="'Para dar de alta el club tienes que aceptar las condiciones de uso' | tr" />
            <label class="check terms">
              <input type="checkbox" name="decl" [(ngModel)]="declaration" #declRef="ngModel" required>
              <span><b>{{ 'Declaración responsable.' | tr }}</b> {{ 'Declaro que los datos de la entidad son ciertos y que, por mi cargo, tengo autorización para darla de alta y gestionar sus torneos en MatchZone. Sé que lo comprobaréis antes de publicar torneos.' | tr }}</span>
            </label>
            <mp-error [control]="declRef" [requiredText]="'Para dar de alta el club tienes que hacer la declaración responsable' | tr" />
            <p class="small muted" style="margin:0">{{ 'Tras el alta, revisaremos los datos (normalmente en 24–48 h). Mientras tanto podrás preparar tus torneos.' | tr }}</p>
          </section>
        }

        <div class="row end" style="margin-top:16px">
          <button class="btn lg" type="submit" [disabled]="busy()">{{ (id() ? 'Guardar cambios' : 'Dar de alta el club') | tr }}</button>
        </div>
      </form>

      @if (id()) {
        <section class="panel" style="margin-top:24px">
          <div class="row between"><h3>{{ 'Pistas' | tr }}</h3><button class="btn ghost sm" (click)="addCourt()">{{ 'Añadir pista' | tr }}</button></div>
          <p class="small muted">{{ 'Marca como central la pista destacada (aparece resaltada en cuadros y horarios).' | tr }}</p>
          <table class="table">
            <thead><tr><th>{{ 'Nombre' | tr }}</th><th>{{ 'Central' | tr }}</th><th>{{ 'Cubierta' | tr }}</th><th>{{ 'Activa' | tr }}</th><th></th></tr></thead>
            <tbody>
              @for (c of courts(); track c.id) {
                <tr>
                  <td><input [(ngModel)]="c.name" (change)="saveCourt(c)" [attr.aria-label]="'Nombre de {c}' | tr: { c: c.name }"></td>
                  <td><input type="checkbox" [(ngModel)]="c.featured" (change)="saveCourt(c)" [attr.aria-label]="'Central' | tr"></td>
                  <td><input type="checkbox" [(ngModel)]="c.indoor" (change)="saveCourt(c)" [attr.aria-label]="'Cubierta' | tr"></td>
                  <td><input type="checkbox" [(ngModel)]="c.active" (change)="saveCourt(c)" [attr.aria-label]="'Activa' | tr"></td>
                  <td><button class="btn danger sm" (click)="deleteCourt(c)">{{ 'Eliminar' | tr }}</button></td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }
    </div>
  `,
  styles: [`
    .panel { margin-bottom: 16px; }
    .hours { display: grid; gap: 8px; }
    .hrow { display: grid; grid-template-columns: 170px 130px 130px; gap: 10px; align-items: center; min-height: 40px; }
    @media (max-width: 520px) { .hrow { grid-template-columns: 1fr 1fr; } }
    .table input:not([type=checkbox]) { min-height: 34px; padding: 6px 8px; }
    .terms { align-items: flex-start; font-weight: 400; }
    .terms input { margin-top: 3px; flex: none; }
  `],
})
export class ClubFormPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private router = inject(Router);
  id = input<string>();

  days = DAYS;
  f: ClubRequest = { name: '' };
  logo = signal('');
  hours: DayHours[] = DAYS.map((_, i) => ({ open: true, from: i < 5 ? '09:00' : '09:00', to: i < 5 ? '23:00' : '22:00' }));
  courtCount = 4;
  terms = false;
  declaration = false;
  status = signal<VerificationStatus | null>(null);
  rejection = signal('');
  readonly roles = (Object.keys(CLUB_ROLE) as ClubRole[]).map(value => ({ value, label: CLUB_ROLE[value] }));
  normalize = normalizeTaxId;
  courts = signal<Court[]>([]);
  busy = signal(false);

  async ngOnInit() {
    if (!this.id()) return;
    try {
      const c = await this.api.club(this.id()!);
      this.f = { ...c };
      this.status.set(c.verificationStatus);
      this.rejection.set(c.rejectionReason ?? '');
      this.logo.set(c.logoUrl ?? '');
      this.courts.set(c.courts);
      this.hours = DAYS.map((_, i) => {
        const h = c.openingHours.filter(x => x.dayOfWeek === i + 1);
        return h.length ? { open: true, from: h[0].openTime.slice(0, 5), to: h[h.length - 1].closeTime.slice(0, 5) } : { open: false, from: '09:00', to: '22:00' };
      });
    } catch (e) { this.toast.error(e); }
  }

  async save(form: NgForm) {
    if (form.invalid) return;
    if (this.hours.some(h => h.open && h.to <= h.from)) { this.toast.error(tr('En el horario, la hora de cierre debe ser posterior a la de apertura')); return; }
    const body: ClubRequest = {
      ...this.f, termsAccepted: this.id() ? undefined : this.terms, declarationAccepted: this.id() ? undefined : this.declaration,
      taxId: normalizeTaxId(this.f.taxId), website: normalizeUrl(this.f.website) || undefined, logoUrl: this.logo() || undefined, courtCount: this.courtCount,
      openingHours: this.hours.map((h, i) => ({ dayOfWeek: i + 1, openTime: h.from, closeTime: h.to, open: h.open }))
        .filter(h => h.open).map(({ open: _o, ...h }) => h),
    };
    this.busy.set(true);
    try {
      const c = this.id() ? await this.api.updateClub(this.id()!, body) : await this.api.createClub(body);
      this.toast.ok(this.id() ? (c.verificationStatus === 'PENDING' && this.status() !== 'PENDING' ? tr('Datos guardados: volveremos a verificar el club') : tr('Club actualizado'))
        : tr('Club dado de alta: lo revisaremos en breve'));
      this.router.navigate(['/panel/club', c.id]);
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }

  async addCourt() {
    try { const c = await this.api.addCourt(this.id()!); this.courts.update(l => [...l, c]); }
    catch (e) { this.toast.error(e); }
  }

  async saveCourt(c: Court) {
    if (!c.name.trim()) { this.toast.error(tr('La pista debe tener un nombre')); return; }
    try { await this.api.updateCourt(c.id, { name: c.name, featured: c.featured, indoor: c.indoor, active: c.active }); this.toast.ok(tr('Pista guardada')); }
    catch (e) { this.toast.error(e); }
  }

  async deleteCourt(c: Court) {
    if (!(await this.confirm.ask({ title: tr('¿Eliminar {n}?', { n: c.name }), message: tr('Los partidos que se estén jugando en ella quedarán sin pista.'),
      ok: tr('Eliminar'), danger: true }))) return;
    try { await this.api.deleteCourt(c.id); this.courts.update(l => l.filter(x => x.id !== c.id)); }
    catch (e) { this.toast.error(e); }
  }
}
