import type { WeaponCategory } from './types.ts';

export interface CombatDamageInput {
  weaponDamage: number;
  category: WeaponCategory;
  isHeadshot: boolean;
  distanceM?: number;
  weaponRange?: number;
  knocked: boolean;
  vestLevel: number;
  vestHp: number;
  helmetLevel: number;
  helmetHp: number;
}

export interface CombatDamageResult {
  hpDamage: number;
  rawScaledDamage: number;
  nextVestLevel: number;
  nextVestHp: number;
  nextHelmetLevel: number;
  nextHelmetHp: number;
  mitigatedByArmor: boolean;
}

const HEADSHOT_MULT: Record<WeaponCategory, number> = {
  SR: 2.5,
  DMR: 2.3,
  AR: 2.3,
  LMG: 2.3,
  Pistol: 2.2,
  SMG: 1.8,
  SG: 1.75,
  Special: 2.35,
  Melee: 1.5,
};

export const ARMOR_LEVEL_STATS: Record<
  0 | 1 | 2 | 3,
  { reductionPct: number; durabilityMult: number; label: string }
> = {
  0: { reductionPct: 0, durabilityMult: 1.0, label: 'None' },
  1: { reductionPct: 30, durabilityMult: 1.0, label: 'Lv.1 · 30% DEF' },
  2: { reductionPct: 40, durabilityMult: 0.72, label: 'Lv.2 · 40% DEF' },
  3: { reductionPct: 55, durabilityMult: 0.48, label: 'Lv.3 · 55% DEF' },
};

function getArmorScaleForLevel(level: number, durability: number): number {
  if (level <= 0 || durability <= 0) return 1.0;
  if (level === 1) return 0.7; // 30% damage reduction (BGMI Lv1)
  if (level === 2) return 0.6; // 40% damage reduction (BGMI Lv2)
  return 0.45; // 55% damage reduction (BGMI Lv3)
}

function getDurabilityWearMult(level: number): number {
  const clamped = Math.max(0, Math.min(3, Math.round(level))) as 0 | 1 | 2 | 3;
  return ARMOR_LEVEL_STATS[clamped].durabilityMult;
}

export function getDistanceFalloffMultiplier(
  category: WeaponCategory,
  distanceM?: number,
  weaponRange?: number
): number {
  if (distanceM === undefined || weaponRange === undefined || weaponRange <= 0) {
    return 1.0;
  }
  const ratio = Math.max(0, distanceM) / weaponRange;
  if (category === 'Melee') return 1.0;
  if (category === 'SG') {
    if (distanceM <= 14) return 1.0;
    const t = Math.min(1, (distanceM - 14) / Math.max(12, weaponRange - 14));
    return 1.0 - t * 0.52;
  }
  if (category === 'SR' || category === 'DMR') {
    if (ratio <= 0.65) return 1.0;
    const t = Math.min(1, (ratio - 0.65) / 0.35);
    return 1.0 - t * 0.14;
  }
  if (ratio <= 0.45) return 1.0;
  const t = Math.min(1, (ratio - 0.45) / 0.55);
  return 1.0 - t * 0.3;
}

export function resolveCombatDamage(input: CombatDamageInput): CombatDamageResult {
  const falloff = getDistanceFalloffMultiplier(input.category, input.distanceM, input.weaponRange);
  const scaledBase = Math.max(1, input.weaponDamage * falloff);

  // Knocked (DBNO) actors take unarmored damage directly to bleedHp so 2-3 shots finish cleanly like BGMI
  if (input.knocked) {
    const finishDmg = Math.max(1, Math.round(scaledBase * (input.isHeadshot ? 1.35 : 1.0)));
    return {
      hpDamage: finishDmg,
      rawScaledDamage: finishDmg,
      nextVestLevel: input.vestLevel,
      nextVestHp: input.vestHp,
      nextHelmetLevel: input.helmetLevel,
      nextHelmetHp: input.helmetHp,
      mitigatedByArmor: false,
    };
  }

  let nextVestLevel = Math.max(0, Math.min(3, Math.round(input.vestLevel)));
  let nextVestHp = Math.max(0, input.vestHp);
  let nextHelmetLevel = Math.max(0, Math.min(3, Math.round(input.helmetLevel)));
  let nextHelmetHp = Math.max(0, input.helmetHp);

  if (input.isHeadshot) {
    const rawHeadDmg = scaledBase * (HEADSHOT_MULT[input.category] ?? 2.2);
    const scale = getArmorScaleForLevel(nextHelmetLevel, nextHelmetHp);
    const mitigatedByArmor = scale < 1.0;
    const finalDmg = Math.max(1, Math.round(rawHeadDmg * scale));
    if (mitigatedByArmor) {
      const wear = rawHeadDmg * 0.52 * getDurabilityWearMult(nextHelmetLevel);
      nextHelmetHp = Math.max(0, Math.round(nextHelmetHp - wear));
      if (nextHelmetHp <= 0) {
        nextHelmetHp = 0;
        nextHelmetLevel = 0;
      }
    }
    return {
      hpDamage: finalDmg,
      rawScaledDamage: Math.round(rawHeadDmg),
      nextVestLevel,
      nextVestHp,
      nextHelmetLevel,
      nextHelmetHp,
      mitigatedByArmor,
    };
  }

  const scale = getArmorScaleForLevel(nextVestLevel, nextVestHp);
  const mitigatedByArmor = scale < 1.0;
  const finalDmg = Math.max(1, Math.round(scaledBase * scale));
  if (mitigatedByArmor) {
    const wear = scaledBase * 0.62 * getDurabilityWearMult(nextVestLevel);
    nextVestHp = Math.max(0, Math.round(nextVestHp - wear));
    if (nextVestHp <= 0) {
      nextVestHp = 0;
      nextVestLevel = 0;
    }
  }
  return {
    hpDamage: finalDmg,
    rawScaledDamage: Math.round(scaledBase),
    nextVestLevel,
    nextVestHp,
    nextHelmetLevel,
    nextHelmetHp,
    mitigatedByArmor,
  };
}
