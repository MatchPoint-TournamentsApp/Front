import { Component } from '@angular/core';
import { lang, LANG_NAME, LANGS, Lang, setLang } from '../core/i18n';

/** Selector de idioma discreto («ES · EN · PT · CA»). Cambiar recarga la página. */
@Component({
  selector: 'mp-lang-switch',
  template: `
    <div class="langs" role="group" aria-label="Idioma · Language">
      @for (l of langs; track l) {
        <button type="button" [class.on]="l === current" [attr.aria-pressed]="l === current" [attr.lang]="l"
                [title]="names[l]" (click)="pick(l)">{{ l.toUpperCase() }}</button>
      }
    </div>
  `,
  styles: [`
    .langs { display: inline-flex; align-items: center; gap: 2px; }
    button { background: none; border: 0; color: var(--cream-2); font: inherit; font-size: .78rem; letter-spacing: .08em;
             padding: 4px 6px; cursor: pointer; opacity: .75; border-radius: 4px; }
    button:hover { opacity: 1; color: var(--cream); }
    button.on { color: var(--gold); opacity: 1; font-weight: 600; cursor: default; }
    button + button::before { content: none; }
  `],
})
export class LangSwitchComponent {
  langs = LANGS;
  names = LANG_NAME;
  current = lang();
  pick(l: Lang) { if (l !== this.current) setLang(l); }
}
