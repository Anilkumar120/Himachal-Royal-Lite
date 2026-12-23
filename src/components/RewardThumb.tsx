import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_SKIN_CATALOG,
  VEHICLE_SKIN_CATALOG,
  type CreatureId,
  type EmoteId,
  type PetId,
  type PetVariantId,
  type RewardKind,
  type SkinRarity,
  type VehicleKind,
} from '../shared/types.ts';
import {
  cancelRewardThumbnail,
  formatSkinColor,
  getCachedRewardThumbnail,
  requestRewardThumbnail,
  type RewardVisualSpec,
} from '../game/rewardPreview3d.ts';
import { onGlbTemplatesReady } from '../game/glbCharacter.ts';
import { EmoteIcon, PetPortraitIcon, SkinItemIcon } from './GameItemIcons.tsx';

export interface RewardThumbProps {
  kind: RewardKind | 'crate' | 'pet' | 'supply';
  skinId?: string;
  vehicleSkinId?: string;
  vehicleKind?: VehicleKind;
  emoteId?: EmoteId;
  creatureId?: CreatureId;
  petId?: PetId;
  petVariant?: PetVariantId;
  supplyType?: 'starforge_stone' | 'star_fragment' | 'paint';
  xSuitLevel?: number;
  amount?: number;
  crateType?: 'classic' | 'premium';
  isRebate?: boolean;
  rarity?: SkinRarity;
  alt?: string;
  className?: string;
  /** Render immediately without waiting for IntersectionObserver */
  eager?: boolean;
}

export const RewardThumb: React.FC<RewardThumbProps> = ({
  kind,
  skinId,
  vehicleSkinId,
  vehicleKind,
  emoteId,
  creatureId,
  petId,
  petVariant,
  supplyType,
  xSuitLevel,
  amount,
  crateType,
  isRebate,
  rarity,
  alt = '',
  className = 'h-full w-full',
  eager = false,
}) => {
  const skin = useMemo(
    () => (skinId ? ALL_SKIN_CATALOG.find((s) => s.id === skinId) : undefined),
    [skinId]
  );
  const vehSkin = useMemo(
    () => (vehicleSkinId ? VEHICLE_SKIN_CATALOG.find((v) => v.id === vehicleSkinId) : undefined),
    [vehicleSkinId]
  );

  // Pick a matching creature for gendered outfit thumbnails so female outfits show on a female operator
  const resolvedCreature: CreatureId = useMemo(() => {
    if (creatureId) return creatureId;
    if (skin?.linkedCreatureId) return skin.linkedCreatureId;
    if (skin?.gender === 'female') return 'woman_solar_valkyrie';
    if (skin?.gender === 'male') return 'commando';
    return 'commando';
  }, [creatureId, skin]);

  const cacheKey = useMemo(() => {
    if (kind === 'skin') return `skin:${skinId ?? 'none'}:${resolvedCreature}:${xSuitLevel ?? 1}`;
    if (kind === 'vehicle_skin')
      return `veh:${vehicleSkinId ?? 'def'}:${vehicleKind ?? vehSkin?.preferredVehicleKind ?? 'thar'}`;
    if (kind === 'emote') return `emote:${emoteId ?? 'wave'}:${resolvedCreature}`;
    if (kind === 'pet') return `pet:${petId ?? 'none'}:${petVariant ?? 'default'}`;
    if (kind === 'supply') return `supply:${supplyType ?? 'starforge_stone'}`;
    if (kind === 'crate') return `crate:${crateType ?? 'classic'}`;
    if (kind === 'coins') return `coins:${isRebate ? 'rebate' : 'std'}:${isRebate ? amount ?? 60 : (amount ?? 60) >= 250 ? 'lg' : 'sm'}`;
    return `${kind}`;
  }, [kind, skinId, resolvedCreature, xSuitLevel, vehicleSkinId, vehicleKind, vehSkin, emoteId, petId, petVariant, supplyType, crateType, isRebate, amount]);

  const [src, setSrc] = useState<string>(() => getCachedRewardThumbnail(cacheKey) ?? '');
  const [failed, setFailed] = useState(false);
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFailed(false);
    const cached = getCachedRewardThumbnail(cacheKey);
    if (cached !== undefined) {
      setSrc(cached);
      return;
    }
    setSrc('');

    let cancelled = false;
    const spec: RewardVisualSpec = {
      kind,
      skinId,
      vehicleSkinId,
      vehicleKind: vehicleKind ?? vehSkin?.preferredVehicleKind,
      emoteId,
      creatureId: resolvedCreature,
      petId,
      petVariant,
      supplyType,
      xSuitLevel,
      amount,
      crateType,
      isRebate,
      rarity: rarity ?? skin?.rarity ?? vehSkin?.rarity,
    };

    let requested = false;
    const startBake = () => {
      requested = true;
      requestRewardThumbnail(cacheKey, spec, eager).then((url) => {
        if (!cancelled && url) setSrc(url);
      });
    };

    if (eager || typeof IntersectionObserver === 'undefined' || !hostRef.current) {
      startBake();
      return () => {
        cancelled = true;
        if (requested) cancelRewardThumbnail(cacheKey);
      };
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          obs.disconnect();
          startBake();
        }
      },
      { rootMargin: '160px' }
    );
    obs.observe(hostRef.current);
    const unsubGlb = onGlbTemplatesReady(() => {
      if (!cancelled) startBake();
    });
    return () => {
      cancelled = true;
      if (requested) cancelRewardThumbnail(cacheKey);
      unsubGlb();
      obs.disconnect();
    };
  }, [
    cacheKey,
    eager,
    kind,
    skinId,
    vehicleSkinId,
    vehicleKind,
    vehSkin,
    emoteId,
    resolvedCreature,
    amount,
    crateType,
    isRebate,
    rarity,
    skin,
    petId,
    petVariant,
    supplyType,
    xSuitLevel,
  ]);

  const renderFallback = () => {
    if (kind === 'pet' && petId) {
      return <PetPortraitIcon petId={petId} variantId={petVariant} className="h-[80%] w-[80%]" />;
    }
    if (kind === 'supply') {
      const isStone = supplyType === 'starforge_stone';
      const isPaint = supplyType === 'paint';
      return (
        <svg viewBox="0 0 64 64" className="h-[74%] w-[74%]" aria-hidden="true">
          {isPaint ? (
            <>
              <rect x="20" y="16" width="24" height="34" rx="4" fill="#2563eb" stroke="#93c5fd" strokeWidth="2.4" />
              <rect x="18" y="12" width="28" height="7" rx="2" fill="#e2e8f0" />
            </>
          ) : (
            <polygon
              points={isStone ? '32,6 42,20 58,24 46,36 50,52 32,44 14,52 18,36 6,24 22,20' : '32,6 52,32 32,58 12,32'}
              fill="#eab308"
              stroke="#fef08a"
              strokeWidth="2.5"
            />
          )}
        </svg>
      );
    }
    if (kind === 'skin' && (skin || skinId)) {
      return (
        <SkinItemIcon
          skin={skin}
          skinId={skinId}
          weaponId={skin?.previewWeaponId}
          className="h-[84%] w-[84%] object-contain"
        />
      );
    }
    if (kind === 'emote' && emoteId) {
      return <EmoteIcon emoteId={emoteId} className="h-[68%] w-[68%]" />;
    }
    if (kind === 'vehicle_skin') {
      const p = formatSkinColor(vehSkin?.primaryHex, '#334155');
      const a = formatSkinColor(vehSkin?.accentHex, '#f59e0b');
      return (
        <svg viewBox="0 0 64 40" className="h-[76%] w-[86%]" aria-hidden="true">
          <path d="M8 26 L13 15 L25 11 L43 11 L52 17 L57 22 L57 28 L8 28 Z" fill={p} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <path d="M21 15 L26 12.5 L40 12.5 L46 17 L19 17 Z" fill="#0f172a" />
          <circle cx="19" cy="29" r="6" fill="#09090b" stroke="#cbd5e1" strokeWidth="2" />
          <circle cx="46" cy="29" r="6" fill="#09090b" stroke="#cbd5e1" strokeWidth="2" />
          <line x1="12" y1="22" x2="52" y2="22" stroke={a} strokeWidth="1.6" />
        </svg>
      );
    }
    if (kind === 'coins') {
      if (isRebate) {
        return (
          <svg viewBox="0 0 64 48" className="h-[74%] w-[86%]" aria-hidden="true">
            <rect x="6" y="10" width="44" height="24" rx="3" transform="rotate(-10 28 22)" fill="#7f1d1d" stroke="#facc15" strokeWidth="2.2" />
            <rect x="14" y="15" width="44" height="24" rx="3" transform="rotate(6 36 27)" fill="#991b1b" stroke="#fef08a" strokeWidth="2.2" />
            <text x="36" y="31" textAnchor="middle" fill="#fef08a" fontSize="13" fontWeight="900">RP</text>
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 64 64" className="h-[74%] w-[74%]" aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="#eab308" stroke="#fef08a" strokeWidth="3" />
          <circle cx="32" cy="32" r="16" fill="#ca8a04" stroke="#78350f" strokeWidth="2" />
          <text x="32" y="39" textAnchor="middle" fill="#451a03" fontSize="22" fontWeight="900">C</text>
        </svg>
      );
    }
    if (kind === 'classic_coupon' || kind === 'premium_coupon') {
      const prem = kind === 'premium_coupon';
      return (
        <svg viewBox="0 0 64 44" className="h-[72%] w-[86%]" aria-hidden="true">
          <rect x="4" y="6" width="56" height="32" rx="4" fill={prem ? '#4c1d95' : '#0c4a6e'} stroke={prem ? '#facc15' : '#38bdf8'} strokeWidth="2.2" />
          <line x1="20" y1="8" x2="20" y2="36" stroke="#e2e8f0" strokeOpacity="0.45" strokeDasharray="3 3" strokeWidth="1.5" />
          <rect x="8" y="16" width="8" height="10" fill={prem ? '#facc15' : '#38bdf8'} />
          <text x="41" y="26" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800">{prem ? 'PREM' : 'CLSC'}</text>
        </svg>
      );
    }
    if (kind === 'rp_card' || kind === 'xp_card') {
      const isRp = kind === 'rp_card';
      return (
        <svg viewBox="0 0 64 64" className="h-[76%] w-[76%]" aria-hidden="true">
          <polygon points="32,6 54,19 54,45 32,58 10,45 10,19" fill={isRp ? '#1e293b' : '#064e3b'} stroke={isRp ? '#facc15' : '#34d399'} strokeWidth="3" />
          <text x="32" y="38" textAnchor="middle" fill={isRp ? '#facc15' : '#6ee7b7'} fontSize="18" fontWeight="900">{isRp ? 'RP' : '2X'}</text>
        </svg>
      );
    }
    const prem = crateType === 'premium';
    return (
      <svg viewBox="0 0 64 54" className="h-[78%] w-[82%]" aria-hidden="true">
        <rect x="8" y="16" width="48" height="30" rx="3" fill={prem ? '#2e1065' : '#0f172a'} stroke={prem ? '#facc15' : '#38bdf8'} strokeWidth="2.4" />
        <rect x="6" y="10" width="52" height="10" rx="2" fill={prem ? '#581c87' : '#1e293b'} stroke={prem ? '#facc15' : '#38bdf8'} strokeWidth="2" />
        <rect x="26" y="23" width="12" height="10" rx="1.5" fill={prem ? '#facc15' : '#38bdf8'} />
      </svg>
    );
  };

  return (
    <div
      ref={hostRef}
      className={`relative flex items-center justify-center overflow-hidden select-none ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-contain pointer-events-none"
        />
      ) : (
        renderFallback()
      )}
    </div>
  );
};
