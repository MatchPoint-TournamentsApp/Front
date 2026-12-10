import { Board } from '../core/models';
import { clockTime, shouldRefresh, todayInSpain } from './public-refresh';

function board(status: string, startDate: string, endDate: string, live = false): Board {
  return {
    tournament: { status, startDate, endDate },
    club: {}, courts: [],
    categories: [{ category: {}, matches: [{ live }] }],
  } as unknown as Board;
}

describe('actualización automática de la página pública', () => {
  // 12 dic 2026 a las 18:00 en España (17:00 UTC)
  const sat = new Date('2026-12-12T17:00:00Z');

  it('la fecha es la de España, no la UTC', () => {
    // 11 dic a las 23:30 UTC = 12 dic a las 00:30 en España
    expect(todayInSpain(new Date('2026-12-11T23:30:00Z'))).toBe('2026-12-12');
  });

  it('se actualiza durante los días del torneo', () => {
    expect(shouldRefresh(board('DRAW_READY', '2026-12-11', '2026-12-13'), sat)).toBe(true);
  });

  it('también la madrugada siguiente al último día', () => {
    expect(shouldRefresh(board('DRAW_READY', '2026-12-10', '2026-12-11'), sat)).toBe(true);
    expect(shouldRefresh(board('DRAW_READY', '2026-12-09', '2026-12-10'), sat)).toBe(false);
  });

  it('antes de empezar no, salvo que ya haya partidos en juego o resultados', () => {
    expect(shouldRefresh(board('DRAW_READY', '2026-12-18', '2026-12-20'), sat)).toBe(false);
    expect(shouldRefresh(board('DRAW_READY', '2026-12-18', '2026-12-20', true), sat)).toBe(true);
    expect(shouldRefresh(board('IN_PROGRESS', '2026-12-18', '2026-12-20'), sat)).toBe(true);
  });

  it('terminado o sin datos, no', () => {
    expect(shouldRefresh(board('FINISHED', '2026-12-11', '2026-12-13'), sat)).toBe(false);
    expect(shouldRefresh(null, sat)).toBe(false);
  });

  it('la hora del aviso, en hora de España', () => {
    expect(clockTime(sat.getTime())).toBe('18:00');
  });
});
