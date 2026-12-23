import { CategoryBoard, MatchView, SlotView } from '../core/models';
import { canGiveConsolation, consolationGiven, looksLikeNoShow } from './second-chance';

const pair = (id: string): SlotView => ({ pairId: id, empty: false, sourceType: 'ENTRY' });
const from = (sourceType: string, sourceMatchId: string, x: Partial<SlotView> = {}): SlotView => ({ empty: false, sourceType, sourceMatchId, ...x });
const match = (id: string, slot1: SlotView, slot2: SlotView, x: Partial<MatchView> = {}) =>
  ({ id, slot1, slot2, status: 'PENDING', ...x }) as MatchView;
const board = (...matches: MatchView[]) => ({ matches }) as CategoryBoard;

describe('opción de consolación tras un W.O.', () => {
  const p6 = match('p6', pair('c'), pair('b')), p7 = match('p7', pair('a'), pair('x'));
  const p12 = match('p12', from('WINNER', 'p6'), from('WINNER', 'p7'));
  const p16 = match('p16', from('LOSER', 'p6'), from('LOSER', 'p7'));

  it('se ofrece en el primer partido con consolación', () => {
    expect(canGiveConsolation(board(p6, p7, p12, p16), p7, 'a')).toBe(true);
    expect(canGiveConsolation(board(p6, p7, p12, p16), p7, null)).toBe(false);
    expect(canGiveConsolation(board(p6, p7, p12), p7, 'a')).toBe(false); // sin consolación
    expect(canGiveConsolation(board(p6, p7, p12, p16), p12, 'a')).toBe(false); // de ahí no se cae a consolación
  });

  it('no se ofrece a quien ya ha jugado ni a quien ya la tiene', () => {
    const played = match('p1', pair('a'), pair('z'), { status: 'PLAYED' });
    expect(canGiveConsolation(board(played, p6, p7, p12, p16), p7, 'a')).toBe(false);
    const given = match('p16', from('LOSER', 'p6'), from('LOSER', 'p12', { onlyPairId: 'a', woMatchId: 'p7' }));
    expect(consolationGiven(board(p6, p7, p12, given), p7)).toBe(true);
    expect(canGiveConsolation(board(p6, p7, p12, given), p7, 'a')).toBe(true); // se puede quitar
    expect(canGiveConsolation(board(p6, p7, p12, given), p6, 'a')).toBe(false);
  });

  it('reconoce el 6-0 6-0 de un partido que quizá no se jugó', () => {
    expect(looksLikeNoShow([[6, 0], [6, 0]])).toBe(true);
    expect(looksLikeNoShow([[0, 6], [0, 6]])).toBe(true);
    expect(looksLikeNoShow([[6, 0], [6, 1]])).toBe(false);
    expect(looksLikeNoShow([[6, 0], [0, 6]])).toBe(false);
  });
});
