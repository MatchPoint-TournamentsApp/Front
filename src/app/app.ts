import { Component, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AccountService } from './core/account.service';
import { SupabaseService } from './core/supabase.service';
import { StatsService } from './core/stats.service';
import { ToastService } from './core/toast.service';
import { ConfirmDialogComponent } from './shared/confirm-dialog.component';
import { LogoComponent } from './shared/logo.component';
import { LangSwitchComponent } from './shared/lang-switch.component';
import { TrPipe } from './core/tr.pipe';

@Component({
  selector: 'app-root',
  imports: [TrPipe, LangSwitchComponent, RouterOutlet, RouterLink, RouterLinkActive, LogoComponent, ConfirmDialogComponent],
  template: `
    <header class="top on-dark">
      <div class="bar">
        <a routerLink="/" class="brand" [attr.aria-label]="'MatchZone, inicio' | tr"><mp-logo [size]="34" [inverse]="true" /></a>
        <button class="burger" type="button" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()" aria-controls="mp-nav" [attr.aria-label]="'Menú' | tr">
          <span></span><span></span>
        </button>
        <nav id="mp-nav" [class.open]="menu()">
          <a routerLink="/torneos" routerLinkActive="on">{{ 'Torneos' | tr }}</a>
          <a routerLink="/quienes-somos" routerLinkActive="on">{{ 'Quiénes somos' | tr }}</a>
          <a routerLink="/contacto" routerLinkActive="on">{{ 'Contacto' | tr }}</a>
          @if (supa.loggedIn()) {
            <a routerLink="/panel" routerLinkActive="on">{{ 'Mi club' | tr }}</a>
            @if (account.isAdmin()) { <a routerLink="/admin" routerLinkActive="on">Administración</a> }
            <button class="btn ghost sm" (click)="logout()">{{ 'Salir' | tr }}</button>
          } @else {
            <a routerLink="/entrar" routerLinkActive="on">{{ 'Entrar' | tr }}</a>
            <a routerLink="/registro" class="btn ball sm">{{ 'Crear cuenta' | tr }}</a>
          }
        </nav>
      </div>
      <hr class="gold-rule">
    </header>
    @if (!supa.configured) {
      <div class="config">Configura la URL y la clave de Supabase en <code>src/environments/environment.ts</code> para activar el registro y el inicio de sesión.</div>
    }
    @if (account.blocked()) {
      <div class="blocked" role="alert">
        <b>{{ 'Tu cuenta está bloqueada.' | tr }}</b>
        @if (account.profile()?.blockedReason; as r) { <span>{{ 'Motivo: {r}.' | tr: { r } }}</span> }
        <span>{{ 'Puedes seguir viendo los torneos públicos. Si crees que es un error, contacta con MatchZone.' | tr }}</span>
      </div>
    }
    <main><router-outlet /></main>
    <footer class="foot on-dark">
      <div class="inner">
        <mp-logo [size]="40" [inverse]="true" />
        <nav>
          <a routerLink="/torneos">{{ 'Torneos' | tr }}</a>
          <a [routerLink]="supa.loggedIn() ? '/panel' : '/registro'">{{ 'Organizar un torneo' | tr }}</a>
          <a routerLink="/quienes-somos">{{ 'Quiénes somos' | tr }}</a>
          <a routerLink="/contacto">{{ 'Contacto' | tr }}</a>
        </nav>
        <span class="copy">© {{ year }} MatchZone</span>
      </div>
      <div class="legal">
        <a routerLink="/aviso-legal">{{ 'Aviso legal' | tr }}</a>
        <a routerLink="/privacidad">{{ 'Privacidad' | tr }}</a>
        <a routerLink="/condiciones">{{ 'Condiciones de uso' | tr }}</a>
        <mp-lang-switch class="lang" />
      </div>
    </footer>
    <mp-confirm-dialog />
    <div class="toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) { <div class="toast" [class.error]="t.kind === 'error'" [class.ok]="t.kind === 'ok'">{{ t.text }}</div> }
    </div>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; min-height: 100vh; }
    main { flex: 1; }
    .top { background: rgba(10, 17, 26, .96); backdrop-filter: blur(8px); position: sticky; top: 0; z-index: 50; }
    .bar { max-width: var(--page-max); margin: 0 auto; padding: 12px var(--gutter); display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .brand { text-decoration: none; display: inline-flex; }
    nav { display: flex; align-items: center; gap: 26px; }
    nav a:not(.btn) { color: var(--cream-2); text-decoration: none; font-size: .92rem; letter-spacing: .04em; position: relative; padding: 4px 0; transition: color .2s; }
    nav a:not(.btn)::after { content: ''; position: absolute; left: 0; right: 0; bottom: -2px; height: 1px; background: var(--gold); transform: scaleX(0); transition: transform .25s var(--ease); }
    nav a:not(.btn):hover, nav a.on { color: var(--cream); }
    nav a.on::after, nav a:not(.btn):hover::after { transform: scaleX(1); }
    .burger { display: none; width: 40px; height: 40px; border: 1px solid var(--night-3); border-radius: 999px; background: none; cursor: pointer; flex-direction: column; justify-content: center; align-items: center; gap: 6px; }
    .burger span { display: block; width: 16px; height: 1px; background: var(--cream); transition: transform .2s; }
    .burger[aria-expanded=true] span:first-child { transform: translateY(3.5px) rotate(45deg); }
    .burger[aria-expanded=true] span:last-child { transform: translateY(-3.5px) rotate(-45deg); }
    @media (max-width: 680px) {
      .bar { flex-wrap: wrap; }
      .burger { display: inline-flex; }
      nav { display: none; width: 100%; flex-direction: column; align-items: stretch; gap: 4px; padding: 8px 0 6px; }
      nav.open { display: flex; }
      nav a:not(.btn) { padding: 12px 2px; border-top: 1px solid var(--night-3); }
      nav a:not(.btn)::after { display: none; }
      nav .btn { margin-top: 10px; height: 44px; }
    }
    .blocked { background: var(--danger-bg); color: var(--danger); border-bottom: 1px solid #f1cdc5; padding: 10px 20px; font-size: .9rem; display: flex; flex-wrap: wrap; gap: 4px 8px; justify-content: center; text-align: center; }
    .config { background: var(--warn-bg); color: #6e4a12; text-align: center; padding: 8px 16px; font-size: .88rem; }
    .foot { background: var(--night); color: var(--cream-2); margin-top: 40px; border-top: 1px solid var(--night-3); }
    .foot .inner { max-width: var(--page-max); margin: 0 auto; padding: 36px var(--gutter); display: flex; align-items: center; gap: 28px; flex-wrap: wrap; }
    .foot nav { gap: 10px 22px; flex: 1; justify-content: center; flex-wrap: wrap; }
    .foot nav a { white-space: nowrap; }
    .copy { font-size: .8rem; letter-spacing: .08em; }
    .legal { max-width: var(--page-max); margin: 0 auto; padding: 14px var(--gutter) 22px; border-top: 1px solid var(--night-3); display: flex; flex-wrap: wrap; gap: 6px 22px; }
    .legal a { color: var(--cream-2); font-size: .78rem; letter-spacing: .04em; text-decoration: none; opacity: .8; }
    .legal a:hover { color: var(--cream); opacity: 1; }
    .legal .lang { margin-left: auto; margin-top: -4px; }
    @media (max-width: 680px) {
      .foot .inner { flex-direction: column; align-items: flex-start; }
      .foot nav { display: flex; flex-direction: row; width: auto; padding: 0; justify-content: flex-start; }
      .foot nav a:not(.btn) { border: 0; padding: 4px 0; }
    }
  `],
})
export class App {
  supa = inject(SupabaseService);
  account = inject(AccountService);
  toast = inject(ToastService);
  private router = inject(Router);
  menu = signal(false);
  year = new Date().getFullYear();

  constructor() {
    this.router.events.subscribe(e => { if (e instanceof NavigationEnd) this.menu.set(false); });
    inject(StatsService).start();
    // Enlace de "recuperar contraseña": si Supabase devuelve a otra página (p. ej. la portada), llevar a la de la contraseña nueva
    effect(() => {
      if (this.supa.recovery() && !location.pathname.startsWith('/nueva-contrasena')) this.router.navigateByUrl('/nueva-contrasena');
    });
  }

  async logout() {
    await this.supa.signOut();
    this.router.navigateByUrl('/');
  }
}
