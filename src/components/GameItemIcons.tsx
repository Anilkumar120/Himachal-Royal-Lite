import React from 'react';
import {
  ALL_SKIN_CATALOG,
  CREATURE_CATALOG,
  EMOTE_CATALOG,
  PET_CATALOG,
  type CreatureSpec,
  type EmoteId,
  type LootKind,
  type PetId,
  type PetVariantId,
  type SkinCategory,
  type SkinItem,
  type WeaponId,
} from '../shared/types.ts';
import { WeaponSilhouette } from './WeaponSilhouette.tsx';
import { getArchetypeFaceKey, type FaceArchetypeKey } from '../game/faceTextures.ts';
import faceCarloUrl from '../assets/images/face_carlo_1797595052826.jpg';
import faceAndyUrl from '../assets/images/face_andy_1797595053682.jpg';
import faceSaraUrl from '../assets/images/face_sara_1797595083066.jpg';
import faceEmiliaUrl from '../assets/images/face_emilia_1797595085439.jpg';
import faceVerdantUrl from '../assets/images/face_verdant_1797595084856.jpg';

const ARCHETYPE_PORTRAIT_URLS: Record<FaceArchetypeKey, string> = {
  victor: '/assets/aistudio/media_eae512c290d29fd1e772bea035957c1d_eae512c2.jpg',
  carlo: faceCarloUrl,
  andy: faceAndyUrl,
  sara: faceSaraUrl,
  emilia: faceEmiliaUrl,
  verdant: faceVerdantUrl,
};

function hexCss(hex?: number, fallback = '#64748b'): string {
  if (typeof hex !== 'number' || !Number.isFinite(hex)) return fallback;
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}

export interface SkinItemIconProps {
  skin?: SkinItem;
  skinId?: string;
  category?: SkinCategory;
  weaponId?: WeaponId;
  className?: string;
}

export const SkinItemIcon: React.FC<SkinItemIconProps> = ({
  skin,
  skinId,
  category,
  weaponId = 'm416lite',
  className = 'h-12 w-12',
}) => {
  const resolved = skin ?? (skinId ? ALL_SKIN_CATALOG.find((s) => s.id === skinId) : undefined);
  const cat: SkinCategory = resolved?.category ?? category ?? 'outfit';
  const primary = resolved ? hexCss(resolved.primaryHex) : '#334155';
  const secondary = resolved ? hexCss(resolved.secondaryHex) : '#1e293b';
  const accent = resolved ? hexCss(resolved.accentHex) : '#f59e0b';
  const id = resolved?.id ?? skinId ?? '';

  if (cat === 'gun') {
    const isGlacier = id.includes('glacier');
    const isArcane = id.includes('arcane');
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-slate-950/90 p-1 ${className}`}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background: isGlacier
              ? 'radial-gradient(circle at 30% 30%, #7dd3fc, transparent 70%)'
              : isArcane
              ? 'radial-gradient(circle at 70% 30%, #f59e0b, transparent 70%)'
              : `radial-gradient(circle at 50% 40%, ${accent}, transparent 75%)`,
          }}
        />
        <WeaponSilhouette
          weaponId={weaponId}
          className="relative z-10 h-full w-full"
        />
      </div>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`bg_${cat}_${id || 'def'}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={secondary} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="10"
        fill={`url(#bg_${cat}_${id || 'def'})`}
        stroke={accent}
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />

      {cat === 'helmet' && (
        <g>
          <path
            d="M14 35 C14 19 22 12 32 12 C42 12 50 19 50 35 L48 42 L16 42 Z"
            fill={primary}
            stroke="#0f172a"
            strokeWidth="2"
          />
          <path d="M15 33 Q32 29 49 33" fill="none" stroke={accent} strokeWidth="2.5" />
          {id.includes('spetsnaz') || id.includes('lv3') ? (
            <g>
              <path
                d="M17 34 L47 34 L46 50 L36 53 L28 53 L18 50 Z"
                fill={secondary}
                stroke="#0f172a"
                strokeWidth="1.8"
              />
              <rect x="21" y="39" width="22" height="4.5" rx="2" fill="#020617" stroke={accent} strokeWidth="1" />
            </g>
          ) : (
            <path d="M22 42 L25 51 M42 42 L39 51" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
          )}
          <rect x="28" y="15" width="8" height="5" rx="1" fill={accent} />
        </g>
      )}

      {cat === 'cap' && (
        <g>
          <path
            d="M15 38 C15 23 22 17 32 17 C42 17 49 23 49 38 Z"
            fill={primary}
            stroke="#0f172a"
            strokeWidth="1.8"
          />
          <rect x="15" y="33" width="34" height="5" rx="1.5" fill={accent} />
          {id.includes('kullu') && (
            <path
              d="M17 35.5 L21 33.5 L25 37 L29 33.5 L33 37 L37 33.5 L41 37 L45 33.5"
              fill="none"
              stroke="#fef08a"
              strokeWidth="1.4"
            />
          )}
          <path
            d="M15 38 Q34 45 55 41 Q45 36 15 38 Z"
            fill={secondary}
            stroke="#0f172a"
            strokeWidth="1.4"
          />
          <circle cx="32" cy="17" r="2.2" fill={accent} />
        </g>
      )}

      {cat === 'outfit' && (
        <g>
          <path
            d="M21 13 L27 16 L32 19 L37 16 L43 13 L53 20 L49 32 L44 30 L43 52 L21 52 L20 30 L15 32 L11 20 Z"
            fill={primary}
            stroke="#0f172a"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M27 16 L32 25 L37 16" fill="none" stroke={accent} strokeWidth="2.2" />
          <rect x="29" y="25" width="6" height="24" rx="1.5" fill={secondary} />
          <rect x="24" y="31" width="16" height="4" rx="1" fill={accent} />
        </g>
      )}

      {cat === 'pants' && (
        <g>
          <rect x="20" y="12" width="24" height="6" rx="1.5" fill={secondary} />
          <rect x="29" y="13" width="6" height="4" rx="1" fill={accent} />
          <path
            d="M20 18 L44 18 L46 53 L35 53 L32 32 L29 53 L18 53 Z"
            fill={primary}
            stroke="#0f172a"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="19" y="29" width="6" height="9" rx="1.2" fill={secondary} stroke={accent} strokeWidth="0.9" />
          <rect x="39" y="29" width="6" height="9" rx="1.2" fill={secondary} stroke={accent} strokeWidth="0.9" />
        </g>
      )}

      {cat === 'bag' && (
        <g>
          <path d="M24 16 C24 11 40 11 40 16" fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <rect x="16" y="17" width="32" height="34" rx="8" fill={primary} stroke="#0f172a" strokeWidth="1.8" />
          <path d="M16 25 Q32 31 48 25 L48 19 Q32 15 16 19 Z" fill={secondary} />
          <rect x="21" y="34" width="22" height="12" rx="3" fill={secondary} stroke={accent} strokeWidth="1.2" />
          <rect x="29" y="26" width="6" height="4" rx="1" fill={accent} />
        </g>
      )}

      {cat === 'parachute' && (
        <g>
          <path
            d="M11 30 C13 15 24 12 32 12 C40 12 51 15 53 30 Q43 26 32 28 Q21 26 11 30 Z"
            fill={primary}
            stroke="#0f172a"
            strokeWidth="1.6"
          />
          <path d="M23 13 C25 19 25 24 25 27 M41 13 C39 19 39 24 39 27 M32 12 L32 28" stroke={accent} strokeWidth="1.8" />
          <path d="M13 30 L32 51 M23 28 L32 51 M41 28 L32 51 M51 30 L32 51" stroke="#cbd5e1" strokeWidth="1.1" />
          <rect x="29" y="48" width="6" height="6" rx="1.5" fill={secondary} stroke={accent} strokeWidth="1" />
        </g>
      )}

      {cat === 'xsuit' && (
        <g>
          {/* Mythic Wings + Armor Chestplate + Halo */}
          <path d="M8 22 L22 28 L20 38 L10 34 Z M56 22 L42 28 L44 38 L54 34 Z" fill={accent} fillOpacity="0.85" />
          <path
            d="M21 15 L32 20 L43 15 L48 25 L43 52 L21 52 L16 25 Z"
            fill={primary}
            stroke={accent}
            strokeWidth="1.8"
          />
          <polygon points="32,24 37,31 32,38 27,31" fill={accent} />
          <path d="M23 11 Q32 7 41 11" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {cat === 'plane' && (
        <g>
          <path d="M10 35 L29 28 L29 14 L35 14 L35 28 L54 35 L54 39 L35 35 L35 47 L42 51 L42 54 L32 52 L22 54 L22 51 L29 47 L29 35 L10 39 Z" fill={primary} stroke={accent} strokeWidth="1.4" strokeLinejoin="round" />
          <line x1="16" y1="36" x2="48" y2="36" stroke={accent} strokeWidth="1.6" />
        </g>
      )}

      {cat === 'throwable' && (
        <g>
          <rect x="27" y="12" width="10" height="7" rx="1.5" fill={accent} stroke="#0f172a" strokeWidth="1.4" />
          <path d="M36 14 L46 21 L44 26 L36 20 Z" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="24" cy="15" r="3.2" fill="none" stroke="#facc15" strokeWidth="1.8" />
          <ellipse cx="32" cy="37" rx="14" ry="17" fill={primary} stroke={accent} strokeWidth="1.8" />
          <line x1="19" y1="31" x2="45" y2="31" stroke={secondary} strokeWidth="2" />
          <line x1="19" y1="43" x2="45" y2="43" stroke={secondary} strokeWidth="2" />
        </g>
      )}
    </svg>
  );
};

export interface CreaturePortraitIconProps {
  creature?: CreatureSpec;
  creatureId?: string;
  faceDataUrl?: string;
  className?: string;
}

export const CreaturePortraitIcon: React.FC<CreaturePortraitIconProps> = ({
  creature,
  creatureId,
  faceDataUrl,
  className = 'h-12 w-12',
}) => {
  const spec =
    creature ??
    CREATURE_CATALOG.find((c) => c.id === creatureId) ??
    CREATURE_CATALOG[0];
  const primary = hexCss(spec.primaryHex);
  const secondary = hexCss(spec.secondaryHex);
  const accent = hexCss(spec.accentHex);
  const skin = hexCss(spec.skinToneHex, '#e2b290');
  const hair = hexCss(spec.hairHex, '#18181b');
  const hair2 = hexCss(spec.secondaryHairHex, hair);

  if (faceDataUrl) {
    return (
      <div className={`relative overflow-hidden rounded-lg border border-amber-400/60 bg-slate-900 ${className}`}>
        <img src={faceDataUrl} alt={spec.name} className="h-full w-full object-cover" />
      </div>
    );
  }

  const portraitUrl = ARCHETYPE_PORTRAIT_URLS[getArchetypeFaceKey(spec.id)];
  if (portraitUrl) {
    return (
      <div className={`relative overflow-hidden rounded-lg border border-amber-400/60 bg-slate-900 ${className}`}>
        <img
          src={portraitUrl}
          alt={spec.name}
          className="h-full w-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`cr_${spec.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={secondary} stopOpacity="0.65" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="10" fill={`url(#cr_${spec.id})`} stroke={accent} strokeOpacity="0.45" strokeWidth="1.5" />

      {/* Back Hair for longer hairstyles */}
      {(spec.hairStyle === 'long_straight' || spec.hairStyle === 'flame_long') && (
        <path
          d="M16 24 C14 36 14 48 18 54 L46 54 C50 48 50 36 48 24 C46 14 18 14 16 24 Z"
          fill={spec.hairStyle === 'flame_long' ? hair2 : hair}
        />
      )}
      {spec.hairStyle === 'wavy_bob' && (
        <path d="M17 24 C15 35 18 42 22 44 L42 44 C46 42 49 35 47 24 Z" fill={hair2} />
      )}

      {/* Shoulders / Outfit Torso */}
      <path d="M12 60 C13 46 21 43 32 43 C43 43 51 46 52 60 Z" fill={primary} stroke="#0f172a" strokeWidth="1.5" />
      <path d="M26 44 L32 52 L38 44" fill="none" stroke={accent} strokeWidth="2.2" />

      {/* Neck & Sculpted Jaw */}
      <rect x="28" y="36" width="8" height="9" rx="3" fill={skin} />
      <path d="M22 25 C22 17 42 17 42 25 L41 34 C41 38 36 41 32 41 C28 41 23 38 23 34 Z" fill={skin} />

      {/* Top Hair */}
      <path d="M21 26 C21 15 43 15 43 26 C40 21 24 21 21 26 Z" fill={hair} />

      {/* Headwear / Hat */}
      {spec.hatStyle === 'spetsnaz' && (
        <g>
          <path d="M19 25 C19 14 45 14 45 25 Z" fill="#334155" stroke="#0f172a" strokeWidth="1.4" />
          <path d="M21 25 L43 25 L42 38 L22 38 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="1.2" />
          <rect x="25" y="28" width="14" height="3.2" rx="1.2" fill="#020617" />
        </g>
      )}
      {spec.hatStyle === 'boonie' && (
        <g>
          <ellipse cx="32" cy="21" rx="16" ry="3.2" fill={primary} stroke="#0f172a" strokeWidth="1.2" />
          <path d="M22 20 L24 13 L40 13 L42 20 Z" fill={secondary} stroke="#0f172a" strokeWidth="1.2" />
        </g>
      )}
      {(spec.hatStyle === 'cap' || spec.hatStyle === 'pahadi_crown') && (
        <g>
          <path d="M21 22 C21 14 43 14 43 22 Z" fill={primary} stroke="#0f172a" strokeWidth="1.2" />
          <rect x="21" y="19" width="22" height="3.2" fill={accent} />
        </g>
      )}
      {spec.hatStyle === 'halo_crown' && (
        <path d="M20 17 L24 10 L28 15 L32 8 L36 15 L40 10 L44 17" fill="none" stroke="#facc15" strokeWidth="2" />
      )}

      {/* Facial Features / Shades / Half-Mask */}
      {spec.hatStyle !== 'spetsnaz' && (
        <>
          {spec.hasShades ? (
            <g>
              <rect x="23" y="25" width="8" height="4.5" rx="1.5" fill="#09090b" stroke="#94a3b8" strokeWidth="0.9" />
              <rect x="33" y="25" width="8" height="4.5" rx="1.5" fill="#09090b" stroke="#94a3b8" strokeWidth="0.9" />
              <line x1="31" y1="27" x2="33" y2="27" stroke="#94a3b8" strokeWidth="1.1" />
            </g>
          ) : (
            <g>
              <circle cx="27.5" cy="27" r="1.5" fill="#1e293b" />
              <circle cx="36.5" cy="27" r="1.5" fill="#1e293b" />
            </g>
          )}
          {spec.hasHalfMask ? (
            <path d="M23 30 L41 30 L39 39 L32 41 L25 39 Z" fill="#0f172a" stroke={accent} strokeWidth="0.9" />
          ) : (
            <path d="M29 35 Q32 36.5 35 35" fill="none" stroke="#9f584f" strokeWidth="1.3" strokeLinecap="round" />
          )}
        </>
      )}
    </svg>
  );
};

export const PetPortraitIcon: React.FC<{
  petId: PetId;
  variantId?: PetVariantId;
  className?: string;
}> = ({ petId, variantId, className = 'h-11 w-11' }) => {
  if (petId === 'none') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <rect x="2" y="2" width="60" height="60" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
        <line x1="18" y1="18" x2="46" y2="46" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
        <circle cx="32" cy="32" r="16" fill="none" stroke="#475569" strokeWidth="3" />
      </svg>
    );
  }
  const spec = PET_CATALOG.find((p) => p.id === petId) ?? PET_CATALOG[0];
  const variant = spec.variants.find((v) => v.id === variantId) ?? spec.variants[0];
  const body = hexCss(variant?.bodyHex, '#cbd5e1');
  const scarf = hexCss(variant?.scarfHex, '#2563eb');
  const accent = hexCss(variant?.accentHex, '#38bdf8');

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="10" fill="#0b1322" stroke={accent} strokeOpacity="0.45" strokeWidth="1.5" />
      {petId === 'parrot' || petId === 'flamingo' || petId === 'stork' ? (
        <g>
          <path d="M22 52 C20 35 24 22 33 18 C42 18 45 28 42 52 Z" fill={body} />
          <path d="M38 21 L50 25 L39 28 Z" fill={petId === 'stork' ? '#f97316' : '#f59e0b'} />
          <circle cx="35" cy="23" r="2.2" fill="#0f172a" />
          <path d="M18 35 Q30 43 41 33" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
        </g>
      ) : petId === 'cyber_mech' ? (
        <g>
          <rect x="18" y="16" width="28" height="22" rx="6" fill={body} stroke={accent} strokeWidth="1.8" />
          <rect x="23" y="23" width="18" height="7" rx="2.5" fill="#020617" />
          <circle cx="28" cy="26.5" r="2" fill={accent} />
          <circle cx="36" cy="26.5" r="2" fill={accent} />
          <rect x="22" y="40" width="20" height="14" rx="4" fill={scarf} stroke={accent} strokeWidth="1.4" />
          <line x1="32" y1="10" x2="32" y2="16" stroke={accent} strokeWidth="2.5" />
          <circle cx="32" cy="9" r="2.5" fill={accent} />
        </g>
      ) : petId === 'bastet_cat' ? (
        <g>
          <path d="M22 55 C23 41 26 36 32 36 C38 36 41 41 42 55 Z" fill={body} />
          <path d="M22 39 L32 49 L42 39 L39 46 L32 51 L25 46 Z" fill={scarf} stroke={accent} strokeWidth="1.2" />
          <polygon points="21,24 22,9 29,19" fill={body} stroke={scarf} strokeWidth="0.9" />
          <polygon points="43,24 42,9 35,19" fill={body} stroke={scarf} strokeWidth="0.9" />
          <ellipse cx="32" cy="27" rx="11" ry="10.5" fill={body} />
          <ellipse cx="27.5" cy="26" rx="2.4" ry="1.4" fill="#fbbf24" />
          <ellipse cx="36.5" cy="26" rx="2.4" ry="1.4" fill="#fbbf24" />
          <line x1="27.5" y1="24.8" x2="27.5" y2="27.2" stroke="#09090b" strokeWidth="0.9" />
          <line x1="36.5" y1="24.8" x2="36.5" y2="27.2" stroke="#09090b" strokeWidth="0.9" />
        </g>
      ) : petId === 'frost_kitty' ? (
        <g>
          <path d="M16 55 C16 32 22 14 32 14 C42 14 48 32 48 55 Z" fill={scarf} stroke={accent} strokeWidth="2" />
          <circle cx="32" cy="30" r="11" fill={body} />
          <circle cx="28" cy="29" r="2" fill="#0f172a" />
          <circle cx="36" cy="29" r="2" fill="#0f172a" />
          <polygon points="30.5,32 33.5,32 32,34" fill="#fb7185" />
          <path d="M26 42 L32 46 L38 42" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ) : petId === 'mini_dino' ? (
        <g>
          <path d="M20 55 C19 42 22 31 32 30 C42 31 45 42 44 55 Z" fill={body} />
          <ellipse cx="32" cy="45" rx="7" ry="9" fill={scarf} />
          <ellipse cx="32" cy="25" rx="13" ry="10.5" fill={body} />
          <polygon points="28,15 31,10 34,15" fill={accent} />
          <circle cx="27" cy="24" r="2.2" fill="#0f172a" />
          <circle cx="37" cy="24" r="2.2" fill="#0f172a" />
          <path d="M25 30 Q32 33 39 30" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ) : petId === 'astro_bot' ? (
        <g>
          <line x1="32" y1="8" x2="32" y2="15" stroke={scarf} strokeWidth="2.5" />
          <circle cx="32" cy="8" r="2.4" fill={accent} />
          <circle cx="32" cy="28" r="14" fill={body} stroke={scarf} strokeWidth="2.4" />
          <rect x="21" y="21" width="22" height="12" rx="6" fill="#090d16" />
          <circle cx="27.5" cy="27" r="2.4" fill={accent} />
          <circle cx="36.5" cy="27" r="2.4" fill={accent} />
          <rect x="23" y="42" width="18" height="12" rx="5" fill={scarf} stroke={body} strokeWidth="1.6" />
        </g>
      ) : petId === 'himalayan_pony' ? (
        <g>
          <path d="M18 52 L22 34 L34 22 L44 26 L42 36 L44 52 Z" fill={body} />
          <path d="M30 22 L38 15 L36 25 Z" fill={scarf} />
          <path d="M20 36 L34 20" stroke={accent} strokeWidth="4" strokeLinecap="round" />
          <circle cx="38" cy="26" r="2" fill="#0f172a" />
        </g>
      ) : (
        <g>
          {/* Snow Leopard / Frost Fox Cub */}
          <path d="M18 54 C19 42 25 39 32 39 C39 39 45 42 46 54 Z" fill={body} />
          <path d="M22 41 L32 48 L42 41 L39 49 L32 52 L25 49 Z" fill={scarf} />
          <polygon points="18,24 22,12 28,22" fill={body} />
          <polygon points="46,24 42,12 36,22" fill={body} />
          <ellipse cx="32" cy="30" rx="14" ry="11.5" fill={body} />
          <ellipse cx="32" cy="35" rx="6" ry="4.5" fill="#f1f5f9" />
          <polygon points="30,33 34,33 32,35.5" fill="#0f172a" />
          <circle cx="26.5" cy="28" r="2.1" fill="#0f172a" />
          <circle cx="37.5" cy="28" r="2.1" fill="#0f172a" />
          <circle cx="26" cy="27.3" r="0.7" fill="#ffffff" />
          <circle cx="37" cy="27.3" r="0.7" fill="#ffffff" />
        </g>
      )}
    </svg>
  );
};

export const MatchItemIcon: React.FC<{
  kind: LootKind | string;
  className?: string;
}> = ({ kind, className = 'h-7 w-7' }) => {
  switch (kind) {
    case 'medkit':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="4" y="9" width="28" height="21" rx="3.5" fill="#1e293b" stroke="#f97316" strokeWidth="1.6" />
          <path d="M13 9 V6 H23 V9" fill="none" stroke="#94a3b8" strokeWidth="2" />
          <rect x="16" y="14" width="4" height="11" rx="0.8" fill="#ef4444" />
          <rect x="12.5" y="17.5" width="11" height="4" rx="0.8" fill="#ef4444" />
        </svg>
      );
    case 'firstaid':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="5" y="8" width="26" height="21" rx="4" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.5" />
          <rect x="16" y="13" width="4" height="11" rx="0.8" fill="#dc2626" />
          <rect x="12.5" y="16.5" width="11" height="4" rx="0.8" fill="#dc2626" />
        </svg>
      );
    case 'bandage':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="15" cy="18" r="9" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.6" />
          <circle cx="15" cy="18" r="3.2" fill="#94a3b8" />
          <path d="M18 26 L30 22 L28 16 L18 19" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
        </svg>
      );
    case 'cooldrink':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="11" y="6" width="14" height="24" rx="3" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.4" />
          <rect x="11" y="13" width="14" height="8" fill="#0f172a" />
          <polygon points="19,13 15,18 18,18 17,22 21,17 18,17" fill="#38bdf8" />
        </svg>
      );
    case 'painkiller':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="11" y="5" width="14" height="4" rx="1" fill="#e2e8f0" />
          <rect x="9" y="9" width="18" height="22" rx="3" fill="#b45309" stroke="#fbbf24" strokeWidth="1.4" />
          <rect x="11" y="14" width="14" height="11" rx="1" fill="#fef3c7" />
          <line x1="18" y1="16" x2="18" y2="23" stroke="#d97706" strokeWidth="2.2" />
          <line x1="14.5" y1="19.5" x2="21.5" y2="19.5" stroke="#d97706" strokeWidth="2.2" />
        </svg>
      );
    case 'frag':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="15" y="5" width="6" height="5" rx="1" fill="#94a3b8" />
          <circle cx="24" cy="9" r="3.5" fill="none" stroke="#eab308" strokeWidth="1.6" />
          <ellipse cx="18" cy="21" rx="9" ry="10.5" fill="#4d7c0f" stroke="#1e293b" strokeWidth="1.5" />
          <path d="M10 18 H26 M10 24 H26 M18 11 V31" stroke="#365314" strokeWidth="1.2" />
        </svg>
      );
    case 'smoke':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="14" y="5" width="8" height="4" rx="1" fill="#94a3b8" />
          <rect x="11" y="9" width="14" height="22" rx="3" fill="#475569" stroke="#0f172a" strokeWidth="1.4" />
          <rect x="11" y="15" width="14" height="6" fill="#38bdf8" />
        </svg>
      );
    case 'molotov':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M16 4 C19 4 21 6 19 9" fill="none" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="15.5" y="8" width="5" height="6" rx="1" fill="#d97706" />
          <path d="M12 16 L15 13 H21 L24 16 V29 C24 30.5 22.8 31.5 21.3 31.5 H14.7 C13.2 31.5 12 30.5 12 29 Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.4" />
          <path d="M12 22 H24 V28 H12 Z" fill="#facc15" fillOpacity="0.65" />
        </svg>
      );
    case 'ammo':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {[10, 18, 26].map((x) => (
            <g key={x}>
              <rect x={x - 2.3} y="15" width="4.6" height="15" rx="0.8" fill="#eab308" stroke="#713f12" strokeWidth="0.9" />
              <polygon points={`${x - 2.3},15 ${x + 2.3},15 ${x},7`} fill="#b45309" />
            </g>
          ))}
        </svg>
      );
    case 'jerrycan':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M9 10 L18 7 L27 10 V29 H9 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
          <rect x="12" y="13" width="12" height="12" fill="none" stroke="#fca5a5" strokeWidth="1.5" />
          <line x1="12" y1="13" x2="24" y2="25" stroke="#fca5a5" strokeWidth="1.5" />
          <line x1="24" y1="13" x2="12" y2="25" stroke="#fca5a5" strokeWidth="1.5" />
        </svg>
      );
    case 'repairkit':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="5" y="11" width="26" height="18" rx="3" fill="#334155" stroke="#94a3b8" strokeWidth="1.4" />
          <path d="M12 24 L24 14" stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="24" cy="14" r="3.2" fill="#f59e0b" />
        </svg>
      );
    case 'vest1':
    case 'vest2':
    case 'vest3':
    case 'armor': {
      const lv = kind === 'vest3' ? 3 : kind === 'vest2' ? 2 : 1;
      const fill = lv === 3 ? '#334155' : lv === 2 ? '#1e3a8a' : '#3f6212';
      const trim = lv === 3 ? '#f59e0b' : lv === 2 ? '#38bdf8' : '#a3e635';
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M11 6 H16 L18 11 L20 6 H25 L29 15 V29 H7 V15 Z" fill={fill} stroke={trim} strokeWidth="1.6" />
          <rect x="11" y="15" width="14" height="9" rx="1.5" fill="#0f172a" stroke={trim} strokeWidth="1" />
        </svg>
      );
    }
    case 'helmet1':
    case 'helmet2':
    case 'helmet3':
    case 'helmet': {
      const lv = kind === 'helmet3' ? 3 : kind === 'helmet2' ? 2 : 1;
      const fill = lv === 3 ? '#1e293b' : lv === 2 ? '#334155' : '#4d7c0f';
      const trim = lv === 3 ? '#f59e0b' : lv === 2 ? '#38bdf8' : '#a3e635';
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M7 22 C7 11 12 7 18 7 C24 7 29 11 29 22 Z" fill={fill} stroke={trim} strokeWidth="1.5" />
          {lv === 3 && (
            <>
              <rect x="9" y="20" width="18" height="9" rx="2" fill="#334155" stroke={trim} strokeWidth="1.2" />
              <rect x="12" y="23" width="12" height="2.6" rx="1" fill="#020617" />
            </>
          )}
        </svg>
      );
    }
    case 'bag1':
    case 'bag2':
    case 'bag3': {
      const lv = kind === 'bag3' ? 3 : kind === 'bag2' ? 2 : 1;
      const fill = lv === 3 ? '#7f1d1d' : lv === 2 ? '#854d0e' : '#365314';
      const trim = lv === 3 ? '#f59e0b' : lv === 2 ? '#facc15' : '#a3e635';
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="8" y="9" width="20" height="21" rx="5" fill={fill} stroke={trim} strokeWidth="1.5" />
          <rect x="12" y="19" width="12" height="8" rx="2" fill="#0f172a" fillOpacity="0.45" stroke={trim} strokeWidth="1" />
        </svg>
      );
    }
    case 'death_box':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="5" y="11" width="26" height="19" rx="2.5" fill="#78350f" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="5" y1="17" x2="31" y2="17" stroke="#f59e0b" strokeWidth="1.4" />
          <circle cx="18" cy="23" r="3.2" fill="#fbbf24" />
        </svg>
      );
    case 'red_dot':
    case 'holo_sight':
    case 'scope_2x':
    case 'scope_3x':
    case 'scope_4x':
    case 'scope4x':
    case 'scope_6x':
    case 'scope_8x':
    case 'scope_15x':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="5" y="14" width="26" height="9" rx="2.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="18" cy="18.5" r="7" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="18" cy="18.5" r="1.8" fill={kind === 'red_dot' || kind === 'holo_sight' ? '#ef4444' : '#38bdf8'} />
        </svg>
      );
    case 'suppressor':
    case 'compensator':
    case 'comp':
    case 'flash_hider':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="4" y="14" width="28" height="8" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="11" y1="14" x2="11" y2="22" stroke="#f59e0b" strokeWidth="1.4" />
          <line x1="25" y1="14" x2="25" y2="22" stroke="#f59e0b" strokeWidth="1.4" />
        </svg>
      );
    case 'ext_mag':
    case 'extmag':
    case 'quickdraw_mag':
    case 'ext_quickdraw_mag':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M12 6 H23 L25 27 L14 30 Z" fill="#334155" stroke="#a855f7" strokeWidth="1.5" />
          <line x1="13" y1="13" x2="23" y2="13" stroke="#a855f7" strokeWidth="1.3" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="7" y="10" width="22" height="16" rx="3" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="3.5" fill="#38bdf8" />
        </svg>
      );
  }
};

export const EmoteIcon: React.FC<{ emoteId: EmoteId; className?: string }> = ({
  emoteId,
  className = 'h-5 w-5',
}) => {
  const accent = EMOTE_CATALOG.find((e) => e.id === emoteId)?.accentHex ?? '#f59e0b';
  switch (emoteId) {
    case 'fire_attitude':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M16 4 C20 9 23 13 21.5 18.5 C23.5 16.5 24 14 23.5 12 C26.5 16 26 24 16 27 C7 24 6.5 16 10.5 11.5 C10 14 11 16 12.5 17 C11.5 12 13.5 8 16 4 Z" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M16 13 C18 16 18.5 19 16 22 C13.5 19 14 16 16 13 Z" fill="#fef08a" />
        </svg>
      );
    case 'disco_groove':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="8" r="2.8" fill="#fdf2f8" stroke={accent} strokeWidth="1.5" />
          <path d="M9 12 L15 14 L24 8 M16 14 L12 22 L9 27 M16 16 L21 21 L23 27" fill="none" stroke={accent} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="8" r="2" fill="#f472b6" />
        </svg>
      );
    case 'backflip_gun':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M7 21 A10 10 0 1 1 24 22" fill="none" stroke={accent} strokeWidth="2.1" strokeLinecap="round" strokeDasharray="4 2.2" />
          <polygon points="5,18 9,23 4,24" fill={accent} />
          <path d="M11 16 H22 L24 14 H26 M15 16 V20 M19 16 L20.5 19.5" fill="none" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="15" cy="11" r="2.2" fill={accent} />
        </svg>
      );
    case 'penguin_glide':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <ellipse cx="16" cy="17" rx="7" ry="9" fill="#0f172a" stroke={accent} strokeWidth="1.5" />
          <ellipse cx="16" cy="18.5" rx="4.2" ry="6.2" fill="#e2e8f0" />
          <circle cx="13.8" cy="12.5" r="1.1" fill="#0f172a" />
          <circle cx="18.2" cy="12.5" r="1.1" fill="#0f172a" />
          <polygon points="14.2,14.5 17.8,14.5 16,16.8" fill="#f59e0b" />
          <path d="M9 15 L4 18 M23 15 L28 18" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'frost_crown':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M6 21 L8 10 L13 15 L16 7 L19 15 L24 10 L26 21 Z" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="7" y="22" width="18" height="3.5" rx="1.4" fill={accent} />
          <circle cx="16" cy="14" r="1.6" fill="#e0f2fe" />
        </svg>
      );
    case 'snowboard_shred':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="8" r="3" fill="#e2e8f0" stroke={accent} strokeWidth="1.4" />
          <path d="M8 14 L15 13 L23 11 M16 13 L13 21 M17 14 L20 21" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <rect x="5" y="21.5" width="22" height="4" rx="2" transform="rotate(-8 16 23.5)" fill={accent} fillOpacity="0.85" />
        </svg>
      );
    case 'blizzard_howl':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="12" r="4.2" fill="#ede9fe" stroke={accent} strokeWidth="1.5" />
          <path d="M7 11 L11 16 M25 11 L21 16 M11 26 V17 H21 V26" fill="none" stroke={accent} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 7 Q7 5 9 8 M28 7 Q25 5 23 8" fill="none" stroke="#c4b5fd" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'blade_katana':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M6 25 L26 5" stroke="#f8fafc" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M6 25 L11 20" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="9" y1="18" x2="14" y2="23" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M8 10 Q16 6 24 14" fill="none" stroke={accent} strokeWidth="1.7" strokeDasharray="3 2" strokeLinecap="round" />
        </svg>
      );
    case 'champion_mvp':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M10 7 H22 V13 C22 17 19.5 19.5 16 19.5 C12.5 19.5 10 17 10 13 Z" fill={accent} fillOpacity="0.4" stroke={accent} strokeWidth="1.8" />
          <path d="M10 9 H6.5 C6.5 13 8 14.5 10 14.5 M22 9 H25.5 C25.5 13 24 14.5 22 14.5" fill="none" stroke={accent} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M16 19.5 V24 M11 25 H21" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'salute':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="14" cy="9" r="4" fill="#e2e8f0" stroke={accent} strokeWidth="1.4" />
          <path d="M9 26 V18 C9 15.5 11 14 14 14 H17 L24 10" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18 8 H24" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <rect x="10" y="15" width="8" height="11" rx="2" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.3" />
        </svg>
      );
    case 'victory_dance':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="8" r="3.6" fill="#fef3c7" stroke={accent} strokeWidth="1.4" />
          <path d="M7 11 L13 15 L19 15 L25 9" fill="none" stroke={accent} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 14 V21 L11 28 M16 21 L22 27" fill="none" stroke={accent} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 7 L8 5 M26 6 L28 4" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'clap':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M10 24 L14 12 C14.5 10.5 16.5 11 16.2 12.6 L14.5 22 Z" fill={accent} fillOpacity="0.85" />
          <path d="M22 24 L18 12 C17.5 10.5 15.5 11 15.8 12.6 L17.5 22 Z" fill="#fef08a" fillOpacity="0.9" />
          <path d="M12 7 L10 4 M16 6 V3 M20 7 L22 4" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M11 26 V15 C11 13.8 12.6 13.8 12.8 15 V19 L14 10 C14.2 8.8 15.8 8.8 16 10 V17 L17.5 9.5 C17.8 8.3 19.4 8.5 19.3 9.8 L18.3 17.5 L20.5 11.5 C21 10.4 22.4 11 22 12.2 L19.5 22 C18.8 25 16.6 26.5 14 26.5 Z" fill={accent} fillOpacity="0.3" stroke={accent} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M7 12 Q5 9 7 6 M24 10 Q26 7 24 4" fill="none" stroke={accent} strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'flex':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="9" r="3.4" fill="#e2e8f0" stroke={accent} strokeWidth="1.4" />
          <path d="M6 15 L9 9 L12 14 L20 14 L23 9 L26 15" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 14 L13 24 H19 L20 14" fill={accent} fillOpacity="0.3" stroke={accent} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'pushups':
    default:
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="24" cy="14" r="3.2" fill="#e2e8f0" stroke={accent} strokeWidth="1.4" />
          <path d="M5 23 L13 18 L22 16" fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M20 17 V24 M11 19 V24" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="4" y1="25" x2="28" y2="25" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
};

