import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SupabaseService } from '../core/supabase.service';
import { SuggestionDialogComponent } from '../shared/suggestion-dialog.component';
import { TrPipe } from '../core/tr.pipe';

/** Portada: solo la marca, un eslogan y los accesos principales. */
@Component({
  selector: 'mp-home',
  imports: [TrPipe, RouterLink, SuggestionDialogComponent],
  template: `
    <section class="hero on-dark">
      <div class="inner">
        <img class="mark" src="brand/mark-800.png" alt="">
        <h1><span>Matchzon<span class="last">e</span></span><span class="app">sports</span></h1>
        <hr>
        <p class="slogan">{{ 'Donde empieza la competición' | tr }}</p>
        <p class="lead">{{ 'Cuadros, horarios y resultados en un solo lugar.' | tr }}</p>
        <div class="cta">
          <a class="btn lg ball" routerLink="/torneos">{{ 'Ver torneos' | tr }}</a>
          @if (supa.loggedIn()) { <a class="btn lg ghost" routerLink="/panel">{{ 'Mi club' | tr }}</a> }
          @else { <a class="btn lg ghost" routerLink="/entrar">{{ 'Acceder' | tr }}</a> }
        </div>
        <button class="improve" type="button" (click)="suggest.set(true)">{{ '¿Nos ayudas a mejorar?' | tr }} <span>{{ 'Cuéntanos tu idea →' | tr }}</span></button>
      </div>
    </section>
    @if (suggest()) { <mp-suggestion-dialog (closed)="suggest.set(false)" /> }
  `,
  styles: [`
    :host { display: block; margin-bottom: -40px; }
    .hero {
      min-height: calc(100vh - 62px); display: grid; place-items: center; text-align: center;
      background: radial-gradient(70% 60% at 50% 38%, #142033 0%, var(--night) 70%); color: var(--cream);
    }
    .inner { padding: 48px 20px 64px; display: flex; flex-direction: column; align-items: center; }
    /* "lighten": el fondo oscuro de la imagen desaparece sobre la noche y queda solo el dorado */
    .mark { width: min(240px, 52vw); aspect-ratio: 1; mix-blend-mode: lighten; margin-bottom: 8px; }
    h1 {
      margin: 0; color: var(--cream); font-weight: 300; text-transform: uppercase;
      font-size: clamp(2rem, 6vw, 3.4rem); letter-spacing: .32em; margin-right: -.32em; line-height: 1;
    }
    /* «sports» pequeño al final, bajo el nombre (dominio matchzonesports.com) */
    h1 { display: flex; flex-direction: column; margin-right: 0; }
    h1 .last { letter-spacing: 0; }
    h1 .app { align-self: flex-end; margin: .5em -.4em 0 0; font-size: max(10px, .26em); font-weight: 500; letter-spacing: .4em; color: var(--gold); }
    hr { width: min(320px, 70%); height: 1px; border: 0; margin: 22px 0 18px; background: linear-gradient(90deg, transparent, var(--gold), transparent); }
    .slogan { margin: 22px 0 0; font-size: clamp(1.25rem, 3vw, 1.6rem); font-weight: 300; font-style: italic; letter-spacing: .02em; color: var(--gold); }
    .lead { margin: 12px 0 34px; font-size: 1.1rem; font-weight: 300; color: var(--cream-2); max-width: 40ch; }
    .improve { margin-top: 34px; background: none; border: 0; padding: 6px 4px; cursor: pointer; font: 400 .92rem var(--body); color: var(--cream-2); }
    .improve span { color: var(--gold); border-bottom: 1px solid rgba(201, 164, 106, .4); margin-left: 4px; transition: border-color .2s; }
    .improve:hover span { border-color: var(--gold); }
    .cta { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
    @media (max-width: 420px) { .cta { flex-direction: column; width: 100%; } .cta .btn { width: 100%; } }
  `],
})
export class HomePage {
  supa = inject(SupabaseService);
  /** Ventana «¿Nos ayudas a mejorar?» abierta. */
  suggest = signal(false);
}
