import { Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Day, Unavailability } from '../core/models';
import { dayName, hhmm, shortDate } from '../core/format';
import { crossesMidnight } from '../core/playtime';
import { TrPipe } from '../core/tr.pipe';

type DayMode = 'any' | 'all' | 'some';

/**
 * Restricciones horarias de una pareja, una fila por día del torneo:
 * "el viernes no podemos hasta las 22:00", "el sábado no podemos en todo el día"...
 * Sin restricciones en un día = pueden a cualquier hora.
 */
@Component({
  selector: 'mp-unavailability-editor',
  imports: [TrPipe, FormsModule],
  template: `
    <div class="stack">
      @for (d of days(); track d.playDate) {
        <div class="day">
          @if (d.restrictionsAllowed === false) {
            <div class="d">
              <span class="label">{{ label(d.playDate) }}</span>
              <span class="small muted">{{ 'El club no admite restricciones este día.' | tr }}
                @if (slots(d.playDate).length) { <button type="button" class="btn ghost sm" (click)="setDayMode(d.playDate, 'any')">{{ 'Quitar la restricción' | tr }}</button> }</span>
            </div>
          } @else {
          <div class="d">
            <span class="label">{{ label(d.playDate) }}</span>
            <select [ngModel]="dayMode(d.playDate)" (ngModelChange)="setDayMode(d.playDate, $event)" [attr.aria-label]="'Disponibilidad {d}' | tr: { d: label(d.playDate) }">
              <option value="any">{{ 'Puede a cualquier hora' | tr }}</option>
              <option value="all">{{ 'No puede en todo el día' | tr }}</option>
              <option value="some">{{ 'No puede en algunas horas' | tr }}</option>
            </select>
          </div>
          @if (late(d) && dayMode(d.playDate) !== 'any') {
            <p class="small muted late">{{ 'Este día se juega de {a} a {b} de la madrugada: «todo el día» y «desde las…» incluyen la madrugada; para solo esas horas, «entre 00:00 y {b}».' | tr: { a: hm(d.startTime), b: hm(d.endTime) } }}</p>
          }
          @if (dayMode(d.playDate) === 'some') {
            <div class="slots">
              @for (u of slots(d.playDate); track $index) {
                <div class="r">
                  <select [ngModel]="mode(u)" (ngModelChange)="setMode(u, $event)" [attr.aria-label]="'Tipo' | tr">
                    <option value="until">{{ 'No puede hasta las…' | tr }}</option>
                    <option value="from">{{ 'No puede desde las…' | tr }}</option>
                    <option value="range">{{ 'No puede entre…' | tr }}</option>
                  </select>
                  @if (mode(u) === 'from' || mode(u) === 'range') {
                    <input type="time" step="900" [(ngModel)]="u.fromTime" (ngModelChange)="touch()" [attr.aria-label]="'Desde' | tr">
                  }
                  @if (mode(u) === 'range') { <span class="muted small">{{ 'y' | tr }}</span> }
                  @if (mode(u) === 'until' || mode(u) === 'range') {
                    <input type="time" step="900" [(ngModel)]="u.toTime" (ngModelChange)="touch()" [attr.aria-label]="'Hasta' | tr">
                  }
                  <button type="button" class="icon-btn" (click)="remove(u)" [attr.aria-label]="'Quitar franja' | tr">✕</button>
                </div>
              }
              <div><button type="button" class="btn ghost sm" (click)="addSlot(d.playDate)">＋ {{ 'otra franja' | tr }}</button></div>
            </div>
          }
          }
        </div>
      } @empty {
        <p class="small muted" style="margin:0">{{ 'El torneo aún no tiene días de juego.' | tr }}</p>
      }
      @if (duration() && days().length) {
        <p class="small muted" style="margin:0">{{ 'Los partidos duran {n} min: no se programará ningún partido que pise estas horas.' | tr: { n: duration() } }}</p>
      }
    </div>
  `,
  styles: [`
    .day { border-bottom: 1px solid var(--rule); padding-bottom: 8px; }
    .day:last-of-type { border-bottom: 0; }
    .d { display: grid; grid-template-columns: 140px 1fr; gap: 8px; align-items: center; }
    .label { font-weight: 600; }
    .slots { display: flex; flex-direction: column; gap: 6px; margin: 8px 0 0 148px; }
    .r { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .late { margin: 6px 0 0 148px; }
    @media (max-width: 640px) {
      .d { grid-template-columns: 1fr; }
      .slots, .late { margin-left: 0; }
    }
  `],
})
export class UnavailabilityEditorComponent {
  days = input.required<Day[]>();
  /** Duración del partido en minutos (solo para el texto de ayuda). */
  duration = input<number | null>(null);
  items = model<Unavailability[]>([]);

  label(d: string) { return `${dayName(d)} ${shortDate(d)}`; }
  /** El día termina de madrugada (p. ej. 16:00–01:00). */
  late(d: Day) { return crossesMidnight(d.startTime, d.endTime); }
  hm(t: string) { return hhmm(t); }

  slots(d: string) { return this.items().filter(u => u.playDate === d); }

  dayMode(d: string): DayMode {
    const list = this.slots(d);
    if (!list.length) return 'any';
    return list.some(u => u.fromTime == null && u.toTime == null) ? 'all' : 'some';
  }

  setDayMode(d: string, mode: DayMode) {
    const rest = this.items().filter(u => u.playDate !== d);
    if (mode === 'all') rest.push({ playDate: d, fromTime: null, toTime: null });
    if (mode === 'some') rest.push({ playDate: d, fromTime: null, toTime: '20:00' });
    this.items.set(rest);
  }

  mode(u: Unavailability) {
    if (!u.fromTime) return 'until';
    if (!u.toTime) return 'from';
    return 'range';
  }

  setMode(u: Unavailability, mode: string) {
    u.fromTime = mode === 'from' || mode === 'range' ? (u.fromTime || '17:00') : null;
    u.toTime = mode === 'until' || mode === 'range' ? (u.toTime || '20:00') : null;
    this.touch();
  }

  addSlot(d: string) { this.items.set([...this.items(), { playDate: d, fromTime: '14:00', toTime: '17:00' }]); }
  remove(u: Unavailability) { this.items.set(this.items().filter(x => x !== u)); }
  touch() { this.items.set([...this.items()]); }
}
