import type { EnemyConfig } from './types';
import { DAMAGE_MATRIX } from './damageMatrix';

export const PLANT_BRUTE: EnemyConfig = {
  id: 'plant-brute',
  name: 'Plant Brute',
  bodyTexture: 'plant-brute',
  flashTexture: 'plant-brute-flash',
  shadowTexture: 'plant-brute-shadow',
  maxHealth: 42,
  moveSpeed: 108,
  contactDamage: 12,
  radius: 24,
  bodyY: -24,
  hitY: -26,
  deathColors: [0x83a75b, 0xb8d477, 0x527750],
  resistances: DAMAGE_MATRIX.plantBrute,
};
