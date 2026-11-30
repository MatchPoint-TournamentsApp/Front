import { Tournament } from '../../core/models';
import { STEPS, copyHours, requestFrom } from './setup-guide';

describe('guía de configuración', () => {
  it('siete pasos en orden, del partido al resumen', () => {
    expect(STEPS.map(s => s.key)).toEqual(['match', 'days', 'courts', 'categories', 'registration', 'sponsors', 'summary']);
  });

  it('«Copiar a todos los días» copia el horario del primero sin tocar las pistas de cada día', () => {
    const days = copyHours([
      { playDate: '2026-12-11', startTime: '16:00', endTime: '01:00', courtCount: null },
      { playDate: '2026-12-12', startTime: '09:00', endTime: '23:59', courtCount: 3 },
    ]);
    expect(days[1]).toEqual({ playDate: '2026-12-12', startTime: '16:00', endTime: '01:00', courtCount: 3 });
    expect(copyHours([])).toEqual([]);
  });

  it('la petición conserva lo que la guía no toca', () => {
    const t = { name: 'Open', startDate: '2026-12-11', endDate: '2026-12-13', matchDurationMinutes: 60, minRestMinutes: 30,
      courtStaggerMinutes: 0, splitThreshold: 16, scoringFormat: 'x', primaryColor: '#123456', registrationOpen: true,
      publicVisible: false, rules: 'Normas', entryFee: 15 } as Tournament;
    const r = requestFrom(t);
    expect(r).toMatchObject({ name: 'Open', rules: 'Normas', primaryColor: '#123456', entryFee: 15, matchFormat: 'SUPER_TIEBREAK',
      entryFeeSecond: null, publicVisible: false });
  });
});
