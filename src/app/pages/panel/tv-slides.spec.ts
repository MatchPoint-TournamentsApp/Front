import { Board, CategoryBoard, MatchView } from '../../core/models';
import { SPONSORS_EVERY, buildSlides } from './tv-slides';

let n = 0;
function match(p: Partial<MatchView>): MatchView {
  n++;
  return {
    id: 'm' + n, number: n, stage: 'MAIN', round: 1, position: n, slot1: { pairId: 'a', empty: false, sourceType: 'PAIR' },
    slot2: { pairId: 'b', empty: false, sourceType: 'PAIR' }, courtFeatured: false, locked: false, status: 'PENDING', live: false, ...p,
  } as MatchView;
}

function cat(name: string, matches: MatchView[], drawGenerated = true): CategoryBoard {
  return {
    category: { id: name, name, gender: 'MALE', format: 'KNOCKOUT', groupCount: 0, position: 0, drawGenerated, confirmedPairs: 2, pendingPairs: 0 } as never,
    pairs: [{ id: 'a', player1: 'Ana', player2: 'Eva' }, { id: 'b', player1: 'Luz', player2: 'Sol' }], matches, standings: {},
  };
}

function board(categories: CategoryBoard[], sponsors = 0): Board {
  return {
    tournament: { days: [{ playDate: '2026-12-11', startTime: '16:00:00', endTime: '01:00:00' }],
      sponsors: Array.from({ length: sponsors }, (_, i) => ({ id: 's' + i, name: 'S' + i, tier: 'COLABORADOR', position: i })) } as never,
    club: { id: 'c', name: 'Club' }, courts: [], categories,
  };
}

describe('Modo TV', () => {
  it('primero «En juego ahora», luego cada categoría con algo que enseñar', () => {
    const s = buildSlides(board([
      cat('1ª', [match({ live: true, courtName: 'Pista 2' }), match({ playDate: '2026-12-11', startTime: '18:00:00' })]),
      cat('2ª', [match({ status: 'BYE' })]),               // nada que enseñar
      cat('3ª', [match({ playDate: '2026-12-11' })], false), // sin cuadro
    ]));
    expect(s.map(x => x.kind)).toEqual(['live', 'category']);
    const c = s[1] as Extract<typeof s[number], { kind: 'category' }>;
    expect(c.live.length).toBe(1);
    expect(c.next[0].pair1).toBe('Ana - Eva');
  });

  it('la madrugada va después de la tarde y los resultados del más reciente al más antiguo', () => {
    const s = buildSlides(board([cat('1ª', [
      match({ playDate: '2026-12-11', startTime: '00:30:00' }),
      match({ playDate: '2026-12-11', startTime: '20:00:00' }),
      match({ playDate: '2026-12-11', startTime: '17:00:00', status: 'PLAYED', winnerPairId: 'b', score: [[4, 6], [3, 6]] }),
      match({ playDate: '2026-12-11', startTime: '19:00:00', status: 'PLAYED', winnerPairId: 'a', score: [[6, 1], [6, 2]] }),
    ])]));
    const c = s[0] as Extract<typeof s[number], { kind: 'category' }>;
    expect(c.next.map(m => m.time)).toEqual(['20:00', '00:30']);
    expect(c.results.map(m => m.time)).toEqual(['19:00', '17:00']);
    expect(c.results[1].winner).toBe(2);
  });

  it('patrocinadores cada pocas diapositivas, y al menos una si los hay', () => {
    const many = Array.from({ length: SPONSORS_EVERY * 2 }, (_, i) => cat('C' + i, [match({ playDate: '2026-12-11' })]));
    const s = buildSlides(board(many, 2));
    expect(s.filter(x => x.kind === 'sponsors').length).toBe(2);
    expect(buildSlides(board([cat('1ª', [match({ playDate: '2026-12-11' })])], 1)).map(x => x.kind)).toEqual(['category', 'sponsors']);
    expect(buildSlides(board([cat('1ª', [match({ playDate: '2026-12-11' })])], 0)).map(x => x.kind)).toEqual(['category']);
  });

  it('sin nada que enseñar, una diapositiva de espera', () => {
    expect(buildSlides(board([]))).toEqual([{ kind: 'empty' }]);
  });
});
