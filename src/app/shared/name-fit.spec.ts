import { fitFont, nameFont, NAME_FONT, NAME_MIN_FONT, pairFit, stackFont, STACK_FONT } from './name-fit';

describe('fitFont', () => {
  it('no cambia la letra si el nombre cabe', () => {
    expect(fitFont(150, 158)).toBeNull();
    expect(fitFont(158, 158)).toBeNull();
  });

  it('reduce lo justo para que quepa', () => {
    const size = fitFont(197, 158)!;
    expect(size).toBeLessThan(NAME_FONT);
    expect(size * 197 / NAME_FONT).toBeLessThanOrEqual(158);
    expect(size).toBeGreaterThan(9);
  });

  it('no baja del mínimo', () => {
    expect(fitFont(400, 158)).toBe(NAME_MIN_FONT);
  });

  it('sin navegador no mide (deja la letra normal)', () => {
    expect(nameFont('José Luis Martín Cordero - Alejandro Caldera Trejo', false, 158)).toBeNull();
    expect(pairFit('J. María Delgado Garrido', 'Á. Gallego Ortega', false, 158)).toBeNull();
  });
});

describe('stackFont', () => {
  it('dos renglones a STACK_FONT si el jugador más largo cabe', () => {
    expect(stackFont(150, 158)).toBe(STACK_FONT);
    expect(stackFont(170, 158)).toBe(STACK_FONT);   // a 10 px mide 148
  });

  it('menos letra si ni en su renglón cabe, sin bajar del mínimo', () => {
    expect(stackFont(200, 158)).toBeLessThan(STACK_FONT);
    expect(stackFont(500, 158)).toBe(NAME_MIN_FONT);
  });
});
