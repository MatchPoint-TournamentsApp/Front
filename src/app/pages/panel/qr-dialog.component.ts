import { Component, ElementRef, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { Club, Tournament } from '../../core/models';
import { range } from '../../core/format';
import { AssetPipe } from '../../core/asset-url';
import { ToastService } from '../../core/toast.service';
import { LogoComponent } from '../../shared/logo.component';
import { exportToPdf, exportToPng } from '../../shared/pdf';

/** Dirección que abre el QR: la página pública del torneo, marcada para contar en Estadísticas «Desde el código QR». */
export function qrUrl(origin: string, slug: string) { return `${origin}/t/${slug}?qr=1`; }

/**
 * Código QR del torneo para poner en el club: lleva a la página pública con los cuadros, horarios y resultados.
 * Cartel listo para imprimir (PDF A4 o PNG) o solo el QR. Solo para el organizador y con los cuadros generados.
 */
@Component({
  selector: 'mp-qr-dialog',
  imports: [LogoComponent, AssetPipe],
  template: `
    <div class="backdrop" (click)="closed.emit()">
      <div class="modal qr" (click)="$event.stopPropagation()" role="dialog" aria-modal="true" aria-labelledby="qr-title">
        <div class="modal-head">
          <div>
            <h3 id="qr-title">Código QR del torneo</h3>
            <p class="small muted" style="margin:4px 0 0">Imprímelo y ponlo en el club: al escanearlo se abren los cuadros, horarios y resultados.</p>
          </div>
          <button class="icon-btn" (click)="closed.emit()" aria-label="Cerrar">✕</button>
        </div>

        @if (problem(); as p) { <div class="notice warn">{{ p }}</div> }

        <div class="preview">
          <article class="sheet" #sheet [style.--accent]="t().primaryColor || null">
            <header>
              @if (club()?.logoUrl) { <img class="club-logo" [src]="club()!.logoUrl! | asset" [alt]="club()!.name" crossorigin="anonymous"> }
              <span class="club">{{ club()?.name }}</span>
            </header>
            <h1>{{ t().name }}</h1>
            <p class="dates">{{ dates() }}</p>
            <div class="code">
              @if (dataUrl()) { <img [src]="dataUrl()" alt="Código QR de la página del torneo"> } @else { <div class="ph">Generando…</div> }
            </div>
            <p class="call">Escanea para ver<br><b>cuadros, horarios y resultados</b></p>
            <p class="url">{{ shortUrl() }}</p>
            <footer><mp-logo [size]="30" /></footer>
          </article>
        </div>

        <div class="modal-foot">
          <button class="btn ghost" (click)="closed.emit()">Cerrar</button>
          <button class="btn ghost" (click)="downloadCode()" [disabled]="busy() || !dataUrl()">Solo el QR (PNG)</button>
          <button class="btn ghost" (click)="download('png')" [disabled]="busy() || !dataUrl()">Cartel (imagen)</button>
          <button class="btn" (click)="download('pdf')" [disabled]="busy() || !dataUrl()">{{ busy() ? 'Preparando…' : 'Cartel (PDF A4)' }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .qr { width: min(660px, 100%); }
    .notice { margin-bottom: 12px; }
    .preview { overflow: auto; border: 1px solid var(--rule); border-radius: var(--r-lg); background: var(--rule-2); padding: 12px; max-height: 64vh; }
    /* Ancho fijo y proporción A4: así el PDF sale igual en cualquier pantalla */
    .sheet { --accent: var(--night); width: 520px; min-height: 735px; margin: 0 auto; background: #fff; color: var(--ink);
      padding: 40px 44px 30px; display: flex; flex-direction: column; align-items: center; text-align: center; font-family: var(--body);
      border-top: 10px solid var(--accent); }
    header { display: flex; align-items: center; gap: 12px; min-height: 48px; }
    .club-logo { height: 48px; max-width: 140px; object-fit: contain; }
    .club { font-size: .9rem; letter-spacing: .16em; text-transform: uppercase; color: var(--ink-2); }
    h1 { font-size: 1.9rem; line-height: 1.15; margin: 22px 0 6px; overflow-wrap: anywhere; }
    .dates { margin: 0; color: var(--ink-2); }
    .code { margin: 26px 0 18px; padding: 14px; border: 2px solid var(--accent); border-radius: 18px; }
    .code img, .ph { width: 300px; height: 300px; display: block; }
    .ph { display: grid; place-items: center; color: var(--ink-2); }
    .call { font-size: 1.2rem; line-height: 1.4; margin: 0; }
    .call b { font-weight: 600; }
    .url { margin: 10px 0 0; font-size: .8rem; color: var(--ink-2); letter-spacing: .02em; overflow-wrap: anywhere; }
    footer { margin-top: auto; padding-top: 24px; }
  `],
})
export class QrDialogComponent {
  private toast = inject(ToastService);
  t = input.required<Tournament>();
  club = input<Club | null>(null);
  closed = output<void>();
  sheet = viewChild.required<ElementRef<HTMLElement>>('sheet');

  busy = signal(false);
  dataUrl = signal('');
  url = computed(() => qrUrl(location.origin, this.t().slug));
  /** Lo que se ve impreso, sin el «?qr=1» ni el https:// (más corto de teclear si alguien no puede escanear). */
  shortUrl = computed(() => `${location.host}/t/${this.t().slug}`);
  dates = computed(() => range(this.t().startDate, this.t().endDate));

  /** Si la página pública no se puede ver, el QR llevaría a «Torneo no disponible». */
  problem = computed(() => {
    if (!this.t().publicVisible) return 'El torneo está oculto: quien escanee el QR verá «Torneo no disponible». Hazlo público en Ajustes.';
    if (this.club() && this.club()!.verificationStatus !== 'VERIFIED')
      return 'Tu club aún no está verificado: la página pública no se verá hasta que lo esté.';
    return '';
  });

  constructor() {
    effect(() => {
      const url = this.url();
      this.code(url, 900).then(d => this.dataUrl.set(d)).catch(e => this.toast.error(e));
    });
  }

  /** PNG del QR (la librería se carga solo al abrir esta ventana). Nivel de corrección M: aguanta algo de suciedad o brillo. */
  private async code(url: string, width: number) {
    // qrcode es CommonJS: al compilar para producción sus funciones quedan en «default» (si no, «i is not a function»)
    const mod = await import('qrcode');
    const qr = ((mod as unknown as { default?: typeof mod }).default ?? mod);
    return qr.toDataURL(url,{ errorCorrectionLevel: 'M', margin: 2, width, color: { dark: '#0a111a', light: '#ffffff' } });
  }

  async download(kind: 'pdf' | 'png') {
    this.busy.set(true);
    try {
      const name = `qr-${this.t().slug}`;
      if (kind === 'pdf') await exportToPdf(this.sheet().nativeElement, `${name}.pdf`);
      else await exportToPng(this.sheet().nativeElement, `${name}.png`);
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }

  /** Solo el código, grande, para meterlo en un cartel propio o en redes. */
  async downloadCode() {
    try {
      const a = document.createElement('a');
      a.href = await this.code(this.url(), 2048);
      a.download = `qr-${this.t().slug}.png`;
      a.click();
    } catch (e) { this.toast.error(e); }
  }
}
