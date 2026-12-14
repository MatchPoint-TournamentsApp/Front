import { Component, Directive, ElementRef, OnDestroy, OnInit, inject, input, output } from '@angular/core';
import { Sponsor } from '../core/models';
import { AssetPipe } from '../core/asset-url';
import { StatsService } from '../core/stats.service';
import { TrPipe } from '../core/tr.pipe';

/** Tiempo que un logo tiene que estar en pantalla (al menos a la mitad) para contar como visto. */
const SEEN_MS = 1000;

/** Avisa una sola vez cuando el elemento lleva {@link SEEN_MS} visible en pantalla. */
@Directive({ selector: '[mpSeen]' })
export class SeenDirective implements OnInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  mpSeen = output<void>();
  private observer?: IntersectionObserver;
  private timer?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    if (typeof IntersectionObserver === 'undefined') return;
    this.observer = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && document.visibilityState === 'visible') {
        this.timer ??= setTimeout(() => { this.mpSeen.emit(); this.ngOnDestroy(); }, SEEN_MS);
      } else {
        clearTimeout(this.timer);
        this.timer = undefined;
      }
    }, { threshold: 0.5 });
    this.observer.observe(this.el.nativeElement);
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
    this.observer?.disconnect();
    this.observer = undefined;
  }
}

@Component({
  selector: 'mp-sponsor-strip',
  imports: [TrPipe, AssetPipe, SeenDirective],
  template: `
    @if (sponsors().length) {
      <section class="strip">
        <span class="eyebrow">{{ 'Con el apoyo de' | tr }}</span>
        <div class="logos">
          @for (s of sponsors(); track s.id) {
            <a [href]="s.website || null" target="_blank" rel="noopener" [class.main]="s.tier === 'PRINCIPAL'" [title]="s.name"
               (mpSeen)="stats.sponsorImpression(s.id)" (click)="s.website && stats.sponsorClick(s.id)">
              @if (s.logoUrl) { <img [src]="s.logoUrl | asset" [alt]="s.name"> } @else { <span>{{ s.name }}</span> }
            </a>
          }
        </div>
      </section>
    }
  `,
  styles: [`
    .strip { margin-top: 48px; padding-top: 26px; border-top: 1px solid var(--rule); }
    .logos { display: flex; flex-wrap: wrap; gap: 32px; align-items: center; margin-top: 18px; }
    a { display: inline-flex; color: var(--ink-2); text-decoration: none; font: 400 1.05rem var(--body); letter-spacing: .14em; text-transform: uppercase; transition: opacity .2s, filter .2s; }
    a:hover { opacity: 1; filter: none; }
    img { height: 46px; max-width: 160px; object-fit: contain; filter: grayscale(.25); opacity: .9; }
    a:hover img { filter: none; opacity: 1; }
    a.main img { height: 64px; max-width: 220px; }
    a.main span { font-size: 1.5rem; color: var(--ink); }
  `],
})
export class SponsorStripComponent {
  stats = inject(StatsService);
  sponsors = input.required<Sponsor[]>();
}
