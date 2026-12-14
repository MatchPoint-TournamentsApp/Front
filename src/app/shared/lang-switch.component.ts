import { Component, ElementRef, inject, input, signal } from '@angular/core';
import { lang, LANG_NAME, LANGS, Lang, setLang } from '../core/i18n';

/** Bandera pequeña dibujada en SVG (los emojis de bandera no se ven en Windows). */
@Component({
  selector: 'mp-flag',
  template: `
    <svg viewBox="0 0 30 20" width="22" height="15" aria-hidden="true" focusable="false">
      @switch (code()) {
        @case ('es') {
          <rect width="30" height="20" fill="#AA151B" /><rect y="5" width="30" height="10" fill="#F1BF00" />
        }
        @case ('en') {
          <rect width="30" height="20" fill="#012169" />
          <path d="M0,0 L30,20 M30,0 L0,20" stroke="#fff" stroke-width="4" />
          <path d="M0,0 L30,20 M30,0 L0,20" stroke="#C8102E" stroke-width="1.6" />
          <path d="M15,0 V20 M0,10 H30" stroke="#fff" stroke-width="6" />
          <path d="M15,0 V20 M0,10 H30" stroke="#C8102E" stroke-width="3.4" />
        }
        @case ('pt') {
          <rect width="30" height="20" fill="#DA291C" /><rect width="12" height="20" fill="#046A38" />
          <circle cx="12" cy="10" r="4.2" fill="none" stroke="#FFE900" stroke-width="1.4" />
          <path d="M10.2,7.6 H13.8 V11 Q12,13.2 10.2,11 Z" fill="#fff" stroke="#DA291C" stroke-width=".6" />
        }
        @case ('ca') {
          <rect width="30" height="20" fill="#FCDD09" />
          @for (y of stripes; track y) { <rect [attr.y]="y" width="30" height="2.22" fill="#DA121A" /> }
        }
      }
    </svg>
  `,
  styles: [`:host { display: inline-flex; } svg { display: block; border-radius: 2px; box-shadow: 0 0 0 1px rgba(255,255,255,.18); }`],
})
export class FlagComponent {
  code = input.required<Lang>();
  /** Senyera: nueve franjas, las cuatro rojas. */
  stripes = [2.22, 6.67, 11.11, 15.56];
}

/** Selector de idioma: desplegable con bandera en la cabecera. Cambiar recarga la página. */
@Component({
  selector: 'mp-lang-switch',
  imports: [FlagComponent],
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'open.set(false)' },
  template: `
    <button type="button" class="current" (click)="open.set(!open())" [attr.aria-expanded]="open()" aria-haspopup="listbox"
            [attr.aria-label]="'Idioma · Language: ' + names[current]">
      <mp-flag [code]="current" /><span class="code">{{ current.toUpperCase() }}</span><span class="chev" aria-hidden="true">▾</span>
    </button>
    @if (open()) {
      <ul class="menu" role="listbox" aria-label="Idioma · Language">
        @for (l of langs; track l) {
          <li role="option" [attr.aria-selected]="l === current">
            <button type="button" [class.on]="l === current" [attr.lang]="l" (click)="pick(l)">
              <mp-flag [code]="l" /><span>{{ names[l] }}</span>
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: [`
    :host { position: relative; display: inline-flex; }
    .current { display: inline-flex; align-items: center; gap: 7px; background: none; border: 1px solid var(--night-3); border-radius: 999px;
               color: var(--cream-2); font: inherit; font-size: .8rem; letter-spacing: .08em; padding: 5px 10px 5px 8px; cursor: pointer; }
    .current:hover, .current[aria-expanded=true] { color: var(--cream); border-color: var(--gold); }
    .chev { font-size: .7rem; opacity: .8; }
    .menu { position: absolute; top: calc(100% + 8px); right: 0; min-width: 160px; margin: 0; padding: 6px; list-style: none; z-index: 60;
            background: var(--night); border: 1px solid var(--night-3); border-radius: 10px; box-shadow: 0 12px 30px rgba(0,0,0,.35); }
    .menu button { display: flex; align-items: center; gap: 10px; width: 100%; background: none; border: 0; border-radius: 6px;
                   color: var(--cream-2); font: inherit; font-size: .9rem; padding: 8px 10px; cursor: pointer; text-align: left; }
    .menu button:hover { background: rgba(255,255,255,.06); color: var(--cream); }
    .menu button.on { color: var(--gold); font-weight: 600; }
    @media (max-width: 680px) {
      :host { flex-direction: column; align-items: flex-start; padding-top: 10px; }
      .menu { position: static; margin-top: 6px; box-shadow: none; width: 100%; }
    }
  `],
})
export class LangSwitchComponent {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  langs = LANGS;
  names = LANG_NAME;
  current = lang();
  open = signal(false);
  pick(l: Lang) { this.open.set(false); if (l !== this.current) setLang(l); }
  outside(e: Event) { if (this.open() && !this.host.nativeElement.contains(e.target as Node)) this.open.set(false); }
}
