import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isPending, LEGAL } from '../core/legal';
import { SupabaseService } from '../core/supabase.service';
import { FillComponent } from './legal.page';
import { TrPipe } from '../core/tr.pipe';
import { tr } from '../core/i18n';

/** Quiénes somos: qué es MatchZone, misión, visión, valores, manuales y datos del titular. */
@Component({
  selector: 'mp-about',
  imports: [TrPipe, RouterLink, FillComponent],
  template: `
    <header class="band on-dark">
      <div class="inner">
        <span class="eyebrow">{{ 'Quiénes somos' | tr }}</span>
        <h1>{{ 'Torneos deportivos,' | tr }}<br>{{ 'bien organizados' | tr }}</h1>
        <p class="lead">{{ '{b} es la herramienta con la que los clubes organizan sus torneos deportivos, empezando por el pádel: inscripciones, cuadros, horarios y resultados en un solo sitio, y una página pública para que los jugadores lo sigan todo desde el móvil.' | tr: { b: L.brand } }}</p>
      </div>
      <hr class="gold-rule">
    </header>

    <div class="page about">
      <section class="pair">
        <article class="card">
          <span class="eyebrow">{{ 'Misión' | tr }}</span>
          <h2>{{ 'Que organizar un torneo sea sencillo' | tr }}</h2>
          <p>{{ 'Ayudamos a los clubes a montar sus torneos sin hojas de cálculo ni horas cuadrando horarios a mano, respetando siempre la disponibilidad de cada pareja, para que el organizador dedique su tiempo al club y los jugadores a jugar.' | tr }}</p>
        </article>
        <article class="card">
          <span class="eyebrow">{{ 'Visión' | tr }}</span>
          <h2>{{ 'La referencia de los clubes deportivos' | tr }}</h2>
          <p>{{ 'Queremos ser la herramienta de referencia para organizar torneos deportivos: empezando por el pádel, primero en España y después en Europa, con una experiencia igual de clara para el club que organiza y para el jugador que se inscribe.' | tr }}</p>
        </article>
      </section>

      <section>
        <span class="eyebrow">{{ 'Valores' | tr }}</span>
        <h2 class="sec">{{ 'Lo que nos guía' | tr }}</h2>
        <div class="values">
          @for (v of values; track v.t) {
            <article class="value">
              <span class="n num">{{ $index + 1 }}</span>
              <h3>{{ v.t }}</h3>
              <p>{{ v.d }}</p>
            </article>
          }
        </div>
      </section>

      <section>
        <span class="eyebrow">{{ 'Qué hacemos' | tr }}</span>
        <h2 class="sec">{{ 'Todo el torneo en una sola herramienta' | tr }}</h2>
        <ul class="features">
          @for (f of features; track f.t) {
            <li><b>{{ f.t }}</b><span>{{ f.d }}</span></li>
          }
        </ul>
      </section>

      <section class="split">
        <div>
          <span class="eyebrow">{{ 'Manuales' | tr }}</span>
          <h2 class="sec">{{ 'Recursos para clubes' | tr }}</h2>
          <p class="muted">{{ 'Guía paso a paso para organizar un torneo con {b}: crear el club y el torneo, inscribir parejas, generar los cuadros, gestionar el día de juego y publicar resultados.' | tr: { b: L.brand } }}</p>
        </div>
        <a class="doc" href="docs/MatchZone-Manual-del-club.pdf" target="_blank" rel="noopener" download>
          <span class="ico" aria-hidden="true">PDF</span>
          <span><b>{{ 'Manual del club' | tr }}</b><small>{{ 'Guía completa · PDF' | tr }}</small></span>
          <span class="go" aria-hidden="true">↓</span>
        </a>
      </section>

      <section class="founder">
        <img src="brand/fundador.jpg" width="640" height="640" loading="lazy" [alt]="'Foto de {n}' | tr: { n: L.titular }">
        <div>
          <span class="eyebrow">{{ 'Sobre mí' | tr }}</span>
          <h2 class="sec">{{ 'La persona detrás de {b}' | tr: { b: L.brand } }}</h2>
          <p class="name"><b>{{ L.titular }}</b><span>{{ 'Fundador y desarrollador de MatchZone Sports' | tr }}</span></p>
          <p>{{ '{b} nació en Mérida al ver de cerca todo el trabajo que hay detrás de un torneo: inscripciones en hojas de cálculo, horarios cuadrados a mano y cambios de última hora que obligan a empezar de nuevo.' | tr: { b: L.brand } }}</p>
          <p>{{ 'Es un proyecto independiente: no hay una gran empresa detrás, sino una persona que diseña y programa la herramienta, la prueba en torneos reales y la mejora con lo que piden los clubes y los jugadores.' | tr }}</p>
          <p>{{ 'Si tienes una idea o algo no funciona como esperas, escríbeme: leo todos los mensajes.' | tr }}</p>
          <div class="row">
            <a class="btn ghost sm" href="https://www.linkedin.com/in/cristo-macias-izaguirre-a985a0176/" target="_blank" rel="noopener">LinkedIn ↗</a>
            <a class="btn ghost sm" routerLink="/contacto">{{ 'Escríbeme' | tr }}</a>
          </div>
        </div>
      </section>

      <section class="split">
        <div>
          <span class="eyebrow">{{ 'Datos' | tr }}</span>
          <h2 class="sec">{{ 'Datos del titular' | tr }}</h2>
          <p class="muted who">{{ '{b} está diseñada y desarrollada por {t}, en Mérida.' | tr: { b: L.brand, t: L.titular } }}</p>
          <p class="muted">{{ 'Más información en el' | tr }} <a routerLink="/aviso-legal">{{ 'aviso legal' | tr }}</a>, {{ 'la' | tr }} <a routerLink="/privacidad">{{ 'política de privacidad' | tr }}</a> {{ 'y las' | tr }} <a routerLink="/condiciones">{{ 'condiciones de uso' | tr }}</a>.</p>
        </div>
        <dl class="facts">
          <dt>{{ 'Desarrollador' | tr }}</dt><dd><mp-fill [v]="L.titular" /></dd>
          <dt>{{ 'Ubicación' | tr }}</dt><dd><mp-fill [v]="L.address" /></dd>
          <dt>{{ 'Contacto' | tr }}</dt><dd>@if (pending(L.email)) { <mp-fill [v]="L.email" /> } @else { <a [href]="'mailto:' + L.email">{{ L.email }}</a> }</dd>
        </dl>
      </section>

      <section class="cta">
        <h2>{{ '¿Organizas torneos en tu club?' | tr }}</h2>
        <div class="row">
          <a class="btn ball" [routerLink]="supa.loggedIn() ? '/panel' : '/registro'">{{ 'Organizar un torneo' | tr }}</a>
          <a class="btn ghost" routerLink="/contacto">{{ 'Contactar' | tr }}</a>
        </div>
      </section>
    </div>
  `,
  styles: [`
    /* Pista y red al fondo (recorte de la imagen de marca, sin el texto antiguo); velo noche para leer el texto. */
    .band { color: var(--cream); background-color: var(--night);
      background-image: linear-gradient(90deg, var(--night) 0%, rgba(10, 17, 26, .92) 38%, rgba(10, 17, 26, .45) 75%, rgba(10, 17, 26, .25) 100%), url('/brand/about-court.jpg');
      background-size: cover, cover; background-position: center, right center; background-repeat: no-repeat; }
    .band .inner { max-width: var(--page-max); margin: 0 auto; padding: 72px var(--gutter) 64px; }
    @media (max-width: 700px) {
      .band { background-image: linear-gradient(180deg, rgba(10, 17, 26, .45) 0%, rgba(10, 17, 26, .82) 100%), url('/brand/about-court.jpg'); background-position: center, 70% center; }
      .band .inner { padding: 48px 20px 40px; }
    }
    .band h1 { color: var(--cream); font-weight: 300; font-size: clamp(2rem, 4.6vw, 3.2rem); line-height: 1.05; margin: 14px 0 18px; }
    .lead { max-width: 62ch; color: var(--cream-2); font-size: 1.08rem; line-height: 1.6; margin: 0; }
    .about section { margin: 0 0 56px; }
    .about section:first-child { margin-top: 8px; }
    .sec { margin: 10px 0 22px; font-weight: 400; }
    .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
    .card { background: #fff; border: 1px solid var(--rule); border-top: 3px solid var(--gold); border-radius: var(--r-lg, 16px); padding: 26px 26px 22px; }
    .card h2 { font-weight: 400; margin: 10px 0 10px; font-size: 1.45rem; }
    .card p { color: var(--ink-2); line-height: 1.65; margin: 0; }
    .values { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
    .value { background: #fff; border: 1px solid var(--rule); border-radius: 14px; padding: 18px 20px; }
    .value .n { display: inline-grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--night); color: var(--gold); font-size: 15px; }
    .value h3 { margin: 12px 0 6px; font-size: 1.05rem; font-weight: 500; }
    .value p { margin: 0; color: var(--ink-2); font-size: .94rem; line-height: 1.55; }
    .features { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0 32px; }
    .features li { display: flex; flex-direction: column; gap: 3px; padding: 14px 0; border-top: 1px solid var(--rule); }
    .features b { font-weight: 500; }
    .features span { color: var(--ink-2); font-size: .94rem; line-height: 1.5; }
    .split { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; align-items: center; }
    .split p { line-height: 1.6; margin: 0; }
    .split p.who { margin-bottom: 10px; }
    .doc { display: flex; align-items: center; gap: 16px; padding: 18px 20px; background: #fff; border: 1px solid var(--rule); border-radius: 14px; text-decoration: none; color: var(--ink); transition: border-color .2s, transform .2s; }
    .doc:hover { border-color: var(--gold); transform: translateY(-1px); }
    .doc .ico { width: 48px; height: 56px; border-radius: 6px; background: var(--night); color: var(--gold); display: grid; place-items: center; font: 600 .78rem var(--body); letter-spacing: .1em; flex: none; }
    .doc b { display: block; font-weight: 500; font-size: 1.05rem; }
    .doc small { color: var(--ink-3); }
    .doc .go { margin-left: auto; font-size: 1.3rem; color: var(--gold-ink); }
    .facts { display: grid; grid-template-columns: max-content 1fr; gap: 10px 20px; margin: 0; padding: 20px 22px; background: #fff; border: 1px solid var(--rule); border-radius: 14px; }
    .facts dt { color: var(--ink-3); font-size: .82rem; letter-spacing: .12em; text-transform: uppercase; padding-top: 2px; }
    .facts dd { margin: 0; }
    .founder { display: grid; grid-template-columns: minmax(0, 300px) 1fr; gap: 40px; align-items: center; }
    .founder img { width: 100%; height: auto; aspect-ratio: 1; object-fit: cover; border-radius: 18px; box-shadow: 0 0 0 4px #fff, 0 0 0 5px var(--gold); }
    .founder p { color: var(--ink-2); line-height: 1.65; margin: 0 0 12px; max-width: 62ch; }
    .founder .name { display: flex; flex-direction: column; gap: 2px; margin-bottom: 16px; }
    .founder .name b { color: var(--ink); font-weight: 500; font-size: 1.15rem; }
    .founder .name span { color: var(--gold-ink); font-size: .88rem; letter-spacing: .06em; }
    .founder .row { gap: 10px; margin-top: 18px; }
    .cta { text-align: center; padding: 40px 20px; border-top: 1px solid var(--gold); }
    .cta h2 { font-weight: 300; margin: 0 0 18px; }
    .cta .row { justify-content: center; gap: 12px; }
    @media (max-width: 820px) {
      .pair, .split, .features, .founder { grid-template-columns: 1fr; }
      .founder { gap: 24px; }
      .founder img { max-width: 240px; }
      .values { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 520px) { .values { grid-template-columns: 1fr; } }
  `],
})
export class AboutPage {
  readonly L = LEGAL;
  readonly pending = isPending;
  readonly supa = inject(SupabaseService);

  readonly values = [
    { t: tr('El jugador primero'), d: tr('Respetamos la disponibilidad de cada pareja: el horario se adapta a las personas, no al revés.') },
    { t: tr('Sencillez'), d: tr('Lo complicado lo resuelve la herramienta; el club solo tiene que tomar las decisiones importantes.') },
    { t: tr('Transparencia'), d: tr('Cuadros, horarios y resultados públicos y al día, para que nadie tenga que preguntar.') },
    { t: tr('Cercanía'), d: tr('Construimos MatchZone junto a los clubes, a partir de torneos reales y de lo que necesitan en pista.') },
    { t: tr('Privacidad'), d: tr('Tratamos los datos de los jugadores con cuidado y conforme al RGPD: solo lo necesario.') },
    { t: tr('Mejora continua'), d: tr('Cada torneo nos enseña algo y la herramienta mejora con cada temporada.') },
  ];

  readonly features = [
    { t: tr('Inscripciones'), d: tr('Por enlace público o desde el club, con las restricciones horarias de cada pareja.') },
    { t: tr('Cuadros automáticos'), d: tr('Eliminatoria, consolación, cuadros A/B y liguillas, generados en segundos.') },
    { t: tr('Horarios que respetan a los jugadores'), d: tr('Reparto por días, horas y pistas sin pisar la disponibilidad de nadie.') },
    { t: tr('Panel de control'), d: tr('Pistas libres u ocupadas y los siguientes partidos, para el día del torneo.') },
    { t: tr('Resultados en directo'), d: tr('Página pública del torneo con los partidos en juego y los resultados al momento.') },
    { t: tr('Carteles y cuadro de honor'), d: tr('PDF e imagen con los patrocinadores, listos para colgar o compartir.') },
    { t: tr('Pagos de inscripción'), d: tr('Control de quién ha pagado, con aviso antes de empezar cada partido.') },
    { t: tr('Exportación'), d: tr('Copia completa del torneo y listados para Excel.') },
  ];
}
