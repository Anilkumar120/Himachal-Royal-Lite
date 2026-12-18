import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Coins,
  Crown,
  Disc3,
  Eye,
  Gift,
  Lock,
  Package,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Ticket,
  UserRound,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ALL_SKIN_CATALOG,
  CLASSIC_CRATE_COST,
  MAX_LEVEL,
  PREMIUM_CRATE_COST,
  ROYALE_PASS_TIERS,
  ROYAL_PASS_COST,
  ROYAL_PASS_PLUS_COST,
  RP_ELITE_PLUS_BONUS_LEVELS,
  RP_LEVEL_BUY_COST,
  RP_MISSION_CATALOG,
  RP_POINTS_PER_LEVEL,
  RP_RARITY_META,
  RP_SEASON_INFO,
  RP_SHOP_CATALOG,
  SPIN_UNIT_COST,
  VEHICLE_SKIN_CATALOG,
  XSUIT_CATALOG,
  computeRpLevel,
  getRpMissionProgress,
  getWorkshopUpgradeCost,
  isFemaleCreature,
  normalizeEquippedSkins,
  type CreatureId,
  type EmoteId,
  type EquippedSkins,
  type GrantedReward,
  type PlayerProfile,
  type RewardKind,
  type RoyalePassRewardEntry,
  type SkinCategory,
  type SkinGender,
  type SkinRarity,
  type VehicleKind,
} from '../shared/types.ts';
import type { RewardVisualSpec } from '../game/rewardPreview3d.ts';
import { gameAudio } from '../game/audio.ts';
import { ShowcaseStage3D } from './ShowcaseStage3D.tsx';
import { RewardThumb } from './RewardThumb.tsx';
import { CinematicRewardModal, type CinematicMode } from './CinematicRewardModal.tsx';
import { RoyalePassUpgradeModal } from './RoyalePassUpgradeModal.tsx';

export type ShopTab =
  | 'level_path'
  | 'royal_pass'
  | 'missions'
  | 'rp_shop'
  | 'workshop'
  | 'crates'
  | 'spin';

type ActiveRailTab = Exclude<ShopTab, 'level_path'>;

export interface ShopAndPassModalProps {
  user: PlayerProfile;
  authToken: string | null;
  initialTab?: ShopTab;
  isRotatedPortrait?: boolean;
  onUpdateUser: (next: PlayerProfile) => void;
  onEquipSlotSkin: (category: SkinCategory, skinId: string) => void;
  onSelectCreature?: (creatureId: CreatureId) => void;
  onEquipVehicleSkin?: (kind: VehicleKind, skinId: string) => void;
  onOpenGarage?: () => void;
  onOpenInventory?: () => void;
  onClose: () => void;
}

interface PreviewTarget {
  key: string;
  title: string;
  subtitle?: string;
  rarity: SkinRarity;
  gender?: SkinGender;
  upgradable?: boolean;
  spec: RewardVisualSpec;
  /** If tied to an RP tier cell, allows inline Claim CTA */
  rpLevel?: number;
  rpTrack?: 'free' | 'elite';
  skinId?: string;
  skinCategory?: SkinCategory;
  vehicleSkinId?: string;
  vehicleKind?: VehicleKind;
}

interface CinematicState {
  id: number;
  rewards: GrantedReward[];
  mode: CinematicMode;
  titleOverride?: string;
  openAgain?: () => void;
  openAgainLabel?: string;
}

const QUICK_JUMP_LEVELS = [10, 25, 40, 50, 75, 100] as const;
const FLOURISH_EMOTES: EmoteId[] = ['fire_attitude', 'blade_katana', 'champion_mvp', 'disco_groove'];
const MILESTONE_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

const TAB_TITLES: Record<ActiveRailTab, string> = {
  royal_pass: 'Level Rewards',
  missions: 'RP Missions',
  rp_shop: 'RP Redeem Shop',
  workshop: 'Workshop Forge',
  crates: 'Supply Crates',
  spin: 'Lucky Spin',
};

function applyOfflineReward(
  draft: PlayerProfile,
  entry: {
    id: string;
    kind: RewardKind;
    label: string;
    rarity: SkinRarity;
    amount: number;
    skinId?: string;
    vehicleSkinId?: string;
    vehicleKind?: VehicleKind;
    emoteId?: EmoteId;
    gender?: SkinGender;
  },
  source: string
): GrantedReward {
  const amt = Math.max(1, Math.floor(entry.amount || 1));
  if (entry.kind === 'coins') {
    draft.coins += amt;
    return { ...entry, amount: amt, source };
  }
  if (entry.kind === 'classic_coupon') {
    draft.classicCrateCoupons = (draft.classicCrateCoupons ?? 0) + amt;
    return { ...entry, amount: amt, source };
  }
  if (entry.kind === 'premium_coupon') {
    draft.premiumCrateCoupons = (draft.premiumCrateCoupons ?? 0) + amt;
    return { ...entry, amount: amt, source };
  }
  if (entry.kind === 'rp_card') {
    draft.rpPointCards = (draft.rpPointCards ?? 0) + amt;
    return { ...entry, amount: amt, source };
  }
  if (entry.kind === 'xp_card') {
    draft.xpCards = (draft.xpCards ?? 0) + amt;
    return { ...entry, amount: amt, source };
  }
  if (entry.kind === 'skin' && entry.skinId) {
    if (draft.unlockedSkins.includes(entry.skinId)) {
      const refund =
        entry.rarity === 'Conqueror'
          ? 240
          : entry.rarity === 'Mythic'
          ? 160
          : entry.rarity === 'Epic'
          ? 100
          : 55;
      draft.coins += refund;
      return { ...entry, amount: 1, isDuplicate: true, coinRefund: refund, source };
    }
    draft.unlockedSkins = [...draft.unlockedSkins, entry.skinId];
    return { ...entry, amount: 1, source };
  }
  if (entry.kind === 'vehicle_skin' && entry.vehicleSkinId) {
    if (draft.unlockedSkins.includes(entry.vehicleSkinId)) {
      const refund = 160;
      draft.coins += refund;
      return { ...entry, amount: 1, isDuplicate: true, coinRefund: refund, source };
    }
    draft.unlockedSkins = [...draft.unlockedSkins, entry.vehicleSkinId];
    return { ...entry, amount: 1, source };
  }
  return { ...entry, amount: amt, source };
}

function entryToPreview(
  entry: RoyalePassRewardEntry,
  rpLevel?: number,
  rpTrack?: 'free' | 'elite'
): PreviewTarget {
  const skin = entry.skinId ? ALL_SKIN_CATALOG.find((s) => s.id === entry.skinId) : undefined;
  const veh = entry.vehicleSkinId
    ? VEHICLE_SKIN_CATALOG.find((v) => v.id === entry.vehicleSkinId)
    : undefined;
  return {
    key: `${entry.id}:${rpLevel ?? 0}:${rpTrack ?? ''}`,
    title: skin?.name ?? veh?.name ?? entry.label,
    subtitle: rpLevel
      ? `RP Lv.${rpLevel} ${rpTrack === 'elite' ? 'Elite' : 'Free'}`
      : skin?.description,
    rarity: skin?.rarity ?? veh?.rarity ?? entry.rarity,
    gender: skin?.gender ?? entry.gender,
    upgradable: skin?.upgradable,
    spec: {
      kind: entry.kind,
      skinId: entry.skinId,
      vehicleSkinId: entry.vehicleSkinId,
      vehicleKind: entry.vehicleKind ?? veh?.preferredVehicleKind,
      emoteId: entry.emoteId,
      amount: entry.amount,
      isRebate: entry.isRebate,
      rarity: skin?.rarity ?? veh?.rarity ?? entry.rarity,
    },
    rpLevel,
    rpTrack,
    skinId: entry.skinId,
    skinCategory: skin?.category,
    vehicleSkinId: entry.vehicleSkinId,
    vehicleKind: entry.vehicleKind ?? veh?.preferredVehicleKind,
  };
}

function formatQty(entry: RoyalePassRewardEntry): string {
  if (entry.kind === 'coins') return String(entry.amount);
  if (entry.amount > 1) return String(entry.amount);
  return '';
}

function formatGenderTag(g?: SkinGender): string | null {
  if (g === 'female') return 'Female';
  if (g === 'male') return 'Male';
  return null;
}

interface RpCellProps {
  entry: RoyalePassRewardEntry;
  selected: boolean;
  locked: boolean;
  claimed: boolean;
  claimable: boolean;
  onClick: () => void;
}

const RpRewardCell: React.FC<RpCellProps> = ({
  entry,
  selected,
  locked,
  claimed,
  claimable,
  onClick,
}) => {
  const rm = RP_RARITY_META[entry.rarity];
  const qty = formatQty(entry);
  const gTag = entry.kind === 'skin' ? formatGenderTag(entry.gender) : null;
  const shimmer = claimable && (entry.rarity === 'Mythic' || entry.rarity === 'Conqueror');

  return (
    <button
      type="button"
      onClick={onClick}
      title={entry.label}
      className={`group relative flex h-full w-full items-center justify-center overflow-hidden rounded-[3px] border bg-gradient-to-b ${rm.bgFrom} ${rm.bgTo} transition ${
        selected
          ? 'border-amber-300 ring-1 ring-amber-300/90 brightness-115'
          : claimable
          ? 'border-amber-300/95 brightness-110'
          : rm.border
      } ${locked ? 'opacity-72' : 'opacity-100'} ${shimmer ? 'hr-rp-sheen' : ''}`}
    >
      {/* Subtle bottom rarity bar */}
      <span
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
        style={{ backgroundColor: rm.hex }}
      />

      <div className={`h-[86%] w-[86%] ${claimed ? 'opacity-50 grayscale-[35%]' : ''}`}>
        <RewardThumb
          kind={entry.kind}
          skinId={entry.skinId}
          vehicleSkinId={entry.vehicleSkinId}
          vehicleKind={entry.vehicleKind}
          emoteId={entry.emoteId}
          amount={entry.amount}
          isRebate={entry.isRebate}
          rarity={entry.rarity}
        />
      </div>

      {/* Claimable indicator */}
      {claimable && !claimed && (
        <span className="pointer-events-none absolute inset-x-0 top-0 bg-amber-400/95 py-[1px] text-center text-[7px] wide:text-[8px] font-black tracking-wider text-slate-950 uppercase leading-none">
          Claim
        </span>
      )}

      {/* Gender micro-tag on top-left when not claimable */}
      {!claimable && gTag && (
        <span className="pointer-events-none absolute left-0.5 top-0.5 bg-black/70 px-0.5 text-[7px] font-bold tracking-tight text-slate-200 uppercase leading-tight">
          {gTag === 'Female' ? 'F' : 'M'}
        </span>
      )}

      {/* Lock / Claimed corner icon */}
      {claimed && (
        <span className="pointer-events-none absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-emerald-500 text-slate-950">
          <Check className="h-2.5 w-2.5 stroke-[3]" />
        </span>
      )}
      {!claimed && locked && (
        <Lock className="pointer-events-none absolute right-0.5 top-0.5 h-2.5 w-2.5 text-slate-200/80" />
      )}

      {/* Quantity bottom-right */}
      {qty && (
        <span className="pointer-events-none absolute right-0.5 bottom-0.5 bg-black/65 px-0.5 text-[8px] wide:text-[9px] font-extrabold text-white tabular-nums leading-tight">
          {qty}
        </span>
      )}
    </button>
  );
};

export const ShopAndPassModal: React.FC<ShopAndPassModalProps> = ({
  user,
  authToken,
  initialTab = 'royal_pass',
  isRotatedPortrait = false,
  onUpdateUser,
  onEquipSlotSkin,
  onEquipVehicleSkin,
  onOpenGarage,
  onOpenInventory,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveRailTab>(
    initialTab === 'level_path' ? 'royal_pass' : initialTab
  );
  const [missionFilter, setMissionFilter] = useState<'all' | 'daily' | 'weekly' | 'season'>('all');
  const [workshopMode, setWorkshopMode] = useState<'xsuit' | 'gun'>('xsuit');
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [buyLevelOpen, setBuyLevelOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [cinematic, setCinematic] = useState<CinematicState | null>(null);
  const cinematicSeqRef = useRef(1);

  // 3D showcase state
  const [previewGender, setPreviewGender] = useState<'male' | 'female'>(() =>
    isFemaleCreature(user.creatureId) ? 'female' : 'male'
  );
  const [zoomed, setZoomed] = useState(false);
  const [flourishKey, setFlourishKey] = useState(0);
  const [activeEmoteOverride, setActiveEmoteOverride] = useState<EmoteId | null>(null);
  const emoteIdxRef = useRef(0);
  const emoteTimerRef = useRef<number>(0);

  // Default preview: Lv.1 Elite Radiant Valkyrie (heroic BGMI first impression!)
  const [preview, setPreview] = useState<PreviewTarget>(() =>
    entryToPreview(ROYALE_PASS_TIERS[0].eliteTop, 1, 'elite')
  );

  // Horizontal track scroll & pinned milestone column state
  const trackScrollRef = useRef<HTMLDivElement | null>(null);
  const [milestoneLevel, setMilestoneLevel] = useState<number>(10);
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const dragScrollRef = useRef<{ active: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const rpInfo = useMemo(() => computeRpLevel(user), [user]);
  const claimedFreeSet = useMemo(() => new Set(user.claimedFreeRpLevels ?? []), [user.claimedFreeRpLevels]);
  const claimedEliteSet = useMemo(() => new Set(user.claimedEliteRpLevels ?? []), [user.claimedEliteRpLevels]);
  const claimedMissionSet = useMemo(() => new Set(user.claimedRpMissions ?? []), [user.claimedRpMissions]);
  const unlockedSet = useMemo(() => {
    const set = new Set<string>(user.unlockedSkins ?? []);
    for (const s of ALL_SKIN_CATALOG) if (s.unlockSource === 'starter') set.add(s.id);
    for (const v of VEHICLE_SKIN_CATALOG) if (v.unlockSource === 'starter') set.add(v.id);
    return set;
  }, [user.unlockedSkins]);

  const claimableTrackCount = useMemo(() => {
    let n = 0;
    for (let lv = 1; lv <= rpInfo.rpLevel; lv++) {
      if (!claimedFreeSet.has(lv)) n += 1;
      if (user.royalPassUnlocked && !claimedEliteSet.has(lv)) n += 1;
    }
    return n;
  }, [rpInfo.rpLevel, claimedFreeSet, claimedEliteSet, user.royalPassUnlocked]);

  const claimableMissionCount = useMemo(() => {
    return RP_MISSION_CATALOG.filter(
      (m) => !claimedMissionSet.has(m.id) && getRpMissionProgress(user, m) >= m.target
    ).length;
  }, [claimedMissionSet, user]);

  const totalCoupons = (user.classicCrateCoupons ?? 0) + (user.premiumCrateCoupons ?? 0);

  // Sync notice auto-dismiss
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3600);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Clear emote timer on unmount
  useEffect(() => {
    return () => window.clearTimeout(emoteTimerRef.current);
  }, []);

  // When switching top tabs, pick a relevant 3D preview automatically
  const handleSelectTab = (tab: ActiveRailTab) => {
    gameAudio.playUiClick();
    setActiveTab(tab);
    setBuyLevelOpen(false);
    setActiveEmoteOverride(null);
    if (tab === 'crates') {
      setPreview({
        key: 'crate:premium',
        title: 'Premium Supply Crate',
        subtitle: 'Tap Open for animated 3D drop',
        rarity: 'Conqueror',
        spec: { kind: 'crate', crateType: 'premium', rarity: 'Conqueror' },
      });
    } else if (tab === 'spin') {
      setPreview({
        key: 'spin:pharaoh',
        title: 'Golden Pharaoh X-Suit',
        subtitle: 'Lucky Spin Grand Prize',
        rarity: 'Conqueror',
        spec: { kind: 'skin', skinId: 'xsuit_pharaoh', rarity: 'Conqueror' },
        skinId: 'xsuit_pharaoh',
        skinCategory: 'xsuit',
      });
    } else if (tab === 'workshop') {
      const firstX = XSUIT_CATALOG.find((x) => x.id !== 'xsuit_none');
      if (firstX) {
        setPreview({
          key: `ws:${firstX.id}`,
          title: firstX.name,
          subtitle: firstX.title,
          rarity: firstX.rarity,
          spec: { kind: 'skin', skinId: firstX.id, rarity: firstX.rarity },
          skinId: firstX.id,
          skinCategory: 'xsuit',
        });
      }
    } else if (tab === 'rp_shop') {
      const firstShop = RP_SHOP_CATALOG.find((s) => s.id === 'rps_awm') ?? RP_SHOP_CATALOG[0];
      setPreview(entryToPreview(firstShop.reward));
    }
  };

  // Resolve creature body matching current previewGender (and linkedCreatureId when previewing gendered outfit)
  const previewCreatureId: CreatureId = useMemo(() => {
    const skin = preview.skinId ? ALL_SKIN_CATALOG.find((s) => s.id === preview.skinId) : undefined;
    if (previewGender === 'female') {
      if (skin?.linkedCreatureId && isFemaleCreature(skin.linkedCreatureId)) {
        return skin.linkedCreatureId;
      }
      if (isFemaleCreature(user.creatureId)) return user.creatureId;
      if (user.lastFemaleCreatureId && isFemaleCreature(user.lastFemaleCreatureId)) {
        return user.lastFemaleCreatureId;
      }
      return 'woman_solar_valkyrie';
    }
    if (skin?.linkedCreatureId && !isFemaleCreature(skin.linkedCreatureId)) {
      return skin.linkedCreatureId;
    }
    if (!isFemaleCreature(user.creatureId)) return user.creatureId;
    if (user.lastMaleCreatureId && !isFemaleCreature(user.lastMaleCreatureId)) {
      return user.lastMaleCreatureId;
    }
    return 'commando';
  }, [preview.skinId, previewGender, user.creatureId, user.lastFemaleCreatureId, user.lastMaleCreatureId]);

  // Final visual spec sent into ShowcaseStage3D
  const stageSpec: RewardVisualSpec = useMemo(() => {
    const equipped = normalizeEquippedSkins(user.equippedSkins);
    if (activeEmoteOverride) {
      const skin = preview.skinId ? ALL_SKIN_CATALOG.find((s) => s.id === preview.skinId) : undefined;
      const merged: Partial<EquippedSkins> = { ...equipped };
      if (skin?.category === 'outfit') {
        merged.outfit = skin.id;
        merged.xsuit = 'xsuit_none';
      } else if (skin?.category === 'xsuit') {
        merged.xsuit = skin.id;
      }
      return {
        kind: 'emote',
        emoteId: activeEmoteOverride,
        creatureId: previewCreatureId,
        equippedSkins: merged,
        preferredWeapon: user.preferredWeapon,
        rarity: preview.rarity,
      };
    }
    return {
      ...preview.spec,
      creatureId: previewCreatureId,
      equippedSkins: equipped,
      preferredWeapon: user.preferredWeapon,
    };
  }, [activeEmoteOverride, preview, previewCreatureId, user.equippedSkins, user.preferredWeapon]);

  const stageSpecKey = useMemo(() => {
    if (activeEmoteOverride) {
      return `emote:${activeEmoteOverride}:${preview.key}:${previewCreatureId}`;
    }
    return `${preview.key}:${previewCreatureId}`;
  }, [activeEmoteOverride, preview.key, previewCreatureId]);

  // Generic action runner with seamless offline guest fallback
  const runAction = useCallback(
    async <T extends { ok: true; user: PlayerProfile }>(
      endpoint: string,
      payload: Record<string, unknown>,
      offlineFn: (draft: PlayerProfile) => T | { ok: false; error: string }
    ): Promise<T | { ok: false; error: string }> => {
      const isOffline =
        !authToken ||
        authToken === 'guest_offline_local' ||
        user.id === 'guest_offline_local' ||
        (typeof navigator !== 'undefined' && !navigator.onLine);
      if (isOffline) {
        const draft: PlayerProfile = {
          ...user,
          unlockedSkins: [...(user.unlockedSkins ?? [])],
          claimedFreeRpLevels: [...(user.claimedFreeRpLevels ?? [])],
          claimedEliteRpLevels: [...(user.claimedEliteRpLevels ?? [])],
          claimedRpMissions: [...(user.claimedRpMissions ?? [])],
          xSuitLevels: { ...(user.xSuitLevels ?? {}) },
          weaponLabLevels: { ...(user.weaponLabLevels ?? {}) },
        };
        return offlineFn(draft);
      }
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
          return { ok: false, error: data?.error || 'Request failed. Please try again.' };
        }
        return data as T;
      } catch {
        const draft: PlayerProfile = {
          ...user,
          unlockedSkins: [...(user.unlockedSkins ?? [])],
          claimedFreeRpLevels: [...(user.claimedFreeRpLevels ?? [])],
          claimedEliteRpLevels: [...(user.claimedEliteRpLevels ?? [])],
          claimedRpMissions: [...(user.claimedRpMissions ?? [])],
          xSuitLevels: { ...(user.xSuitLevels ?? {}) },
          weaponLabLevels: { ...(user.weaponLabLevels ?? {}) },
        };
        return offlineFn(draft);
      }
    },
    [authToken, user]
  );

  const openCinematic = (
    rewards: GrantedReward[],
    mode: CinematicMode,
    opts?: { titleOverride?: string; openAgain?: () => void; openAgainLabel?: string }
  ) => {
    if (rewards.length === 0) return;
    cinematicSeqRef.current += 1;
    setCinematic({
      id: cinematicSeqRef.current,
      rewards,
      mode,
      titleOverride: opts?.titleOverride,
      openAgain: opts?.openAgain,
      openAgainLabel: opts?.openAgainLabel,
    });
  };

  // Actions
  const handleClaimRp = async (opts: { claimAll?: boolean; level?: number; track?: 'free' | 'elite' }) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{ ok: true; user: PlayerProfile; rewards: GrantedReward[] }>(
      '/api/rp/claim',
      opts,
      (draft) => {
        const rp = computeRpLevel(draft);
        const cf = new Set(draft.claimedFreeRpLevels ?? []);
        const ce = new Set(draft.claimedEliteRpLevels ?? []);
        const rewards: GrantedReward[] = [];
        if (opts.claimAll) {
          for (let lv = 1; lv <= rp.rpLevel; lv++) {
            const row = ROYALE_PASS_TIERS[lv - 1];
            if (!cf.has(lv)) {
              cf.add(lv);
              rewards.push(applyOfflineReward(draft, row.free, `RP Lv.${lv} Free`));
            }
            if (draft.royalPassUnlocked && !ce.has(lv)) {
              ce.add(lv);
              rewards.push(applyOfflineReward(draft, row.eliteTop, `RP Lv.${lv} Elite`));
              if (row.eliteBottom) {
                rewards.push(applyOfflineReward(draft, row.eliteBottom, `RP Lv.${lv} Elite`));
              }
            }
          }
          if (rewards.length === 0) return { ok: false, error: 'No claimable rewards right now.' };
        } else {
          const lv = opts.level ?? 1;
          const track = opts.track === 'elite' ? 'elite' : 'free';
          if (lv > rp.rpLevel) return { ok: false, error: `Reach RP Lv.${lv} first.` };
          const row = ROYALE_PASS_TIERS[lv - 1];
          if (track === 'free') {
            if (cf.has(lv)) return { ok: false, error: 'Already claimed.' };
            cf.add(lv);
            rewards.push(applyOfflineReward(draft, row.free, `RP Lv.${lv} Free`));
          } else {
            if (!draft.royalPassUnlocked) return { ok: false, error: 'Upgrade to Elite Pass first.' };
            if (ce.has(lv)) return { ok: false, error: 'Already claimed.' };
            ce.add(lv);
            rewards.push(applyOfflineReward(draft, row.eliteTop, `RP Lv.${lv} Elite`));
            if (row.eliteBottom) {
              rewards.push(applyOfflineReward(draft, row.eliteBottom, `RP Lv.${lv} Elite`));
            }
          }
        }
        draft.claimedFreeRpLevels = Array.from(cf).sort((a, b) => a - b);
        draft.claimedEliteRpLevels = Array.from(ce).sort((a, b) => a - b);
        return { ok: true, user: draft, rewards };
      }
    );
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    onUpdateUser(res.user);
    setFlourishKey((k) => k + 1);
    gameAudio.playCoinClaim();
    openCinematic(res.rewards, 'claim', {
      titleOverride: opts.claimAll ? 'ROYALE PASS REWARDS' : undefined,
    });
  };

  const handleBuyPass = async (tier: 'elite' | 'elite_plus') => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{ ok: true; user: PlayerProfile; rewards: GrantedReward[] }>(
      '/api/shop/buy-pass',
      { tier },
      (draft) => {
        if (draft.royalPassPlus) return { ok: false, error: 'Elite Pass Plus is already active.' };
        if (tier === 'elite' && draft.royalPassUnlocked) {
          return { ok: false, error: 'Elite Pass is already active.' };
        }
        const cost =
          tier === 'elite'
            ? ROYAL_PASS_COST
            : draft.royalPassUnlocked
            ? Math.max(0, ROYAL_PASS_PLUS_COST - ROYAL_PASS_COST)
            : ROYAL_PASS_PLUS_COST;
        if (draft.coins < cost) return { ok: false, error: `Need ${cost} Coins.` };
        draft.coins -= cost;
        draft.royalPassUnlocked = true;
        if (tier === 'elite_plus') {
          draft.royalPassPlus = true;
          const cur = computeRpLevel(draft).rpPoints;
          draft.rpPoints = Math.min(
            (MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL,
            cur + RP_ELITE_PLUS_BONUS_LEVELS * RP_POINTS_PER_LEVEL
          );
        }
        const rewards: GrantedReward[] = [];
        const ce = new Set(draft.claimedEliteRpLevels ?? []);
        if (!ce.has(1)) {
          ce.add(1);
          rewards.push(applyOfflineReward(draft, ROYALE_PASS_TIERS[0].eliteTop, 'Elite Pass Lv.1'));
          if (ROYALE_PASS_TIERS[0].eliteBottom) {
            rewards.push(applyOfflineReward(draft, ROYALE_PASS_TIERS[0].eliteBottom, 'Elite Pass Lv.1'));
          }
          draft.claimedEliteRpLevels = Array.from(ce);
        }
        if (tier === 'elite_plus') {
          rewards.push(
            applyOfflineReward(
              draft,
              { id: 'ep_pc', kind: 'premium_coupon', label: 'Premium Crate Coupon', rarity: 'Epic', amount: 2 },
              'Elite Pass Plus'
            )
          );
          rewards.push(
            applyOfflineReward(
              draft,
              { id: 'ep_c', kind: 'coins', label: '300 Bonus Coins', rarity: 'Mythic', amount: 300 },
              'Elite Pass Plus'
            )
          );
        }
        return { ok: true, user: draft, rewards };
      }
    );
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    setUpgradeOpen(false);
    onUpdateUser(res.user);
    openCinematic(res.rewards ?? [], 'pass_upgrade', {
      titleOverride: tier === 'elite_plus' ? 'ELITE PASS PLUS UNLOCKED' : 'ELITE PASS UNLOCKED',
    });
  };

  const handleBuyLevels = async (count: number) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{ ok: true; user: PlayerProfile; levelsAdded: number }>(
      '/api/rp/buy-levels',
      { count },
      (draft) => {
        const rp = computeRpLevel(draft);
        const rem = MAX_LEVEL - rp.rpLevel;
        if (rem <= 0) return { ok: false, error: 'Already at RP Lv.100!' };
        const add = Math.min(rem, count);
        const cost = add * RP_LEVEL_BUY_COST;
        if (draft.coins < cost) return { ok: false, error: `Need ${cost} Coins.` };
        draft.coins -= cost;
        draft.rpPoints = Math.min(
          (MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL,
          rp.rpPoints + add * RP_POINTS_PER_LEVEL
        );
        return { ok: true, user: draft, levelsAdded: add };
      }
    );
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    setBuyLevelOpen(false);
    onUpdateUser(res.user);
    gameAudio.playCoinClaim();
    setFlourishKey((k) => k + 1);
    setNotice({ text: `Advanced +${res.levelsAdded} RP Level${res.levelsAdded > 1 ? 's' : ''}!`, tone: 'ok' });
  };

  const handleRedeemRpCard = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{ ok: true; user: PlayerProfile; rpAdded: number }>(
      '/api/rp/redeem-card',
      { count: 1 },
      (draft) => {
        const owned = draft.rpPointCards ?? 0;
        if (owned <= 0) return { ok: false, error: 'No RP Point Cards owned.' };
        const rp = computeRpLevel(draft);
        if (rp.rpLevel >= MAX_LEVEL) return { ok: false, error: 'Already at RP Lv.100!' };
        draft.rpPointCards = owned - 1;
        draft.rpPoints = Math.min((MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL, rp.rpPoints + RP_POINTS_PER_LEVEL);
        return { ok: true, user: draft, rpAdded: RP_POINTS_PER_LEVEL };
      }
    );
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    onUpdateUser(res.user);
    gameAudio.playCoinClaim();
    setFlourishKey((k) => k + 1);
    setNotice({ text: `Used 1 RP Point Card (+${res.rpAdded} RP)!`, tone: 'ok' });
  };

  const handleClaimMission = async (missionId: string) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{
      ok: true;
      user: PlayerProfile;
      rewards: GrantedReward[];
      rpEarned: number;
    }>('/api/rp/claim-mission', { missionId }, (draft) => {
      const m = RP_MISSION_CATALOG.find((x) => x.id === missionId);
      if (!m) return { ok: false, error: 'Mission not found.' };
      if ((draft.claimedRpMissions ?? []).includes(m.id)) {
        return { ok: false, error: 'Already claimed.' };
      }
      if (getRpMissionProgress(draft, m) < m.target) {
        return { ok: false, error: 'Objective not completed yet.' };
      }
      draft.claimedRpMissions = [...(draft.claimedRpMissions ?? []), m.id];
      const cur = computeRpLevel(draft).rpPoints;
      draft.rpPoints = Math.min((MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL, cur + m.rpReward);
      const rewards: GrantedReward[] = [];
      if (m.coinReward > 0) {
        rewards.push(
          applyOfflineReward(
            draft,
            { id: `mc_${m.id}`, kind: 'coins', label: `${m.coinReward} Coins`, rarity: 'Rare', amount: m.coinReward },
            'RP Mission'
          )
        );
      }
      if (m.classicCoupons) {
        rewards.push(
          applyOfflineReward(
            draft,
            { id: `mcc_${m.id}`, kind: 'classic_coupon', label: 'Classic Crate Coupon', rarity: 'Rare', amount: m.classicCoupons },
            'RP Mission'
          )
        );
      }
      if (m.premiumCoupons) {
        rewards.push(
          applyOfflineReward(
            draft,
            { id: `mpc_${m.id}`, kind: 'premium_coupon', label: 'Premium Crate Coupon', rarity: 'Epic', amount: m.premiumCoupons },
            'RP Mission'
          )
        );
      }
      if (m.rpCards) {
        rewards.push(
          applyOfflineReward(
            draft,
            { id: `mrc_${m.id}`, kind: 'rp_card', label: 'RP Point Card (100)', rarity: 'Rare', amount: m.rpCards },
            'RP Mission'
          )
        );
      }
      return { ok: true, user: draft, rewards, rpEarned: m.rpReward };
    });
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    onUpdateUser(res.user);
    gameAudio.playCoinClaim();
    setNotice({ text: `Mission complete: +${res.rpEarned} RP earned!`, tone: 'ok' });
    openCinematic(res.rewards, 'claim', { titleOverride: `MISSION COMPLETE · +${res.rpEarned} RP` });
  };

  const handleRedeemShop = async (itemId: string) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{ ok: true; user: PlayerProfile; reward: GrantedReward }>(
      '/api/rp/redeem-shop',
      { itemId },
      (draft) => {
        const item = RP_SHOP_CATALOG.find((x) => x.id === itemId);
        if (!item) return { ok: false, error: 'Item not found.' };
        const tid = item.reward.skinId ?? item.reward.vehicleSkinId;
        if (!item.repeatable && tid && draft.unlockedSkins.includes(tid)) {
          return { ok: false, error: 'Already owned.' };
        }
        if (draft.coins < item.cost) return { ok: false, error: `Need ${item.cost} Coins.` };
        draft.coins -= item.cost;
        const reward = applyOfflineReward(draft, item.reward, 'RP Redeem Shop');
        return { ok: true, user: draft, reward };
      }
    );
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    onUpdateUser(res.user);
    openCinematic([res.reward], 'claim', { titleOverride: 'RP SHOP REDEEMED' });
  };

  const handleWorkshopUpgrade = async (kind: 'xsuit' | 'gun', itemId: string) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{ ok: true; user: PlayerProfile; newLevel: number }>(
      '/api/workshop/upgrade',
      { kind, itemId },
      (draft) => {
        const isOwned = draft.unlockedSkins.includes(itemId);
        const map = kind === 'xsuit' ? draft.xSuitLevels ?? {} : draft.weaponLabLevels ?? {};
        const curLv = Math.max(1, Math.min(5, Math.floor(map[itemId] ?? 1)));
        if (isOwned && curLv >= 5) return { ok: false, error: 'Already Max Level 5!' };
        const cost = getWorkshopUpgradeCost(kind, curLv, isOwned);
        if (draft.coins < cost) return { ok: false, error: `Need ${cost} Coins.` };
        draft.coins -= cost;
        if (!isOwned) draft.unlockedSkins = [...draft.unlockedSkins, itemId];
        const nextLv = isOwned ? curLv + 1 : 1;
        if (kind === 'xsuit') {
          draft.xSuitLevels = { ...(draft.xSuitLevels ?? {}), [itemId]: nextLv };
        } else {
          draft.weaponLabLevels = { ...(draft.weaponLabLevels ?? {}), [itemId]: nextLv };
        }
        return { ok: true, user: draft, newLevel: nextLv };
      }
    );
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    onUpdateUser(res.user);
    const skin = ALL_SKIN_CATALOG.find((s) => s.id === itemId);
    if (skin) {
      openCinematic(
        [
          {
            id: `ws_${itemId}_${res.newLevel}`,
            kind: 'skin',
            label: `${skin.name} · Lv.${res.newLevel}`,
            rarity: skin.rarity,
            amount: 1,
            skinId: skin.id,
            source: kind === 'xsuit' ? 'X-Suit Star Forge' : 'Gun Lab Upgrade',
          },
        ],
        'claim',
        { titleOverride: res.newLevel === 1 ? 'FORGE UNLOCKED' : `UPGRADED TO LV.${res.newLevel}` }
      );
    }
  };

  const handleOpenCrate = async (crateType: 'classic' | 'premium', useCoupon: boolean, count: 1 | 10) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{ ok: true; user: PlayerProfile; rewards: GrantedReward[] }>(
      '/api/shop/open-crate',
      { crateType, useCoupon, count },
      (draft) => {
        const unit = crateType === 'premium' ? PREMIUM_CRATE_COST : CLASSIC_CRATE_COST;
        const ownedC =
          crateType === 'premium' ? draft.premiumCrateCoupons ?? 0 : draft.classicCrateCoupons ?? 0;
        const usedC = useCoupon ? Math.min(count, ownedC) : 0;
        const coinN = count - usedC;
        const cost = coinN === 10 ? unit * 9 : coinN * unit;
        if (draft.coins < cost) return { ok: false, error: `Need ${cost} Coins.` };
        if (crateType === 'premium') draft.premiumCrateCoupons = ownedC - usedC;
        else draft.classicCrateCoupons = ownedC - usedC;
        draft.coins -= cost;
        draft.cratesOpened = (draft.cratesOpened ?? 0) + count;
        const pool = ALL_SKIN_CATALOG.filter((s) => s.unlockSource !== 'starter');
        const rewards: GrantedReward[] = [];
        for (let i = 0; i < count; i++) {
          const skin = pool[Math.floor(Math.random() * pool.length)];
          rewards.push(
            applyOfflineReward(
              draft,
              {
                id: `oc_${Date.now()}_${i}`,
                kind: 'skin',
                label: skin.name,
                rarity: skin.rarity,
                amount: 1,
                skinId: skin.id,
                gender: skin.gender,
              },
              crateType === 'premium' ? 'Premium Crate' : 'Classic Crate'
            )
          );
        }
        return { ok: true, user: draft, rewards };
      }
    );
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    onUpdateUser(res.user);
    openCinematic(res.rewards, crateType === 'premium' ? 'crate_premium' : 'crate_classic', {
      openAgain: () => {
        setCinematic(null);
        window.setTimeout(() => {
          void handleOpenCrate(crateType, useCoupon, count);
        }, 60);
      },
      openAgainLabel: `Open ${count}× Again`,
    });
  };

  const handleSpin = async (count: number) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await runAction<{ ok: true; user: PlayerProfile; rewards: GrantedReward[] }>(
      '/api/shop/spin',
      { count },
      (draft) => {
        const cost = count === 10 ? Math.round(count * SPIN_UNIT_COST * 0.9) : count * SPIN_UNIT_COST;
        if (draft.coins < cost) return { ok: false, error: `Need ${cost} Coins.` };
        draft.coins -= cost;
        const pool = ALL_SKIN_CATALOG.filter(
          (s) => s.unlockSource === 'spin' || s.rarity === 'Mythic' || s.rarity === 'Epic'
        );
        const rewards: GrantedReward[] = [];
        for (let i = 0; i < count; i++) {
          if (Math.random() < 0.45) {
            const skin = pool[Math.floor(Math.random() * pool.length)];
            rewards.push(
              applyOfflineReward(
                draft,
                { id: `sp_${Date.now()}_${i}`, kind: 'skin', label: skin.name, rarity: skin.rarity, amount: 1, skinId: skin.id, gender: skin.gender },
                'Lucky Spin'
              )
            );
          } else {
            const c = Math.random() > 0.7 ? 160 : 80;
            rewards.push(
              applyOfflineReward(
                draft,
                { id: `spc_${Date.now()}_${i}`, kind: 'coins', label: `+${c} Coins`, rarity: c >= 160 ? 'Epic' : 'Rare', amount: c },
                'Lucky Spin'
              )
            );
          }
        }
        return { ok: true, user: draft, rewards };
      }
    );
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error, tone: 'err' });
      return;
    }
    onUpdateUser(res.user);
    openCinematic(res.rewards, 'spin', {
      openAgain: () => {
        setCinematic(null);
        window.setTimeout(() => {
          void handleSpin(count);
        }, 60);
      },
      openAgainLabel: `Spin ${count}× Again`,
    });
  };

  // Equip reward directly (used by both cinematic modal & left showcase banner)
  const handleEquipGranted = (reward: GrantedReward) => {
    if (reward.kind === 'skin' && reward.skinId) {
      const skin = ALL_SKIN_CATALOG.find((s) => s.id === reward.skinId);
      if (skin) {
        onEquipSlotSkin(skin.category, skin.id);
        setFlourishKey((k) => k + 1);
      }
    } else if (reward.kind === 'vehicle_skin' && reward.vehicleSkinId) {
      const vs = VEHICLE_SKIN_CATALOG.find((v) => v.id === reward.vehicleSkinId);
      const kind = reward.vehicleKind ?? vs?.preferredVehicleKind ?? 'thar';
      onEquipVehicleSkin?.(kind, reward.vehicleSkinId);
      setFlourishKey((k) => k + 1);
    }
  };

  const selectPreview = (target: PreviewTarget) => {
    setActiveEmoteOverride(null);
    setPreview(target);
    if (target.gender === 'female') setPreviewGender('female');
    else if (target.gender === 'male') setPreviewGender('male');
    setFlourishKey((k) => k + 1);
  };

  const handleCellClick = (entry: RoyalePassRewardEntry, lv: number, track: 'free' | 'elite') => {
    if (dragScrollRef.current.moved) return;
    gameAudio.playUiClick();
    setSelectedLevel(lv);
    selectPreview(entryToPreview(entry, lv, track));
    const isClaimed = track === 'free' ? claimedFreeSet.has(lv) : claimedEliteSet.has(lv);
    const isClaimable =
      lv <= rpInfo.rpLevel && !isClaimed && (track === 'free' || Boolean(user.royalPassUnlocked));
    if (isClaimable) {
      void handleClaimRp({ level: lv, track });
    }
  };

  // Track horizontal scrolling + milestone sync
  const updateMilestoneFromScroll = useCallback(() => {
    const el = trackScrollRef.current;
    if (!el) return;
    const colW = el.scrollWidth / ROYALE_PASS_TIERS.length;
    if (colW <= 0) return;
    const firstVis = Math.max(1, Math.floor((el.scrollLeft + colW * 0.5) / colW) + 1);
    const nextMs = MILESTONE_LEVELS.find((m) => m >= firstVis) ?? 100;
    setMilestoneLevel(nextMs);
  }, []);

  const scrollToLevel = (lv: number) => {
    const el = trackScrollRef.current;
    if (!el) return;
    const colW = el.scrollWidth / ROYALE_PASS_TIERS.length;
    const targetLeft = Math.max(0, (lv - 2) * colW);
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
    setSelectedLevel(lv);
    const row = ROYALE_PASS_TIERS[lv - 1];
    if (row) selectPreview(entryToPreview(row.eliteTop, lv, 'elite'));
  };

  const onTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = trackScrollRef.current;
    if (!el) return;
    dragScrollRef.current = {
      active: true,
      startX: isRotatedPortrait ? e.clientY : e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };
  const onTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragScrollRef.current;
    const el = trackScrollRef.current;
    if (!st.active || !el) return;
    const cur = isRotatedPortrait ? e.clientY : e.clientX;
    const delta = cur - st.startX;
    if (Math.abs(delta) > 6) st.moved = true;
    if (st.moved) el.scrollLeft = st.scrollLeft - delta;
  };
  const onTrackPointerUp = () => {
    window.setTimeout(() => {
      dragScrollRef.current.active = false;
      dragScrollRef.current.moved = false;
    }, 0);
  };

  const milestoneRow = ROYALE_PASS_TIERS[milestoneLevel - 1] ?? ROYALE_PASS_TIERS[9];
  const previewRarity = RP_RARITY_META[preview.rarity];
  const previewOwned = Boolean(
    (preview.skinId && unlockedSet.has(preview.skinId)) ||
      (preview.vehicleSkinId && unlockedSet.has(preview.vehicleSkinId))
  );
  const previewEquipped = Boolean(
    (preview.skinId &&
      preview.skinCategory &&
      user.equippedSkins?.[preview.skinCategory] === preview.skinId) ||
      (preview.vehicleSkinId &&
        preview.vehicleKind &&
        user.equippedVehicleSkins?.[preview.vehicleKind] === preview.vehicleSkinId)
  );
  const previewClaimable = Boolean(
    preview.rpLevel &&
      preview.rpTrack &&
      preview.rpLevel <= rpInfo.rpLevel &&
      (preview.rpTrack === 'free'
        ? !claimedFreeSet.has(preview.rpLevel)
        : Boolean(user.royalPassUnlocked) && !claimedEliteSet.has(preview.rpLevel))
  );
  const previewLockedElite = Boolean(
    preview.rpTrack === 'elite' && !user.royalPassUnlocked && !previewOwned
  );

  const handleTriggerEmote = () => {
    gameAudio.playUiClick();
    const nextEmote = FLOURISH_EMOTES[emoteIdxRef.current % FLOURISH_EMOTES.length];
    emoteIdxRef.current += 1;
    // Switch preview back to operator if currently looking at a coin/coupon
    if (preview.spec.kind !== 'skin' && preview.spec.kind !== 'emote') {
      const equippedOutfit = user.equippedSkins?.outfit ?? 'outfit_ranger';
      const skin = ALL_SKIN_CATALOG.find((s) => s.id === equippedOutfit);
      setPreview({
        key: `eq:${equippedOutfit}`,
        title: skin?.name ?? 'Equipped Operator',
        rarity: skin?.rarity ?? 'Common',
        spec: { kind: 'skin', skinId: equippedOutfit, rarity: skin?.rarity ?? 'Common' },
        skinId: equippedOutfit,
        skinCategory: 'outfit',
      });
    }
    setActiveEmoteOverride(nextEmote);
    setFlourishKey((k) => k + 1);
    window.clearTimeout(emoteTimerRef.current);
    emoteTimerRef.current = window.setTimeout(() => setActiveEmoteOverride(null), 4200);
  };

  const handleResetShowcase = () => {
    gameAudio.playUiClick();
    setZoomed(false);
    setActiveEmoteOverride(null);
    const hasX = user.equippedSkins?.xsuit && user.equippedSkins.xsuit !== 'xsuit_none';
    const skinId = hasX ? user.equippedSkins.xsuit! : user.equippedSkins?.outfit ?? 'outfit_ranger';
    const skin = ALL_SKIN_CATALOG.find((s) => s.id === skinId);
    setPreviewGender(isFemaleCreature(user.creatureId) ? 'female' : 'male');
    setPreview({
      key: `equipped:${skinId}`,
      title: skin?.name ?? 'Your Operator',
      subtitle: 'Currently Equipped',
      rarity: skin?.rarity ?? 'Common',
      spec: { kind: 'skin', skinId, rarity: skin?.rarity ?? 'Common' },
      skinId,
      skinCategory: skin?.category ?? 'outfit',
    });
    setFlourishKey((k) => k + 1);
  };

  const filteredMissions = useMemo(() => {
    if (missionFilter === 'all') return RP_MISSION_CATALOG;
    return RP_MISSION_CATALOG.filter((m) => m.category === missionFilter);
  }, [missionFilter]);

  const workshopItems = useMemo(() => {
    if (workshopMode === 'xsuit') {
      return XSUIT_CATALOG.filter((x) => x.id !== 'xsuit_none').map((x) => ({
        id: x.id,
        name: x.name,
        subtitle: x.title,
        rarity: x.rarity,
      }));
    }
    return ALL_SKIN_CATALOG.filter((s) => s.category === 'gun' && s.id !== 'gun_factory').map((g) => ({
      id: g.id,
      name: g.name,
      subtitle: g.upgradable ? 'Kill Effect & Lab' : 'Tactical Finish',
      rarity: g.rarity,
    }));
  }, [workshopMode]);

  const railTabs: Array<{ id: ActiveRailTab; label: string; icon: React.ReactNode; badge?: number; badgeTone?: string }> = [
    { id: 'royal_pass', label: 'Pass', icon: <Gift className="h-4 w-4 wide:h-5 wide:w-5" />, badge: claimableTrackCount, badgeTone: 'bg-amber-400 text-slate-950' },
    { id: 'missions', label: 'Tasks', icon: <ClipboardCheck className="h-4 w-4 wide:h-5 wide:w-5" />, badge: claimableMissionCount, badgeTone: 'bg-emerald-400 text-slate-950' },
    { id: 'rp_shop', label: 'Shop', icon: <ShoppingBag className="h-4 w-4 wide:h-5 wide:w-5" /> },
    { id: 'workshop', label: 'Forge', icon: <Wrench className="h-4 w-4 wide:h-5 wide:w-5" /> },
    { id: 'crates', label: 'Crates', icon: <Package className="h-4 w-4 wide:h-5 wide:w-5" />, badge: totalCoupons, badgeTone: 'bg-sky-400 text-slate-950' },
    { id: 'spin', label: 'Spin', icon: <Disc3 className="h-4 w-4 wide:h-5 wide:w-5" /> },
  ];

  const classicFeatured = ['outfit_spiti_phantom', 'gun_glacier_frost', 'helm_glacier_crystal', 'gun_rp_beryl_fury'];
  const premiumFeatured = ['xsuit_glacier_poseidon', 'bag_obsidian_dragon', 'plane_crimson_phoenix', 'outfit_rp_sovereign_empress_f'];
  const spinFeatured = ['xsuit_pharaoh', 'xsuit_arcane_jester', 'gun_chamba_neon', 'plane_cyber_aurora', 'bag_spiti_cyber'];

  return (
    <div className="fixed inset-0 z-50 flex h-full w-full flex-col overflow-hidden bg-[#070b14] text-slate-100 select-none">
      {/* Full-bleed Live Interactive 3D Showcase */}
      <div className="absolute inset-0 h-full w-full">
        <ShowcaseStage3D
          spec={stageSpec}
          specKey={stageSpecKey}
          rarity={preview.rarity}
          align="left"
          zoomed={zoomed}
          flourishKey={flourishKey}
          paused={Boolean(cinematic)}
          isRotatedPortrait={isRotatedPortrait}
        />
      </div>

      {/* Directional gradient scrim keeping left 3D hero bright & right Royale Pass track crisp (no backdrop-blur) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,10,18,0.24) 0%, rgba(6,10,18,0.08) 28%, rgba(6,10,18,0.72) 42%, rgba(6,10,18,0.94) 56%, rgba(5,8,15,0.97) 100%)',
        }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#04070e]/92 to-transparent" />

      {/* Top Header Bar */}
      <header className="hr-safe-px relative z-20 flex h-9 wide:h-11 shrink-0 items-center justify-between gap-2 border-b border-white/10 pt-[var(--hr-safe-top)]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              gameAudio.playUiClick();
              onClose();
            }}
            aria-label="Back to lobby"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 bg-slate-900/90 text-slate-100 hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-display truncate text-base wide:text-lg font-extrabold tracking-wider text-white uppercase">
            {TAB_TITLES[activeTab]}
          </span>
        </div>

        {/* Inline Tabular Currency Strip */}
        <div className="flex items-center gap-3 wide:gap-5 shrink-0 text-[11px] wide:text-xs font-bold tabular-nums">
          <div className="flex items-center gap-1 text-amber-300" title="Coins">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span>{user.coins.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1 text-sky-300" title="Classic Crate Coupons">
            <Ticket className="h-3.5 w-3.5 text-sky-400" />
            <span>{user.classicCrateCoupons ?? 0}</span>
          </div>
          <div className="flex items-center gap-1 text-purple-300" title="Premium Crate Coupons">
            <Ticket className="h-3.5 w-3.5 text-amber-300" />
            <span>{user.premiumCrateCoupons ?? 0}</span>
          </div>
          <div className="hidden wide:flex items-center gap-1 text-slate-200" title="RP Point Cards">
            <span className="font-display text-xs font-black text-amber-300">RP</span>
            <span>{user.rpPointCards ?? 0}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playUiClick();
              onClose();
            }}
            aria-label="Close Royale Pass"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/20 bg-slate-900/90 text-slate-200 hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="relative z-10 flex flex-1 min-h-0 w-full overflow-hidden">
        {/* LEFT COLUMN: Transparent window over live 3D showcase + floating controls & item banner */}
        <div className="pointer-events-none relative flex w-[36%] wide:w-[40%] shrink-0 flex-col justify-between p-1.5 wide:p-3 pl-[max(0.45rem,var(--hr-safe-left))] pb-[max(0.45rem,var(--hr-safe-bottom))]">
          {/* Vertical 3D Stage Controls */}
          <div className="pointer-events-auto flex flex-col gap-1.5 self-start">
            <button
              type="button"
              onClick={() => {
                gameAudio.playUiClick();
                setZoomed((z) => !z);
              }}
              title={zoomed ? 'Zoom Out' : 'Zoom In'}
              className={`flex h-7 w-7 wide:h-8 wide:w-8 items-center justify-center rounded border text-slate-100 transition ${
                zoomed
                  ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                  : 'border-white/20 bg-[#0b1120]/88 hover:bg-slate-800'
              }`}
            >
              {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playUiClick();
                setPreviewGender((g) => (g === 'female' ? 'male' : 'female'));
                setFlourishKey((k) => k + 1);
              }}
              title="Switch preview between Girl and Man"
              className="flex h-7 w-7 wide:h-8 wide:w-8 flex-col items-center justify-center rounded border border-white/20 bg-[#0b1120]/88 text-slate-100 hover:bg-slate-800"
            >
              <UserRound className="h-3 w-3 text-amber-300" />
              <span className="text-[7px] font-black uppercase leading-none">
                {previewGender === 'female' ? 'GIRL' : 'MAN'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTriggerEmote}
              title="Play Emote Pose"
              className={`flex h-7 w-7 wide:h-8 wide:w-8 items-center justify-center rounded border transition ${
                activeEmoteOverride
                  ? 'border-rose-400 bg-rose-950/90 text-rose-200'
                  : 'border-white/20 bg-[#0b1120]/88 text-slate-100 hover:bg-slate-800'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleResetShowcase}
              title="Reset to Equipped Look"
              className="flex h-7 w-7 wide:h-8 wide:w-8 items-center justify-center rounded border border-white/20 bg-[#0b1120]/88 text-slate-100 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {onOpenInventory && (
              <button
                type="button"
                onClick={() => {
                  gameAudio.playUiClick();
                  onOpenInventory();
                }}
                title="Open Inventory"
                className="flex h-7 w-7 wide:h-8 wide:w-8 items-center justify-center rounded border border-white/20 bg-[#0b1120]/88 text-slate-100 hover:bg-slate-800"
              >
                <Backpack className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Bottom-Left Selected Item Banner (inspired by BGMI nameplate) */}
          <div className="pointer-events-auto flex max-w-full flex-col gap-1 self-start">
            <div className="flex items-stretch overflow-hidden rounded-sm bg-[#090d17]/92 border border-white/15">
              <span
                className="w-1.5 shrink-0"
                style={{ backgroundColor: previewRarity.hex }}
              />
              <div className="min-w-0 px-2 py-1 wide:px-2.5 wide:py-1.5">
                <div className="flex flex-wrap items-center gap-x-1.5 text-[8px] wide:text-[10px] font-extrabold tracking-wider uppercase">
                  <span className={previewRarity.text}>{preview.rarity}</span>
                  {preview.gender && preview.gender !== 'unisex' && (
                    <span className="text-slate-300">
                      · {preview.gender === 'female' ? 'Girl' : 'Man'}
                    </span>
                  )}
                  {preview.upgradable && <span className="text-amber-300">· Upgradeable</span>}
                </div>
                <div className="truncate font-display text-sm wide:text-xl font-extrabold tracking-wide text-white uppercase leading-tight">
                  {preview.title}
                </div>
                {preview.subtitle && (
                  <div className="truncate text-[9px] wide:text-[11px] text-slate-300">
                    {preview.subtitle}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {previewClaimable && preview.rpLevel && preview.rpTrack && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleClaimRp({ level: preview.rpLevel, track: preview.rpTrack })
                  }
                  className="whitespace-nowrap shrink-0 rounded-sm bg-amber-400 px-2.5 py-1 text-[10px] wide:text-xs font-extrabold tracking-wider text-slate-950 uppercase hover:bg-amber-300"
                >
                  Claim Reward
                </button>
              )}
              {!previewClaimable && previewOwned && (preview.skinCategory || preview.vehicleSkinId) && (
                <button
                  type="button"
                  disabled={previewEquipped}
                  onClick={() => {
                    gameAudio.playUiClick();
                    if (preview.skinId && preview.skinCategory) {
                      onEquipSlotSkin(preview.skinCategory, preview.skinId);
                    } else if (preview.vehicleSkinId) {
                      onEquipVehicleSkin?.(preview.vehicleKind ?? 'thar', preview.vehicleSkinId);
                    }
                    setFlourishKey((k) => k + 1);
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-sm px-2.5 py-1 text-[10px] wide:text-xs font-extrabold tracking-wider uppercase ${
                    previewEquipped
                      ? 'border border-emerald-400/50 bg-emerald-950/90 text-emerald-200'
                      : 'bg-white text-slate-950 hover:bg-slate-200'
                  }`}
                >
                  {previewEquipped ? 'Equipped' : 'Equip'}
                </button>
              )}
              {!previewClaimable && !previewOwned && previewLockedElite && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiClick();
                    setUpgradeOpen(true);
                  }}
                  className="whitespace-nowrap shrink-0 rounded-sm border border-amber-400/65 bg-amber-950/90 px-2.5 py-1 text-[10px] wide:text-xs font-extrabold tracking-wider text-amber-200 uppercase hover:bg-amber-900/90"
                >
                  Upgrade to Unlock
                </button>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Active Tab Content */}
        <main className="flex flex-1 min-w-0 min-h-0 flex-col px-1.5 wide:px-3 py-1.5 wide:py-2.5 pb-[max(0.45rem,var(--hr-safe-bottom))]">
          {/* ================= ROYALE PASS TAB ================= */}
          {activeTab === 'royal_pass' && (
            <div className="flex flex-1 min-h-0 flex-col">
              {/* Slanted ROYALE PASS Hero Header */}
              <div className="shrink-0 pb-1 wide:pb-1.5">
                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <h1 className="font-display italic text-xl wide:text-4xl font-black tracking-tight uppercase leading-none bg-gradient-to-b from-white via-amber-100 to-amber-400 bg-clip-text text-transparent">
                        ROYALE PASS
                      </h1>
                      <span className="text-[9px] wide:text-xs font-extrabold tracking-widest text-amber-300 uppercase">
                        {RP_SEASON_INFO.code}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[9px] wide:text-[11px] font-semibold tracking-wider text-slate-300 uppercase tabular-nums">
                      <span>
                        {RP_SEASON_INFO.daysLeft}d {RP_SEASON_INFO.hoursLeft}h
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="truncate">{RP_SEASON_INFO.title}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-[9px] wide:text-[11px] font-extrabold tracking-widest uppercase text-amber-300">
                    {user.royalPassPlus ? 'ELITE+' : user.royalPassUnlocked ? 'ELITE' : 'FREE TRACK'}
                  </div>
                </div>

                {/* RP Level Bar + RP Point Card + Purchase Level */}
                <div className="relative mt-1 wide:mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-y border-white/15 bg-[#0c1222]/95 px-2 py-1">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="flex h-6 w-5 wide:h-7 wide:w-6 shrink-0 items-center justify-center hr-hex-crest bg-gradient-to-b from-slate-200 to-amber-400 text-[8px] wide:text-[9px] font-black text-slate-950">
                      RP
                    </div>
                    <div className="font-display text-sm wide:text-lg font-black text-white uppercase tabular-nums leading-none shrink-0">
                      Lv. {rpInfo.rpLevel}
                    </div>
                    <div className="flex min-w-[60px] max-w-[160px] flex-1 flex-col gap-0.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-[width] duration-300"
                          style={{ width: `${Math.min(100, (rpInfo.rpIntoLevel / rpInfo.rpForNext) * 100)}%` }}
                        />
                      </div>
                      <span className="text-[8px] wide:text-[9px] font-bold text-slate-300 tabular-nums leading-none">
                        {rpInfo.rpIntoLevel}/{rpInfo.rpForNext}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy || (user.rpPointCards ?? 0) <= 0 || rpInfo.rpLevel >= MAX_LEVEL}
                      onClick={() => {
                        gameAudio.playUiClick();
                        void handleRedeemRpCard();
                      }}
                      className="whitespace-nowrap shrink-0 rounded-sm border border-white/25 bg-slate-800/95 px-2 py-1 text-[9px] wide:text-[11px] font-bold text-slate-100 hover:bg-slate-700 disabled:opacity-45 tabular-nums"
                    >
                      RP Point Card ({user.rpPointCards ?? 0})
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        disabled={busy || rpInfo.rpLevel >= MAX_LEVEL}
                        onClick={() => {
                          gameAudio.playUiClick();
                          setBuyLevelOpen((v) => !v);
                        }}
                        className="whitespace-nowrap shrink-0 inline-flex items-center gap-0.5 rounded-sm bg-slate-100 px-2 py-1 text-[9px] wide:text-[11px] font-extrabold text-slate-950 hover:bg-white disabled:opacity-45"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Purchase Level</span>
                      </button>
                      {buyLevelOpen && (
                        <div className="absolute right-0 top-full z-30 mt-1 w-44 rounded border border-amber-400/45 bg-[#0b1120] p-2 shadow-xl">
                          <div className="mb-1.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                            Buy RP Levels ({RP_LEVEL_BUY_COST} C/Lv)
                          </div>
                          <div className="flex flex-col gap-1">
                            {[1, 5, 10].map((cnt) => {
                              const cost = cnt * RP_LEVEL_BUY_COST;
                              return (
                                <button
                                  key={cnt}
                                  type="button"
                                  disabled={busy || user.coins < cost}
                                  onClick={() => void handleBuyLevels(cnt)}
                                  className="flex items-center justify-between rounded bg-slate-800 px-2 py-1 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-40 tabular-nums"
                                >
                                  <span>+{cnt} Level{cnt > 1 ? 's' : ''}</span>
                                  <span className="text-amber-300">{cost} C</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick-Jump Milestone Row */}
                <div className="mt-1 flex items-center justify-between gap-1 text-[9px] wide:text-[10px] font-bold">
                  <div className="flex items-center gap-1 overflow-x-auto hr-no-scrollbar">
                    <span className="text-slate-400 uppercase tracking-wider shrink-0">Jump:</span>
                    {QUICK_JUMP_LEVELS.map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => {
                          gameAudio.playUiClick();
                          scrollToLevel(lv);
                        }}
                        className={`whitespace-nowrap shrink-0 rounded-sm px-1.5 py-0.5 tabular-nums transition ${
                          milestoneLevel === lv || selectedLevel === lv
                            ? 'bg-amber-400 text-slate-950 font-black'
                            : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 border border-white/10'
                        }`}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      aria-label="Scroll track left"
                      onClick={() => trackScrollRef.current?.scrollBy({ left: -260, behavior: 'smooth' })}
                      className="flex h-5 w-5 items-center justify-center rounded-sm border border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Scroll track right"
                      onClick={() => trackScrollRef.current?.scrollBy({ left: 260, behavior: 'smooth' })}
                      className="flex h-5 w-5 items-center justify-center rounded-sm border border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 2-TRACK HORIZONTAL GRID + PINNED MILESTONE COLUMN */}
              <div className="flex flex-1 min-h-0 overflow-hidden border border-white/15 bg-[#080c16]/95">
                {/* Sticky Left Track Crests */}
                <div className="flex w-[48px] wide:w-[68px] shrink-0 flex-col border-r border-white/15 bg-[#0a0f1d]">
                  <div className="h-5 wide:h-6 shrink-0 border-b border-white/10" />
                  <div className="flex flex-1 items-center justify-center border-b border-white/15 p-1">
                    <div className="flex h-10 w-8 wide:h-12 wide:w-10 items-center justify-center hr-hex-crest bg-gradient-to-b from-slate-200 via-slate-400 to-slate-600 p-[2px]">
                      <div className="flex h-full w-full items-center justify-center hr-hex-crest bg-slate-950 font-display text-[9px] wide:text-[11px] font-black tracking-wider text-slate-100 uppercase">
                        FREE
                      </div>
                    </div>
                  </div>
                  <div className="relative flex flex-[2] items-center justify-center bg-gradient-to-b from-amber-950/35 to-[#0b0e18] p-1">
                    {!user.royalPassUnlocked && (
                      <Lock className="absolute right-1 top-1 h-2.5 w-2.5 text-amber-200/75" />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playUiClick();
                        setUpgradeOpen(true);
                      }}
                      title="View Elite Pass"
                      className="flex h-11 w-9 wide:h-14 wide:w-11 items-center justify-center hr-hex-crest bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700 p-[2px] transition hover:brightness-110"
                    >
                      <div className="flex h-full w-full items-center justify-center hr-hex-crest bg-[#161006] font-display text-[9px] wide:text-[11px] font-black tracking-wider text-amber-300 uppercase">
                        {user.royalPassPlus ? 'ELITE+' : 'ELITE'}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Scrollable Lv. 1..100 Columns */}
                <div
                  ref={trackScrollRef}
                  onScroll={updateMilestoneFromScroll}
                  onPointerDown={onTrackPointerDown}
                  onPointerMove={onTrackPointerMove}
                  onPointerUp={onTrackPointerUp}
                  onPointerLeave={onTrackPointerUp}
                  className="hr-no-scrollbar flex flex-1 min-w-0 cursor-grab active:cursor-grabbing overflow-x-auto"
                >
                  {ROYALE_PASS_TIERS.map((row) => {
                    const reached = row.level <= rpInfo.rpLevel;
                    const freeClaimed = claimedFreeSet.has(row.level);
                    const eliteClaimed = claimedEliteSet.has(row.level);
                    const eliteUnlocked = Boolean(user.royalPassUnlocked);
                    const isSel = selectedLevel === row.level;
                    return (
                      <div
                        key={row.level}
                        className={`flex w-[58px] wide:w-[76px] shrink-0 flex-col border-r border-white/10 ${
                          isSel ? 'bg-white/[0.04]' : ''
                        }`}
                      >
                        <div
                          className={`flex h-5 wide:h-6 shrink-0 items-center justify-center border-b border-white/10 text-[9px] wide:text-[11px] font-extrabold tabular-nums ${
                            isSel
                              ? 'bg-slate-100 text-slate-950'
                              : row.isMilestone
                              ? 'bg-amber-950/60 text-amber-300'
                              : reached
                              ? 'bg-slate-800/80 text-white'
                              : 'text-slate-400'
                          }`}
                        >
                          {row.level}
                        </div>

                        {/* FREE track cell */}
                        <div className="flex-1 min-h-0 border-b border-white/15 p-[3px] wide:p-1">
                          <RpRewardCell
                            entry={row.free}
                            selected={preview.key.startsWith(`${row.free.id}:`)}
                            locked={!reached}
                            claimed={freeClaimed}
                            claimable={reached && !freeClaimed}
                            onClick={() => handleCellClick(row.free, row.level, 'free')}
                          />
                        </div>

                        {/* ELITE dual stacked cells */}
                        <div className="flex flex-[2] min-h-0 flex-col gap-[3px] wide:gap-1 bg-gradient-to-b from-amber-950/15 to-transparent p-[3px] wide:p-1">
                          <div className="flex-1 min-h-0">
                            <RpRewardCell
                              entry={row.eliteTop}
                              selected={preview.key.startsWith(`${row.eliteTop.id}:`)}
                              locked={!reached || !eliteUnlocked}
                              claimed={eliteClaimed}
                              claimable={reached && eliteUnlocked && !eliteClaimed}
                              onClick={() => handleCellClick(row.eliteTop, row.level, 'elite')}
                            />
                          </div>
                          <div className="flex-1 min-h-0">
                            {row.eliteBottom ? (
                              <RpRewardCell
                                entry={row.eliteBottom}
                                selected={preview.key.startsWith(`${row.eliteBottom.id}:`)}
                                locked={!reached || !eliteUnlocked}
                                claimed={eliteClaimed}
                                claimable={reached && eliteUnlocked && !eliteClaimed}
                                onClick={() => handleCellClick(row.eliteBottom!, row.level, 'elite')}
                              />
                            ) : (
                              <div className="h-full w-full rounded-[3px] border border-dashed border-white/[0.06] bg-slate-950/35" />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pinned Right-Edge Vertical Milestone Showcase Column */}
                <div className="flex w-[74px] wide:w-[114px] shrink-0 flex-col border-l border-amber-400/45 bg-gradient-to-b from-[#20160b] via-[#101422] to-[#080b12]">
                  <div className="flex h-5 wide:h-6 shrink-0 items-center justify-center bg-gradient-to-r from-amber-200 to-amber-400 text-[10px] wide:text-xs font-black text-slate-950 tabular-nums">
                    {milestoneRow.level}
                  </div>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      gameAudio.playUiClick();
                      scrollToLevel(milestoneRow.level);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') scrollToLevel(milestoneRow.level);
                    }}
                    className="group relative flex flex-1 min-h-0 cursor-pointer flex-col items-center justify-between p-1 wide:p-1.5 hover:brightness-110"
                  >
                    <Eye className="absolute right-1 top-1 h-3 w-3 text-slate-200/80" />
                    <div className="flex-1 min-h-0 w-full">
                      <RewardThumb
                        kind={milestoneRow.eliteTop.kind}
                        skinId={milestoneRow.eliteTop.skinId}
                        vehicleSkinId={milestoneRow.eliteTop.vehicleSkinId}
                        vehicleKind={milestoneRow.eliteTop.vehicleKind}
                        emoteId={milestoneRow.eliteTop.emoteId}
                        rarity={milestoneRow.eliteTop.rarity}
                        eager
                      />
                    </div>
                    {milestoneRow.eliteBottom && (
                      <button
                        type="button"
                        title={milestoneRow.eliteBottom.label}
                        onClick={(e) => {
                          e.stopPropagation();
                          gameAudio.playUiClick();
                          setSelectedLevel(milestoneRow.level);
                          selectPreview(entryToPreview(milestoneRow.eliteBottom!, milestoneRow.level, 'elite'));
                        }}
                        className="mb-1 h-8 w-8 wide:h-11 wide:w-11 shrink-0 rounded-sm border border-amber-300/60 bg-slate-950/90 p-0.5 hover:border-amber-200"
                      >
                        <RewardThumb
                          kind={milestoneRow.eliteBottom.kind}
                          skinId={milestoneRow.eliteBottom.skinId}
                          vehicleSkinId={milestoneRow.eliteBottom.vehicleSkinId}
                          vehicleKind={milestoneRow.eliteBottom.vehicleKind}
                          emoteId={milestoneRow.eliteBottom.emoteId}
                          rarity={milestoneRow.eliteBottom.rarity}
                          eager
                        />
                      </button>
                    )}
                    <div className="w-full text-center">
                      <div className="truncate text-[8px] wide:text-[10px] font-extrabold text-amber-200 leading-tight">
                        {milestoneRow.milestoneTag ?? milestoneRow.eliteTop.label}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Action Bar */}
              <div className="flex h-9 wide:h-11 shrink-0 items-center justify-between gap-2 pt-1.5">
                <div className="min-w-0 truncate text-[10px] wide:text-xs font-semibold">
                  {notice ? (
                    <span className={notice.tone === 'err' ? 'text-rose-300' : 'text-emerald-300'}>
                      {notice.text}
                    </span>
                  ) : (
                    <span className="text-slate-400">
                      Earn {RP_SEASON_INFO.totalCoinRebate.toLocaleString()} Coins back · Tap unlocked tile to claim
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 wide:gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy || claimableTrackCount === 0}
                    onClick={() => {
                      gameAudio.playUiClick();
                      void handleClaimRp({ claimAll: true });
                    }}
                    className={`whitespace-nowrap shrink-0 rounded-sm border px-3 wide:px-5 py-1.5 wide:py-2 text-[10px] wide:text-xs font-extrabold tracking-wider uppercase transition tabular-nums ${
                      claimableTrackCount > 0
                        ? 'border-white/50 bg-slate-100 text-slate-950 hover:bg-white'
                        : 'border-white/15 bg-slate-900/90 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Collect All{claimableTrackCount > 0 ? ` (${claimableTrackCount})` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiClick();
                      setUpgradeOpen(true);
                    }}
                    className="hr-rp-sheen relative overflow-hidden whitespace-nowrap shrink-0 inline-flex items-center gap-1 rounded-sm bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-400 px-3 wide:px-6 py-1.5 wide:py-2 text-[10px] wide:text-xs font-black tracking-wider text-slate-950 uppercase hover:brightness-105"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span>
                      {user.royalPassPlus
                        ? 'Elite+ Active'
                        : user.royalPassUnlocked
                        ? 'Upgrade to Plus'
                        : 'Upgrade Pass'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= MISSIONS TAB ================= */}
          {activeTab === 'missions' && (
            <div className="flex flex-1 min-h-0 flex-col gap-2">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {(['all', 'daily', 'weekly', 'season'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        gameAudio.playUiClick();
                        setMissionFilter(cat);
                      }}
                      className={`whitespace-nowrap shrink-0 rounded-sm px-2.5 py-1 text-[10px] wide:text-xs font-extrabold uppercase tracking-wider ${
                        missionFilter === cat
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-white/15 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                {notice && (
                  <span className={`truncate text-[11px] font-semibold ${notice.tone === 'err' ? 'text-rose-300' : 'text-emerald-300'}`}>
                    {notice.text}
                  </span>
                )}
              </div>

              <div className="hr-scroll-thin flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-1">
                {filteredMissions.map((m) => {
                  const progress = Math.min(m.target, getRpMissionProgress(user, m));
                  const claimed = claimedMissionSet.has(m.id);
                  const ready = !claimed && progress >= m.target;
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between gap-3 rounded border px-3 py-2 ${
                        ready
                          ? 'border-emerald-400/60 bg-emerald-950/35'
                          : 'border-white/10 bg-[#0b1120]/92'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs wide:text-sm font-bold text-white">
                            {m.title}
                          </span>
                          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                            {m.category}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">{m.subtitle}</div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1.5 w-28 wide:w-40 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full bg-amber-400"
                              style={{ width: `${(progress / m.target) * 100}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-bold text-slate-300 tabular-nums">
                            {progress}/{m.target}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right text-[10px] wide:text-xs font-bold tabular-nums leading-snug">
                          <div className="text-amber-300">+{m.rpReward} RP</div>
                          <div className="text-yellow-200">+{m.coinReward} C</div>
                          {m.classicCoupons ? (
                            <div className="text-sky-300">+{m.classicCoupons} Classic</div>
                          ) : null}
                          {m.premiumCoupons ? (
                            <div className="text-purple-300">+{m.premiumCoupons} Prem</div>
                          ) : null}
                          {m.rpCards ? (
                            <div className="text-slate-200">+{m.rpCards} RP Card</div>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          disabled={busy || !ready}
                          onClick={() => {
                            gameAudio.playUiClick();
                            void handleClaimMission(m.id);
                          }}
                          className={`whitespace-nowrap shrink-0 rounded-sm px-3 py-1.5 text-[10px] wide:text-xs font-extrabold uppercase tracking-wider ${
                            claimed
                              ? 'border border-emerald-400/35 bg-emerald-950/70 text-emerald-300'
                              : ready
                              ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                              : 'border border-white/10 bg-slate-900 text-slate-500'
                          }`}
                        >
                          {claimed ? 'Claimed' : ready ? 'Claim' : 'Locked'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= RP SHOP TAB ================= */}
          {activeTab === 'rp_shop' && (
            <div className="flex flex-1 min-h-0 flex-col gap-2">
              <div className="flex shrink-0 items-center justify-between text-[11px] text-slate-300">
                <span>Tap any item to preview in 3D · Redeem with free Coins</span>
                {notice && (
                  <span className={notice.tone === 'err' ? 'text-rose-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                    {notice.text}
                  </span>
                )}
              </div>
              <div className="hr-scroll-thin grid flex-1 min-h-0 grid-cols-2 wide:grid-cols-3 gap-2 overflow-y-auto pr-1">
                {RP_SHOP_CATALOG.map((item) => {
                  const rm = RP_RARITY_META[item.reward.rarity];
                  const targetId = item.reward.skinId ?? item.reward.vehicleSkinId;
                  const owned = Boolean(!item.repeatable && targetId && unlockedSet.has(targetId));
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        gameAudio.playUiClick();
                        selectPreview(entryToPreview(item.reward));
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') selectPreview(entryToPreview(item.reward));
                      }}
                      className={`flex cursor-pointer flex-col justify-between rounded border bg-gradient-to-b ${rm.bgFrom} ${rm.bgTo} ${rm.border} p-2 hover:brightness-110`}
                    >
                      <div className="h-20 wide:h-28 w-full">
                        <RewardThumb
                          kind={item.reward.kind}
                          skinId={item.reward.skinId}
                          vehicleSkinId={item.reward.vehicleSkinId}
                          vehicleKind={item.reward.vehicleKind}
                          rarity={item.reward.rarity}
                        />
                      </div>
                      <div className="mt-1">
                        <div className="truncate text-xs font-extrabold text-white">
                          {item.reward.label}
                        </div>
                        <div className="truncate text-[10px] text-slate-300">{item.tagline}</div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || owned || user.coins < item.cost}
                        onClick={(e) => {
                          e.stopPropagation();
                          gameAudio.playUiClick();
                          void handleRedeemShop(item.id);
                        }}
                        className={`mt-2 flex w-full items-center justify-center gap-1 rounded-sm py-1 text-[10px] wide:text-xs font-extrabold uppercase tabular-nums ${
                          owned
                            ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-400/40'
                            : user.coins >= item.cost
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'bg-slate-900 text-slate-500 border border-white/10'
                        }`}
                      >
                        {owned ? 'Owned' : `${item.cost.toLocaleString()} Coins`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= WORKSHOP TAB ================= */}
          {activeTab === 'workshop' && (
            <div className="flex flex-1 min-h-0 flex-col gap-2">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiClick();
                      setWorkshopMode('xsuit');
                    }}
                    className={`whitespace-nowrap shrink-0 rounded-sm px-3 py-1 text-[10px] wide:text-xs font-extrabold uppercase tracking-wider ${
                      workshopMode === 'xsuit'
                        ? 'bg-amber-400 text-slate-950'
                        : 'border border-white/15 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    X-Suit Star Forge
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiClick();
                      setWorkshopMode('gun');
                    }}
                    className={`whitespace-nowrap shrink-0 rounded-sm px-3 py-1 text-[10px] wide:text-xs font-extrabold uppercase tracking-wider ${
                      workshopMode === 'gun'
                        ? 'bg-amber-400 text-slate-950'
                        : 'border border-white/15 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Gun Lab
                  </button>
                </div>
                {notice && (
                  <span className={`truncate text-[11px] font-semibold ${notice.tone === 'err' ? 'text-rose-300' : 'text-emerald-300'}`}>
                    {notice.text}
                  </span>
                )}
              </div>

              <div className="hr-scroll-thin grid flex-1 min-h-0 grid-cols-2 wide:grid-cols-3 gap-2 overflow-y-auto pr-1">
                {workshopItems.map((item) => {
                  const rm = RP_RARITY_META[item.rarity];
                  const owned = unlockedSet.has(item.id);
                  const lvMap =
                    workshopMode === 'xsuit' ? user.xSuitLevels ?? {} : user.weaponLabLevels ?? {};
                  const lv = owned ? Math.max(1, Math.min(5, lvMap[item.id] ?? 1)) : 0;
                  const maxed = owned && lv >= 5;
                  const cost = getWorkshopUpgradeCost(workshopMode, Math.max(1, lv), owned);
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        gameAudio.playUiClick();
                        selectPreview({
                          key: `ws:${item.id}`,
                          title: item.name,
                          subtitle: item.subtitle,
                          rarity: item.rarity,
                          spec: { kind: 'skin', skinId: item.id, rarity: item.rarity },
                          skinId: item.id,
                          skinCategory: workshopMode,
                        });
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          selectPreview({
                            key: `ws:${item.id}`,
                            title: item.name,
                            rarity: item.rarity,
                            spec: { kind: 'skin', skinId: item.id, rarity: item.rarity },
                            skinId: item.id,
                            skinCategory: workshopMode,
                          });
                        }
                      }}
                      className={`flex cursor-pointer flex-col justify-between rounded border bg-gradient-to-b ${rm.bgFrom} ${rm.bgTo} ${rm.border} p-2 hover:brightness-110`}
                    >
                      <div className="h-20 wide:h-28 w-full">
                        <RewardThumb kind="skin" skinId={item.id} rarity={item.rarity} />
                      </div>
                      <div className="mt-1">
                        <div className="truncate text-xs font-extrabold text-white">{item.name}</div>
                        <div className="flex items-center justify-between text-[10px] text-slate-300 tabular-nums">
                          <span>{owned ? `Lv.${lv} / 5` : 'Locked'}</span>
                          <span className={rm.text}>{item.rarity}</span>
                        </div>
                        <div className="mt-1 flex gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <span
                              key={s}
                              className={`h-1 flex-1 rounded-full ${
                                s <= lv ? 'bg-amber-400' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || maxed || user.coins < cost}
                        onClick={(e) => {
                          e.stopPropagation();
                          gameAudio.playUiClick();
                          void handleWorkshopUpgrade(workshopMode, item.id);
                        }}
                        className={`mt-2 w-full rounded-sm py-1 text-[10px] wide:text-xs font-extrabold uppercase tabular-nums ${
                          maxed
                            ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-400/40'
                            : user.coins >= cost
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'bg-slate-900 text-slate-500 border border-white/10'
                        }`}
                      >
                        {maxed
                          ? 'Max Level'
                          : owned
                          ? `Upgrade Lv.${lv + 1} · ${cost} C`
                          : `Forge · ${cost} C`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= CRATES TAB ================= */}
          {activeTab === 'crates' && (
            <div className="flex flex-1 min-h-0 flex-col gap-2">
              {notice && (
                <div className={`shrink-0 text-xs font-semibold ${notice.tone === 'err' ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {notice.text}
                </div>
              )}
              <div className="hr-scroll-thin grid flex-1 min-h-0 grid-cols-1 wide:grid-cols-2 gap-2.5 overflow-y-auto pr-1">
                {(
                  [
                    {
                      type: 'classic' as const,
                      title: 'Classic Supply Crate',
                      odds: '10% Mythic · 28% Epic · 62% Rare/Common',
                      cost: CLASSIC_CRATE_COST,
                      coupons: user.classicCrateCoupons ?? 0,
                      border: 'border-sky-400/55',
                      bg: 'from-sky-950/65 to-[#080d18]',
                      accentText: 'text-sky-300',
                      featured: classicFeatured,
                    },
                    {
                      type: 'premium' as const,
                      title: 'Premium Supply Crate',
                      odds: '12% Conqueror · 48% Mythic/Epic · 40% Epic/Rare',
                      cost: PREMIUM_CRATE_COST,
                      coupons: user.premiumCrateCoupons ?? 0,
                      border: 'border-amber-400/65',
                      bg: 'from-purple-950/65 via-[#180f22] to-[#080d18]',
                      accentText: 'text-amber-300',
                      featured: premiumFeatured,
                    },
                  ] as const
                ).map((c) => (
                  <div
                    key={c.type}
                    onClick={() => {
                      gameAudio.playUiClick();
                      selectPreview({
                        key: `crate:${c.type}`,
                        title: c.title,
                        subtitle: c.odds,
                        rarity: c.type === 'premium' ? 'Conqueror' : 'Rare',
                        spec: { kind: 'crate', crateType: c.type, rarity: c.type === 'premium' ? 'Conqueror' : 'Rare' },
                      });
                    }}
                    className={`flex cursor-pointer flex-col justify-between rounded-md border ${c.border} bg-gradient-to-b ${c.bg} p-3`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-lg wide:text-2xl font-black tracking-wide text-white uppercase">
                            {c.title}
                          </h3>
                          <div className={`text-[10px] font-semibold ${c.accentText}`}>{c.odds}</div>
                        </div>
                        <div className="h-16 w-16 shrink-0">
                          <RewardThumb kind="crate" crateType={c.type} eager />
                        </div>
                      </div>

                      <div className="mt-2.5">
                        <div className="mb-1 text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                          Featured Drops (tap to preview)
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {c.featured.map((sid) => {
                            const sk = ALL_SKIN_CATALOG.find((x) => x.id === sid);
                            if (!sk) return null;
                            const rm = RP_RARITY_META[sk.rarity];
                            return (
                              <button
                                key={sid}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  gameAudio.playUiClick();
                                  selectPreview({
                                    key: `cf:${sid}`,
                                    title: sk.name,
                                    rarity: sk.rarity,
                                    gender: sk.gender,
                                    spec: { kind: 'skin', skinId: sid, rarity: sk.rarity },
                                    skinId: sid,
                                    skinCategory: sk.category,
                                  });
                                }}
                                className={`flex flex-col items-center rounded border ${rm.border} bg-slate-950/85 p-1 hover:brightness-115`}
                              >
                                <div className="aspect-square w-full">
                                  <RewardThumb kind="skin" skinId={sid} rarity={sk.rarity} />
                                </div>
                                <span className="mt-0.5 w-full truncate text-center text-[8px] font-semibold text-slate-200">
                                  {sk.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-col gap-1.5">
                      {c.coupons > 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            gameAudio.playUiClick();
                            void handleOpenCrate(c.type, true, 1);
                          }}
                          className="hr-rp-sheen relative overflow-hidden flex w-full items-center justify-center gap-1.5 rounded-sm bg-emerald-400 py-1.5 text-xs font-black tracking-wider text-slate-950 uppercase hover:bg-emerald-300 tabular-nums"
                        >
                          <Ticket className="h-3.5 w-3.5" />
                          <span>Open 1× (1 Coupon · {c.coupons} left)</span>
                        </button>
                      )}
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={busy || user.coins < c.cost}
                          onClick={(e) => {
                            e.stopPropagation();
                            gameAudio.playUiClick();
                            void handleOpenCrate(c.type, false, 1);
                          }}
                          className="rounded-sm border border-white/25 bg-slate-100 py-1.5 text-[11px] font-extrabold text-slate-950 uppercase hover:bg-white disabled:opacity-40 tabular-nums"
                        >
                          Open 1× · {c.cost} C
                        </button>
                        <button
                          type="button"
                          disabled={busy || user.coins < c.cost * 9}
                          onClick={(e) => {
                            e.stopPropagation();
                            gameAudio.playUiClick();
                            void handleOpenCrate(c.type, true, 10);
                          }}
                          className="rounded-sm bg-amber-400 py-1.5 text-[11px] font-extrabold text-slate-950 uppercase hover:bg-amber-300 disabled:opacity-40 tabular-nums"
                        >
                          Open 10× · {c.cost * 9} C
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= LUCKY SPIN TAB ================= */}
          {activeTab === 'spin' && (
            <div className="flex flex-1 min-h-0 flex-col justify-between gap-2 rounded-md border border-amber-400/35 bg-gradient-to-b from-[#1a1026]/92 to-[#080c16]/95 p-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl wide:text-3xl font-black tracking-wide text-amber-300 uppercase">
                      A19 Royal Lucky Spin
                    </h2>
                    <div className="text-[11px] text-slate-300">
                      Win Conqueror X-Suits, Mythic vehicles, plane liners, coupons & coin jackpots
                    </div>
                  </div>
                  {onOpenGarage && (
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playUiClick();
                        onOpenGarage();
                      }}
                      className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 rounded-sm border border-white/20 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-800"
                    >
                      <Car className="h-3.5 w-3.5" />
                      <span>Garage</span>
                    </button>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-5 gap-1.5 wide:gap-2">
                  {spinFeatured.map((sid) => {
                    const sk = ALL_SKIN_CATALOG.find((x) => x.id === sid);
                    if (!sk) return null;
                    const rm = RP_RARITY_META[sk.rarity];
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => {
                          gameAudio.playUiClick();
                          selectPreview({
                            key: `sp:${sid}`,
                            title: sk.name,
                            rarity: sk.rarity,
                            spec: { kind: 'skin', skinId: sid, rarity: sk.rarity },
                            skinId: sid,
                            skinCategory: sk.category,
                          });
                        }}
                        className={`flex flex-col items-center rounded border bg-gradient-to-b ${rm.bgFrom} ${rm.bgTo} ${rm.border} p-1.5 hover:brightness-115`}
                      >
                        <div className="aspect-square w-full">
                          <RewardThumb kind="skin" skinId={sid} rarity={sk.rarity} eager />
                        </div>
                        <span className="mt-1 w-full truncate text-center text-[9px] wide:text-[10px] font-bold text-white">
                          {sk.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                {notice && (
                  <div className={`mb-2 text-center text-xs font-semibold ${notice.tone === 'err' ? 'text-rose-300' : 'text-emerald-300'}`}>
                    {notice.text}
                  </div>
                )}
                <div className="grid grid-cols-2 wide:grid-cols-4 gap-2">
                  {[1, 3, 5, 10].map((cnt) => {
                    const cost = cnt === 10 ? Math.round(cnt * SPIN_UNIT_COST * 0.9) : cnt * SPIN_UNIT_COST;
                    const isTen = cnt === 10;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        disabled={busy || user.coins < cost}
                        onClick={() => {
                          gameAudio.playUiClick();
                          void handleSpin(cnt);
                        }}
                        className={`relative overflow-hidden rounded-sm py-2 wide:py-2.5 text-xs wide:text-sm font-black tracking-wider uppercase tabular-nums transition disabled:opacity-40 ${
                          isTen
                            ? 'hr-rp-sheen bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-400 text-slate-950 hover:brightness-105'
                            : 'border border-white/25 bg-slate-100 text-slate-950 hover:bg-white'
                        }`}
                      >
                        <div>
                          Spin {cnt}×{isTen ? ' (-10%)' : ''}
                        </div>
                        <div className="text-[10px] font-bold opacity-85">{cost} Coins</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* FAR-RIGHT VERTICAL ICON RAIL (matching BGMI Royale Pass structure) */}
        <nav
          aria-label="Royale Pass sections"
          className="flex w-11 wide:w-16 shrink-0 flex-col border-l border-white/15 bg-[#060a13]/96 pr-[var(--hr-safe-right)]"
        >
          {railTabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTab(t.id)}
                className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 border-b border-white/10 px-1 text-center transition ${
                  active
                    ? 'bg-slate-100 text-slate-950 font-black'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                }`}
              >
                {active && (
                  <span className="absolute inset-y-0 left-0 w-1 bg-sky-500" />
                )}
                {t.icon}
                <span className="text-[8px] wide:text-[9px] font-extrabold tracking-wider uppercase leading-none">
                  {t.label}
                </span>
                {t.badge && t.badge > 0 ? (
                  <span
                    className={`absolute right-1 top-1 min-w-[14px] rounded-sm px-0.5 text-[8px] font-black leading-[13px] tabular-nums ${t.badgeTone}`}
                  >
                    {t.badge > 99 ? '99' : t.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Split Elite Pass vs Elite Pass Plus Upgrade Modal */}
      {upgradeOpen && (
        <RoyalePassUpgradeModal
          user={user}
          busy={busy}
          errorMsg={notice?.tone === 'err' ? notice.text : null}
          onPurchase={(tier) => void handleBuyPass(tier)}
          onClose={() => setUpgradeOpen(false)}
        />
      )}

      {/* Full-Screen 3D Cinematic Crate / Reward Reveal */}
      {cinematic && (
        <CinematicRewardModal
          key={cinematic.id}
          rewards={cinematic.rewards}
          mode={cinematic.mode}
          titleOverride={cinematic.titleOverride}
          currentCreatureId={user.creatureId}
          equippedSkins={normalizeEquippedSkins(user.equippedSkins)}
          preferredWeapon={user.preferredWeapon}
          onEquipReward={handleEquipGranted}
          onOpenAgain={cinematic.openAgain}
          openAgainLabel={cinematic.openAgainLabel}
          onClose={() => setCinematic(null)}
          isRotatedPortrait={isRotatedPortrait}
        />
      )}
    </div>
  );
};
