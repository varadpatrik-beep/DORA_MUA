import { describe, it, expect } from 'vitest';

const IRANYITOSZAM_MAP = {
  '3300': 'Eger',
  '3294': 'Pétervására',
  '1051': 'Budapest',
};

function keresTelepulestIranyitoszamAlapjan(iranyitoszam) {
  const tisztitott = String(iranyitoszam ?? '').trim();
  if (!/^\d{4}$/.test(tisztitott)) {
    return { telepules: null, hiba: 'Érvénytelen irányítószám formátum' };
  }
  const telepules = IRANYITOSZAM_MAP[tisztitott];
  if (!telepules) {
    return { telepules: null, hiba: 'Nem található település ehhez az irányítószámhoz' };
  }
  return { telepules, hiba: null };
}

describe('Dora Makeup - Magyar irányítószám kereső', () => {
  it('automatikusan kitölti a települést érvényes irányítószámra', () => {
    expect(keresTelepulestIranyitoszamAlapjan('3300')).toEqual({
      telepules: 'Eger',
      hiba: null,
    });
  });

  it('hibát jelez nem létező vagy rossz formátumú irányítószám esetén', () => {
    expect(keresTelepulestIranyitoszamAlapjan('9999').telepules).toBeNull();
    expect(keresTelepulestIranyitoszamAlapjan('abc').hiba).toBeTruthy();
  });
});
