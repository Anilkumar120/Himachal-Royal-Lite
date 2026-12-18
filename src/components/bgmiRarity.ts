// BGMI-inspired rarity styling, Roman numeral star badges, and tile framing helpers.
// Strictly uses opaque/translucent rgba & CSS gradients (no backdrop-filter over WebGL).

export type BgmiTier = 'ultimate' | 'mythic' | 'legendary' | 'epic' | 'rare' | 'common';

const ROMAN_NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export function toRomanNumeral(level: number): string {
  const clamped = Math.max(1, Math.min(ROMAN_NUMERALS.length - 1, Math.floor(level)));
  return ROMAN_NUMERALS[clamped] || String(clamped);
}

export function resolveBgmiTier(
  rarity?: string | null,
  options?: { isXSuit?: boolean; isMaxed?: boolean; xSuitLevel?: number },
): BgmiTier {
  const raw = String(rarity || '').toLowerCase();
  const level = options?.xSuitLevel ?? 1;
  if (options?.isXSuit && (options?.isMaxed || level >= 4 || raw === 'ultimate')) {
    return 'ultimate';
  }
  if (raw === 'ultimate') return 'ultimate';
  if (raw === 'conqueror' || raw === 'mythic') return 'mythic';
  if (raw === 'ace' || raw === 'legendary' || raw === 'crown') return 'legendary';
  if (raw === 'epic' || raw === 'diamond') return 'epic';
  if (raw === 'rare' || raw === 'platinum' || raw === 'gold') return 'rare';
  return 'common';
}

export interface BgmiTileStyle {
  tier: BgmiTier;
  /** CSS class providing radiant BGMI gradient / sunburst background. */
  bgClass: string;
  /** 1px outer frame border color class. */
  borderClass: string;
  /** Active / selected border + glow class. */
  selectedBorderClass: string;
  /** Bottom accent strip color class. */
  accentBarClass: string;
  /** Hex accent used for 3D hangar floor ring and canvas highlights. */
  accentHex: string;
  /** Compact rarity display label. */
  label: string;
  /** Badge text/background classes for the floating nameplate. */
  nameplateBadgeClass: string;
  /** Top gradient hairline on the nameplate. */
  nameplateTopClass: string;
  /** Sort rank (higher = rarer). */
  rank: number;
}

const TIER_STYLES: Record<BgmiTier, BgmiTileStyle> = {
  ultimate: {
    tier: 'ultimate',
    bgClass: 'hr-bgmi-ultimate',
    borderClass: 'border-[#f5cf6b]',
    selectedBorderClass: 'border-[#fff1a8] ring-2 ring-[#f5b727]',
    accentBarClass: 'bg-gradient-to-r from-[#d99516] via-[#ffe68a] to-[#d99516]',
    accentHex: '#f5c542',
    label: 'ULTIMATE',
    nameplateBadgeClass: 'bg-[#d49210] text-[#1a1102]',
    nameplateTopClass: 'bg-gradient-to-r from-transparent via-[#ffd966] to-transparent',
    rank: 6,
  },
  mythic: {
    tier: 'mythic',
    bgClass: 'hr-bgmi-mythic',
    borderClass: 'border-[#e0485e]',
    selectedBorderClass: 'border-[#ffbe3b] ring-2 ring-[#f5a623]',
    accentBarClass: 'bg-gradient-to-r from-[#9e162c] via-[#ff4b66] to-[#9e162c]',
    accentHex: '#f03e5a',
    label: 'MYTHIC',
    nameplateBadgeClass: 'bg-[#c91f3b] text-white',
    nameplateTopClass: 'bg-gradient-to-r from-transparent via-[#ff526d] to-transparent',
    rank: 5,
  },
  legendary: {
    tier: 'legendary',
    bgClass: 'hr-bgmi-legendary',
    borderClass: 'border-[#d657c9]',
    selectedBorderClass: 'border-[#ffbe3b] ring-2 ring-[#f5a623]',
    accentBarClass: 'bg-gradient-to-r from-[#7d1f7c] via-[#f066e4] to-[#7d1f7c]',
    accentHex: '#e056d6',
    label: 'LEGENDARY',
    nameplateBadgeClass: 'bg-[#a82ca3] text-white',
    nameplateTopClass: 'bg-gradient-to-r from-transparent via-[#f070e8] to-transparent',
    rank: 4,
  },
  epic: {
    tier: 'epic',
    bgClass: 'hr-bgmi-epic',
    borderClass: 'border-[#9a5ce6]',
    selectedBorderClass: 'border-[#ffbe3b] ring-2 ring-[#f5a623]',
    accentBarClass: 'bg-gradient-to-r from-[#50238a] via-[#b47aff] to-[#50238a]',
    accentHex: '#a366ff',
    label: 'EPIC',
    nameplateBadgeClass: 'bg-[#7638c7] text-white',
    nameplateTopClass: 'bg-gradient-to-r from-transparent via-[#be8aff] to-transparent',
    rank: 3,
  },
  rare: {
    tier: 'rare',
    bgClass: 'hr-bgmi-rare',
    borderClass: 'border-[#4a90e2]',
    selectedBorderClass: 'border-[#ffbe3b] ring-2 ring-[#f5a623]',
    accentBarClass: 'bg-gradient-to-r from-[#1e4a85] via-[#66b2ff] to-[#1e4a85]',
    accentHex: '#4da3ff',
    label: 'RARE',
    nameplateBadgeClass: 'bg-[#2a6bc2] text-white',
    nameplateTopClass: 'bg-gradient-to-r from-transparent via-[#73b8ff] to-transparent',
    rank: 2,
  },
  common: {
    tier: 'common',
    bgClass: 'hr-bgmi-common',
    borderClass: 'border-[#6b7785]',
    selectedBorderClass: 'border-[#ffbe3b] ring-2 ring-[#f5a623]',
    accentBarClass: 'bg-gradient-to-r from-[#3a424d] via-[#8d99a6] to-[#3a424d]',
    accentHex: '#8d99a6',
    label: 'CLASSIC',
    nameplateBadgeClass: 'bg-[#4f5966] text-white',
    nameplateTopClass: 'bg-gradient-to-r from-transparent via-[#9ea9b5] to-transparent',
    rank: 1,
  },
};

export function getBgmiTileClasses(
  rarity?: string | null,
  isXSuit = false,
  isMaxed = false,
  xSuitLevel = 1,
): BgmiTileStyle {
  const tier = resolveBgmiTier(rarity, { isXSuit, isMaxed, xSuitLevel });
  return TIER_STYLES[tier];
}

export function getRarityRank(rarity?: string | null, isXSuit = false, xSuitLevel = 1): number {
  return getBgmiTileClasses(rarity, isXSuit, xSuitLevel >= 5, xSuitLevel).rank;
}
