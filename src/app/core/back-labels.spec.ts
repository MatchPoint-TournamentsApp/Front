import { useDictionaries } from './i18n';
import { DICTS } from '../i18n';
import { backLabel, localizeBack } from './back-labels';

describe('textos del Back', () => {
  afterEach(() => useDictionaries('es', []));

  it('en español no cambia nada', () => {
    const b = { matches: [{ roundName: 'Cuartos de final', slot1: { placeholder: 'Ganador P3' } }] };
    expect(localizeBack(b)).toEqual({ matches: [{ roundName: 'Cuartos de final', slot1: { placeholder: 'Ganador P3' } }] });
  });

  it('traduce rondas y huecos', () => {
    useDictionaries('en', DICTS);
    expect(backLabel('Cuartos de final')).toBe('Quarter-finals');
    expect(backLabel('Octavos de final de consolación')).toBe('Round of 16 (consolation)');
    expect(backLabel('Ronda de 64 de consolación')).toBe('Round of 64 (consolation)');
    expect(backLabel('Jornada 3')).toBe('Matchday 3');
    expect(backLabel('Ganador P12')).toBe('Winner M12');
    expect(backLabel('2º Grupo B')).toBe('Group B #2');
    expect(backLabel('Final consolación cuadro A')).toBe('Draw A consolation final');
    expect(backLabel('Algo nuevo')).toBe('Algo nuevo');
    expect(backLabel('A. Gil - B. Mora si pierden P12')).toBe('A. Gil - B. Mora if they lose M12');
    const b = localizeBack({ categories: [{ matches: [{ roundName: 'Final', slot2: { placeholder: 'Perdedor P1' } }] }] });
    expect(b.categories[0].matches[0]).toEqual({ roundName: 'Final', slot2: { placeholder: 'Loser M1' } });
  });
});
