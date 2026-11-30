import { fileSlug, fillDays, groupBy, hours24, pageLabel, pct, peakDay, sourceLabel, viewsBetween } from './stats-format';
import { externalSource, isPrivate } from '../../core/stats-paths';

describe('estadísticas', () => {
  it('etiquetas de origen legibles y agrupadas', () => {
    expect(sourceLabel('')).toContain('Directo');
    expect(sourceLabel('google.es')).toBe('Google');
    expect(sourceLabel('qr')).toBe('Código QR del club');
    expect(sourceLabel('l.instagram.com')).toBe('Instagram');
    expect(sourceLabel('m.facebook.com')).toBe('Facebook');
    expect(sourceLabel('t.co')).toBe('X (Twitter)');
    expect(sourceLabel('interno:/torneos')).toBe('Desde la lista de torneos');
    expect(sourceLabel('interno:/t/otro')).toBe('Desde otro torneo');
    expect(sourceLabel('clubpadel.es')).toBe('clubpadel.es');
    expect(groupBy([{ key: 'google.es', views: 3 }, { key: 'google.com', views: 2 }, { key: '', views: 9 }], sourceLabel))
      .toEqual([{ label: sourceLabel(''), views: 9 }, { label: 'Google', views: 5 }]);
  });

  it('nombres de página', () => {
    expect(pageLabel({ path: '/', tournamentName: null })).toBe('Portada');
    expect(pageLabel({ path: '/t/open', tournamentName: 'Open' })).toBe('Torneo: Open');
    expect(pageLabel({ path: '/t/x', tournamentName: null })).toBe('Torneo privado o borrado');
  });

  it('días sin visitas a 0, horas, día pico y visitas durante el torneo', () => {
    const days = [{ day: '2026-12-02', views: 5, visitors: 3 }, { day: '2026-12-04', views: 9, visitors: 4 }];
    expect(fillDays(days, '2026-12-01', '2026-12-04').map(d => d.views)).toEqual([0, 5, 0, 9]);
    expect(fillDays(days, '2026-12-01', '2026-12-04', 2).map(d => d.day)).toEqual(['2026-12-03', '2026-12-04']);
    expect(hours24([{ key: '18', views: 4 }, { key: '0', views: 1 }])[18]).toBe(4);
    expect(peakDay(days)?.day).toBe('2026-12-04');
    expect(peakDay([])).toBeNull();
    expect(viewsBetween(days, '2026-12-03', '2026-12-05')).toBe(9);
    expect(pct(1, 40)).toBe('2,5 %');
    expect(pct(1, 0)).toBe('—');
    expect(fileSlug('Cervezas Sur, S.L.')).toBe('cervezas-sur-s-l');
    expect(fileSlug('Pádel Ñ')).toBe('padel-n');
  });

  it('qué páginas son privadas y de dónde se llega', () => {
    expect(isPrivate('/panel')).toBe(true);
    expect(isPrivate('/panel/torneo/1')).toBe(true);
    expect(isPrivate('/admin')).toBe(true);
    expect(isPrivate('/torneos')).toBe(false);
    expect(isPrivate('/t/panel')).toBe(false);
    expect(externalSource('https://www.google.es/', 'matchzonesports.com')).toBe('google.es');
    expect(externalSource('https://matchzonesports.com/torneos', 'matchzonesports.com')).toBeNull();
    expect(externalSource('', 'matchzonesports.com')).toBeNull();
    expect(externalSource('no es una url', 'matchzonesports.com')).toBeNull();
  });
});
