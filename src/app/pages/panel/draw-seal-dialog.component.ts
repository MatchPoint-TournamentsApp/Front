import { Component, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';
import { RevealPasswordComponent } from '../../shared/reveal-password.component';
import { TrPipe } from '../../core/tr.pipe';
import { tr } from '../../core/i18n';

/**
 * Candado de los cuadros: poner una contraseña (para que nadie los regenere sin querer) o escribirla para quitarlo.
 * `offer` = se abre solo tras generar: pregunta si se quiere bloquear y deja seguir sin hacerlo.
 */
@Component({
  selector: 'mp-draw-seal-dialog',
  imports: [TrPipe, RevealPasswordComponent],
  host: { '(document:keydown.escape)': 'close.emit(false)' },
  template: `
    <div class="backdrop" (click)="close.emit(false)">
      <form class="modal seal" (click)="$event.stopPropagation()" (submit)="$event.preventDefault(); submit()"
            role="dialog" aria-modal="true" aria-labelledby="seal-title">
        <div class="lock" aria-hidden="true">{{ mode() === 'unlock' ? '🔒' : '🔐' }}</div>
        @if (mode() === 'unlock') {
          <h3 id="seal-title">{{ 'Desbloquear los cuadros' | tr }}</h3>
          <p>{{ 'Escribe la contraseña del candado para poder volver a generar o reprogramar los cuadros.' | tr }}</p>
        } @else {
          <h3 id="seal-title">{{ (offer() ? '¿Quieres bloquear la regeneración de cuadros?' : 'Bloquear los cuadros') | tr }}</h3>
          <p>{{ 'Con el candado puesto nadie podrá regenerar ni reprogramar los cuadros, ni cambiar parejas que los borrarían, sin la contraseña. Podrás seguir moviendo partidos a mano y metiendo resultados.' | tr }}</p>
        }
        <label class="field">
          <span>{{ 'Contraseña' | tr }}</span>
          <span class="pw"><input #pw type="password" [value]="password()" (input)="password.set(pw.value)" autocomplete="new-password" maxlength="72"><mp-reveal [for]="pw" /></span>
        </label>
        @if (mode() === 'lock') {
          <label class="field">
            <span>{{ 'Repite la contraseña' | tr }}</span>
            <span class="pw"><input #pw2 type="password" [value]="repeat()" (input)="repeat.set(pw2.value)" autocomplete="new-password" maxlength="72"><mp-reveal [for]="pw2" /></span>
          </label>
          <p class="hint">{{ 'Guárdala bien: si la olvidas, escríbenos a support@matchzonesports.com.' | tr }}</p>
        }
        @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
        <div class="modal-foot">
          <button type="button" class="btn ghost" (click)="close.emit(false)">{{ (offer() ? 'Ahora no' : 'Cancelar') | tr }}</button>
          <button type="submit" class="btn" [disabled]="busy()">{{ (mode() === 'unlock' ? 'Desbloquear' : 'Bloquear') | tr }}</button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .seal { width: min(440px, 100%); display: flex; flex-direction: column; gap: 12px; }
    .lock { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: var(--night); font-size: 1.2rem; }
    .seal h3 { margin: 0; font-size: 1.2rem; }
    .seal p { margin: 0; color: var(--ink-2); line-height: 1.5; }
    .seal .hint { font-size: .85rem; }
    .field { display: flex; flex-direction: column; gap: 4px; }
    .field > span:first-child { font-size: .85rem; font-weight: 500; }
    .pw { position: relative; display: block; }
    .pw input { width: 100%; padding-right: 44px; }
    .err { color: var(--danger) !important; font-weight: 500; }
  `],
})
export class DrawSealDialogComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  tournamentId = input.required<string>();
  mode = input.required<'lock' | 'unlock'>();
  offer = input(false);
  /** true = el candado ha cambiado (recargar el torneo). */
  close = output<boolean>();

  password = signal('');
  repeat = signal('');
  error = signal('');
  busy = signal(false);
  private pw = viewChild<ElementRef<HTMLInputElement>>('pw');

  constructor() {
    afterNextRender(() => this.pw()?.nativeElement.focus());
  }

  async submit() {
    if (this.busy()) return;
    const p = this.password().trim();
    this.error.set('');
    if (p.length < 4) { this.error.set(tr('La contraseña debe tener al menos 4 caracteres')); return; }
    if (this.mode() === 'lock' && p !== this.repeat().trim()) { this.error.set(tr('Las contraseñas no coinciden')); return; }
    this.busy.set(true);
    try {
      if (this.mode() === 'lock') {
        await this.api.lockDraws(this.tournamentId(), p);
        this.toast.ok(tr('Cuadros bloqueados'));
      } else {
        await this.api.unlockDraws(this.tournamentId(), p);
        this.toast.ok(tr('Cuadros desbloqueados: ya puedes volver a generarlos'));
      }
      this.close.emit(true);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally { this.busy.set(false); }
  }
}
