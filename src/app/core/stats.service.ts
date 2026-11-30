import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { SupabaseService } from './supabase.service';
import { externalSource, isPrivate } from './stats-paths';

/** Pestañas de la página pública de un torneo. */
export type TournamentSection = 'draws' | 'schedule' | 'rules' | 'signup';

/**
 * Estadísticas anónimas de la web pública (sin cookies ni nada guardado en el navegador): páginas vistas,
 * pestañas de los torneos y logos de patrocinadores vistos o pulsados. No se envía nada desde el panel del club
 * ni desde /admin, ni cuando hay sesión iniciada (el club mirando su propio torneo no es público), ni en local.
 */
@Injectable({ providedIn: 'root' })
export class StatsService {
  private supa = inject(SupabaseService);
  private router = inject(Router);
  private previous: string | null = null;
  private started = false;

  /** Se llama una vez desde la raíz de la aplicación. */
  start() {
    if (this.started) return;
    this.started = true;
    this.router.events.subscribe(e => {
      if (!(e instanceof NavigationEnd)) return;
      const path = e.urlAfterRedirects.split(/[?#]/)[0] || '/';
      // ?qr=1: llega escaneando el cartel del torneo en el club
      const fromQr = /[?&]qr=/.test(e.urlAfterRedirects);
      const source = fromQr ? 'qr' : this.previous === null ? externalSource() : 'interno:' + this.previous;
      if (this.previous === path) return;               // misma página (cambio de parámetros)
      this.previous = path;
      if (isPrivate(path)) return;
      const section = path.startsWith('/t/') ? 'draws' : null;
      this.send('/public/stats/views', { path, section, tab: false, source });
    });
  }

  /** Cambio de pestaña en la página pública de un torneo. */
  tab(section: TournamentSection) {
    if (this.previous?.startsWith('/t/')) this.send('/public/stats/views', { path: this.previous, section, tab: true, source: null });
  }

  sponsorImpression(sponsorId: string) { this.send('/public/stats/sponsors', { sponsorId, kind: 'IMPRESSION' }); }
  sponsorClick(sponsorId: string) { this.send('/public/stats/sponsors', { sponsorId, kind: 'CLICK' }); }

  private async send(url: string, body: unknown) {
    if (isLocal()) return;
    try {
      // Esperar a saber si hay sesión (al cargar la página se recupera en segundo plano)
      for (let i = 0; i < 100 && !this.supa.ready(); i++) await new Promise(r => setTimeout(r, 50));
      if (this.supa.loggedIn()) return;
      // keepalive: llega aunque se cierre la página o se salga a la web del patrocinador
      await fetch(environment.apiUrl + url, {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
    } catch { /* las estadísticas nunca molestan al visitante */ }
  }
}

/** En local no se cuenta (la vista previa usa la API real), salvo para probarlo: sessionStorage['mp-stats'] = 'on'. */
function isLocal() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return false;
  try { return sessionStorage.getItem('mp-stats') !== 'on'; } catch { return true; }
}
