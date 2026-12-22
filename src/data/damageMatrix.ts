import type { DamageMultipliers, DamageType } from './types';

export const DAMAGE_MATRIX = {
  plantBrute: {
    fire: 1.5,
    ice: 1,
    physical: 1,
    crystal: 1,
    tech: 1,
    acid: 1,
    water: 1,
  },
} satisfies Record<string, DamageMultipliers>;

export function getDamageMultiplier(
  damageType: DamageType,
  resistances: Partial<Record<DamageType, number>>,
): number {
  return resistances[damageType] ?? 1;
}
