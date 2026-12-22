import { Board } from '../../core/models';
import { courtGroups } from './court-warnings';

const m = (id: string, number: number, startTime: string | null, warning: string | null, status = 'PENDING') =>
  ({ id, number, playDate: startTime ? '2026-12-18' : null, startTime, warning, status });
const board = (...cats: [string, unknown[]][]) => ({
  tournament: { days: [{ playDate: '2026-12-18', startTime: '16:00:00', endTime: '01:00:00' }] },
  categories: cats.map(([name, matches]) => ({ category: { name }, matches })),
}) as unknown as Board;
const text = (h: string, n: number, p: number) => `A las ${h} habría ${n} partidos a la vez y solo hay ${p} ${p === 1 ? 'pista' : 'pistas'}`;

describe('courtGroups', () => {
  it('agrupa por hora los partidos de todas las categorías, aunque el aviso diga más cosas', () => {
    const g = courtGroups(board(
      ['3ª Masculina', [m('a', 1, '18:00:00', `Ana / Bea no está disponible a esa hora. ${text('18:00', 3, 2)}`), m('b', 2, '18:00:00', text('18:00', 3, 2))]],
      ['Mixta B', [m('c', 1, '18:00:00', text('18:00', 3, 2)), m('d', 2, '19:00:00', 'Ana / Bea no está disponible a esa hora')]]));
    expect(g.length).toBe(1);
    expect([g[0].together, g[0].courts]).toEqual([3, 2]);
    expect(g[0].matches.map(x => x.id)).toEqual(['a', 'b', 'c']);
  });

  it('la madrugada va al final y no cuenta lo ya jugado ni lo que no tiene hora', () => {
    const g = courtGroups(board(['3ª', [m('a', 1, '00:30:00', text('00:30', 2, 1)), m('b', 2, '20:00:00', text('20:00', 2, 1)),
      m('c', 3, '17:00:00', text('17:00', 2, 1), 'PLAYED'), m('d', 4, null, 'No hay hueco en el horario del torneo para este partido')]]));
    expect(g.map(x => x.startTime)).toEqual(['20:00:00', '00:30:00']);
    expect(courtGroups(null)).toEqual([]);
  });
});
