import { Component, inject, input, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SupabaseService } from '../core/supabase.service';
import { ToastService } from '../core/toast.service';
import { PASSWORD_HINT } from '../core/validation';
import { FORM_KIT } from '../shared/forms';
import { RevealPasswordComponent } from '../shared/reveal-password.component';
import { TrPipe } from '../core/tr.pipe';
import { tr } from '../core/i18n';

@Component({
  selector: 'mp-auth',
  imports: [TrPipe, FormsModule, RouterLink, FORM_KIT, RevealPasswordComponent],
  template: `
    <div class="wrap">
      <form class="panel" #form="ngForm" mpForm (ngSubmit)="submit(form)" novalidate>
        <img class="mark" src="brand/icon-512.png" alt="">
        @if (mode() === 'register') {
          <h2>{{ 'Crea tu cuenta' | tr }}</h2>
          <p class="muted small">{{ 'Con tu cuenta podrás dar de alta tu club y organizar torneos.' | tr }}</p>
          <label class="field"><span>{{ 'Nombre y apellidos' | tr }}</span><input name="name" [(ngModel)]="name" #nameRef="ngModel" required autocomplete="name"><mp-error [control]="nameRef" /></label>
        } @else if (mode() === 'reset') {
          <h2>{{ 'Recuperar contraseña' | tr }}</h2>
          <p class="muted small">{{ 'Te enviaremos un enlace para crear una contraseña nueva.' | tr }}</p>
        } @else {
          <h2>{{ 'Inicia sesión' | tr }}</h2>
        }
        <label class="field"><span>Email</span><input name="email" type="email" [(ngModel)]="email" #emailRef="ngModel" required mpEmail autocomplete="email"><mp-error [control]="emailRef" /></label>
        @if (mode() !== 'reset') {
          <label class="field"><span>{{ 'Contraseña' | tr }}</span>
            <span class="pw"><input #pw name="password" type="password" [(ngModel)]="password" #passRef="ngModel" required [minlength]="mode() === 'register' ? 0 : 6" [mpNewPassword]="mode() === 'register'"
              [autocomplete]="mode() === 'register' ? 'new-password' : 'current-password'"><mp-reveal [for]="pw" /></span>
            @if (mode() === 'register') { <small>{{ hint }}</small> }
            <mp-error [control]="passRef" /></label>
        }
        @if (mode() === 'register') {
          <label class="check accept">
            <input type="checkbox" name="accept" [(ngModel)]="accept" #acceptRef="ngModel" required>
            <span>{{ 'Soy mayor de edad y acepto las' | tr }} <a routerLink="/condiciones" target="_blank">{{ 'condiciones de uso' | tr }}</a> {{ 'y la' | tr }}
              <a routerLink="/privacidad" target="_blank">{{ 'política de privacidad' | tr }}</a>.</span>
          </label>
          <mp-error [control]="acceptRef" [requiredText]="'Para crear la cuenta tienes que aceptar las condiciones y la política de privacidad' | tr" />
        }
        @if (info()) { <div class="notice">{{ info() }}</div> }
        <button class="btn lg ball" type="submit" [disabled]="busy()">
          {{ (mode() === 'register' ? 'Crear cuenta' : mode() === 'reset' ? 'Enviar enlace' : 'Entrar') | tr }}
        </button>
        <div class="alt small">
          @if (mode() === 'login') {
            <button type="button" class="link" (click)="mode.set('reset')">{{ '¿Has olvidado la contraseña?' | tr }}</button>
            <span>{{ '¿No tienes cuenta?' | tr }} <a routerLink="/registro">{{ 'Regístrate' | tr }}</a></span>
          } @else {
            <span>{{ '¿Ya tienes cuenta?' | tr }} <a routerLink="/entrar" (click)="mode.set('login')">{{ 'Inicia sesión' | tr }}</a></span>
          }
        </div>
        <div class="guest">
          <a class="btn ghost" routerLink="/torneos">{{ 'Continuar como invitado' | tr }}</a>
          <span class="tiny muted">{{ 'Consulta cuadros, horarios y resultados, e inscríbete en torneos sin cuenta.' | tr }}</span>
        </div>
      </form>
    </div>
  `,
  styles: [`
    :host { display: block; margin-bottom: -40px; }
    .wrap {
      min-height: calc(100vh - 62px); display: grid; place-items: center; padding: 48px 16px 64px;
      background: radial-gradient(90% 70% at 50% 0%, #142033 0%, var(--night) 65%);
    }
    form { width: min(420px, 100%); display: flex; flex-direction: column; gap: 14px; padding: 34px 30px 28px; border: 0; box-shadow: var(--shadow-lg); }
    .mark { width: 56px; height: 56px; border-radius: 14px; align-self: center; margin-bottom: 4px; box-shadow: 0 0 0 1px rgba(201, 164, 106, .35); }
    h2 { margin: 0; text-align: center; font-weight: 300; font-size: 1.75rem; }
    form > p { margin: 0; text-align: center; }
    .btn.lg { margin-top: 4px; }
    .alt { display: flex; flex-direction: column; gap: 6px; align-items: center; }
    .link { background: none; border: 0; color: var(--court-2); cursor: pointer; font: inherit; text-decoration: underline; text-underline-offset: 3px; }
    .accept { align-items: flex-start; font-weight: 400; font-size: .88rem; color: var(--ink-2); }
    .accept input { margin-top: 2px; flex: none; }
    .guest { border-top: 1px solid var(--rule-2); padding-top: 16px; margin-top: 4px; display: flex; flex-direction: column; gap: 8px; text-align: center; }
  `],
})
export class AuthPage {
  hint = PASSWORD_HINT;
  private supa = inject(SupabaseService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  mode = signal<'login' | 'register' | 'reset'>(this.route.snapshot.data['mode'] ?? 'login');
  next = input<string>();
  name = ''; email = ''; password = '';
  accept = false;
  busy = signal(false);
  info = signal('');

  async submit(form: NgForm) {
    if (form.invalid) return;
    this.busy.set(true);
    this.info.set('');
    try {
      if (this.mode() === 'reset') {
        await this.supa.resetPassword(this.email);
        this.info.set(tr('Si el email existe, recibirás un enlace en unos minutos.'));
      } else if (this.mode() === 'register') {
        if (!this.name.trim()) throw new Error(tr('Indica tu nombre'));
        const logged = await this.supa.signUp(this.email, this.password, this.name.trim());
        if (logged) this.router.navigateByUrl('/panel');
        else this.info.set(tr('Te hemos enviado un email para confirmar la cuenta. Ábrelo y después inicia sesión.'));
      } else {
        await this.supa.signIn(this.email, this.password);
        this.router.navigateByUrl(this.next() || '/panel');
      }
    } catch (e) { this.toast.error(e); }
    finally { this.busy.set(false); }
  }
}
