export type DamageType = 'fire' | 'ice' | 'physical' | 'crystal' | 'tech' | 'acid' | 'water';

export type DamageMultipliers = Record<DamageType, number>;

export interface AlienConfig {
  id: string;
  name: string;
  bodyTexture: string;
  crestTextures: readonly [string, string];
  portraitTag: string;
  abilityName: string;
  bodyY: number;
  crestY: number;
  shadowTexture: string;
  damageType: DamageType;
  maxHealth: number;
  moveSpeed: number;
  attackDamage: number;
  attackCooldown: number;
  projectileTexture: string;
  projectileSpeed: number;
  projectileCount: number;
  spreadDegrees: number;
  projectileLifetimeMs: number;
  knockback: number;
  trailColor: number;
  dash: {
    ringTextures: readonly [string, string];
    speed: number;
    duration: number;
    cooldown: number;
    radius: number;
    damage: number;
    ringDuration: number;
  };
}

export interface EnemyConfig {
  id: string;
  name: string;
  bodyTexture: string;
  flashTexture: string;
  shadowTexture: string;
  maxHealth: number;
  moveSpeed: number;
  contactDamage: number;
  radius: number;
  bodyY: number;
  hitY: number;
  deathColors: readonly number[];
  resistances: DamageMultipliers;
}
