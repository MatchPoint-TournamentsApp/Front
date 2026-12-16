import { boardFit, CARD_FIXED, CARD_MAX_W, CARD_W, DEFAULT_FIT, fitFor, NAME_FONT, NAME_MIN_FONT } from './name-fit';

describe('fitFor', () => {
  it('tarjeta normal si el nombre más largo cabe', () => {
    expect(fitFor(CARD_W - CARD_FIXED)).toEqual(DEFAULT_FIT);
    expect(fitFor(50)).toEqual(DEFAULT_FIT);
  });

  it('ensancha lo justo, con la letra normal', () => {
    expect(fitFor(160)).toEqual({ width: 160 + CARD_FIXED, font: NAME_FONT });
  });

  it('con el ancho máximo, letra más pequeña para toda la categoría', () => {
    const f = fitFor(300);
    expect(f.width).toBe(CARD_MAX_W);
    expect(f.font).toBeLessThan(NAME_FONT);
    expect(300 * f.font / NAME_FONT).toBeLessThanOrEqual(CARD_MAX_W - CARD_FIXED);
  });

  it('no baja del mínimo', () => {
    expect(fitFor(1000).font).toBe(NAME_MIN_FONT);
  });

  it('sin navegador deja el tamaño normal', () => {
    expect(boardFit([{ id: 'a', player1: 'José Luis Martín Cordero', player2: 'Alejandro Caldera Trejo' } as never])).toEqual(DEFAULT_FIT);
  });
});
