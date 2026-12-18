import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Coins,
  Flame,
  Lock,
  Sparkles,
  Star,
  Undo2,
  User,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  ALL_SKIN_CATALOG,
  EMOTE_CATALOG,
  XSUIT_CATALOG,
  getWorkshopUpgradeCost,
  type EmoteId,
  type EquippedSkins,
  type PlayerProfile,
  type SkinCategory,
  type SkinRarity,
} from '../shared/types.ts';
import type { LobbyPreviewOverrides } from '../game/GameEngine.ts';
import type { LobbyStageMode } from '../game/lobbyThemes.ts';
import type { XSuitVfxBurstKind } from '../game/xsuitVfx.ts';
import { gameAudio } from '../game/audio.ts';
import { RewardThumb } from './RewardThumb.tsx';
import { getBgmiTileClasses, toRomanNumeral } from './bgmiRarity.ts';

export interface BgmiXSuitShowcaseModalProps {
  open: boolean;
  initialXSuitId?: string;
  user: PlayerProfile | null;
  authToken: string | null;
  equippedSkins: EquippedSkins;
  isRotatedPortrait?: boolean;
  onUpdateUser: (next: PlayerProfile) => void;
  onEquipSlotSkin: (category: SkinCategory, skinId: string) => void;
  onPlayEmote?: (emoteId: EmoteId) => void;
  onRotateHero?: (deltaX: number) => void;
  onSetLobbyStageMode?: (mode: LobbyStageMode) => void;
  onSetLobbyDrawerOffset?: (offset: number) => void;
  onSetLobbyZoomFactor?: (zoom: number) => void;
  onSetLobbyPreviewOverrides?: (preview: LobbyPreviewOverrides | null) => void;
  onTriggerXSuitBurst?: (kind?: XSuitVfxBurstKind) => void;
  onClose: () => void;
}

interface CollectionTile {
  id: string;
  title: string;
  rarity: SkinRarity;
  thumbKind: 'skin' | 'emote' | 'supply' | 'crate';
  skinId?: string;
  emoteId?: EmoteId;
  supplyType?: 'starforge_stone' | 'star_fragment' | 'paint';
  crateType?: 'classic' | 'premium';
  badge?: string;
  discount?: string;
  price?: number;
  owned?: boolean;
  isAudio?: boolean;
}

export const BgmiXSuitShowcaseModal: React.FC<BgmiXSuitShowcaseModalProps> = ({
  open,
  initialXSuitId,
  user,
  authToken,
  equippedSkins,
  isRotatedPortrait = false,
  onUpdateUser,
  onEquipSlotSkin,
  onPlayEmote,
  onRotateHero,
  onSetLobbyStageMode,
  onSetLobbyDrawerOffset,
  onSetLobbyZoomFactor,
  onSetLobbyPreviewOverrides,
  onTriggerXSuitBurst,
  onClose,
}) => {
  const xsuits = useMemo(() => XSUIT_CATALOG.filter((x) => x.id !== 'xsuit_none'), []);
  const [activeXSuitId, setActiveXSuitId] = useState<string>('xsuit_verdant');
  const [previewLevel, setPreviewLevel] = useState<number>(5);
  const [activeBurst, setActiveBurst] = useState<XSuitVfxBurstKind>('pose');
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [zoom, setZoom] = useState(1);

  const dragPointerRef = useRef<number | null>(null);
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (!open) return;
    const preferred =
      initialXSuitId && initialXSuitId !== 'xsuit_none'
        ? initialXSuitId
        : 'xsuit_verdant';
    setActiveXSuitId(preferred);
    const ownedLv = user?.xSuitLevels?.[preferred] ?? 1;
    setPreviewLevel(Math.max(1, Math.min(5, ownedLv >= 5 ? 5 : 5)));
    setSelectedTileId(null);
    setNotice(null);
    setZoom(1);
    onSetLobbyStageMode?.('xsuit_forge');
    onSetLobbyDrawerOffset?.(0.14);
    onSetLobbyZoomFactor?.(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialXSuitId]);

  const activeSpec = useMemo(
    () => xsuits.find((x) => x.id === activeXSuitId) ?? xsuits[0],
    [xsuits, activeXSuitId]
  );

  const unlockedSet = useMemo(() => {
    const s = new Set<string>(user?.unlockedSkins ?? []);
    for (const sk of ALL_SKIN_CATALOG) {
      if (sk.unlockSource === 'starter') s.add(sk.id);
    }
    return s;
  }, [user?.unlockedSkins]);

  const isOwned = unlockedSet.has(activeSpec.id);
  const ownedLevel = isOwned ? Math.max(1, Math.min(5, user?.xSuitLevels?.[activeSpec.id] ?? 1)) : 0;
  const isMaxed = isOwned && ownedLevel >= 5;
  const isEquipped = equippedSkins.xsuit === activeSpec.id;
  const upgradeCost = getWorkshopUpgradeCost('xsuit', Math.max(1, ownedLevel), isOwned);

  // Sync live 3D Verdant Shrine preview whenever X-Suit or star level changes
  useEffect(() => {
    if (!open || !activeSpec) return;
    onSetLobbyStageMode?.('xsuit_forge');
    onSetLobbyZoomFactor?.(zoom);
    onSetLobbyPreviewOverrides?.({
      creatureId: activeSpec.linkedCreatureId ?? 'commando',
      equippedSkins: { xsuit: activeSpec.id },
      xSuitLevel: previewLevel,
      itemSpec: null,
    });
    onTriggerXSuitBurst?.('spawn');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeSpec.id, previewLevel]);

  useEffect(() => {
    if (!open) return;
    onSetLobbyZoomFactor?.(zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, zoom]);

  const collectionTiles = useMemo<CollectionTile[]>(() => {
    const isVerdant = activeSpec.id === 'xsuit_verdant';
    const matchGun = isVerdant ? 'gun_verdant_akm' : 'gun_m416_glacier';
    const matchHelm = isVerdant ? 'helm_verdant_antler' : 'helm_lv3_spetsnaz';
    const matchBag = isVerdant ? 'bag_verdant_bloom' : 'bag_pharaoh_gold';
    const gunSpec = ALL_SKIN_CATALOG.find((s) => s.id === matchGun) ?? ALL_SKIN_CATALOG.find((s) => s.category === 'gun');
    const helmSpec = ALL_SKIN_CATALOG.find((s) => s.id === matchHelm) ?? ALL_SKIN_CATALOG.find((s) => s.category === 'helmet');
    const bagSpec = ALL_SKIN_CATALOG.find((s) => s.id === matchBag) ?? ALL_SKIN_CATALOG.find((s) => s.category === 'bag');
    const em1 = EMOTE_CATALOG[0];
    const em2 = EMOTE_CATALOG[1] ?? EMOTE_CATALOG[0];

    return [
      {
        id: 'selection_crate',
        title: `${activeSpec.name} Selection Crate`,
        rarity: 'Mythic',
        thumbKind: 'crate',
        crateType: 'premium',
        price: 1000,
      },
      {
        id: 'starforge_stone',
        title: 'Starforge Stone',
        rarity: 'Mythic',
        thumbKind: 'supply',
        supplyType: 'starforge_stone',
        discount: '-40%',
        price: 48,
      },
      {
        id: 'star_fragment',
        title: 'Star Fragment',
        rarity: 'Epic',
        thumbKind: 'supply',
        supplyType: 'star_fragment',
        discount: '-40%',
        price: 6,
      },
      ...(gunSpec
        ? [
            {
              id: gunSpec.id,
              title: gunSpec.name,
              rarity: gunSpec.rarity,
              thumbKind: 'skin' as const,
              skinId: gunSpec.id,
              badge: 'UPgrade',
              owned: unlockedSet.has(gunSpec.id),
              price: 500,
            },
          ]
        : []),
      {
        id: 'throw_golden_melody',
        title: 'Golden Melody Frag',
        rarity: 'Mythic',
        thumbKind: 'skin',
        skinId: 'throw_golden_melody',
        owned: unlockedSet.has('throw_golden_melody'),
        price: 250,
      },
      {
        id: `em_${em1.id}`,
        title: em1.name,
        rarity: 'Mythic',
        thumbKind: 'emote',
        emoteId: em1.id,
        owned: true,
        isAudio: true,
      },
      {
        id: `em_${em2.id}`,
        title: em2.name,
        rarity: 'Mythic',
        thumbKind: 'emote',
        emoteId: em2.id,
        price: 200,
        owned: true,
        isAudio: true,
      },
      ...(helmSpec
        ? [
            {
              id: helmSpec.id,
              title: helmSpec.name,
              rarity: helmSpec.rarity,
              thumbKind: 'skin' as const,
              skinId: helmSpec.id,
              owned: unlockedSet.has(helmSpec.id),
              price: 300,
            },
          ]
        : []),
      ...(bagSpec
        ? [
            {
              id: bagSpec.id,
              title: bagSpec.name,
              rarity: bagSpec.rarity,
              thumbKind: 'skin' as const,
              skinId: bagSpec.id,
              owned: unlockedSet.has(bagSpec.id),
              price: 300,
            },
          ]
        : []),
    ];
  }, [activeSpec, unlockedSet]);

  if (!open || !activeSpec) return null;

  const handleUpgradeOrUnlock = async () => {
    if (busy || !user || isMaxed) return;
    setBusy(true);
    setNotice(null);
    const applyLocal = (): boolean => {
      if (user.coins < upgradeCost) {
        setNotice({ text: `Need ${upgradeCost} Coins`, tone: 'err' });
        return false;
      }
      const nextLv = isOwned ? ownedLevel + 1 : 1;
      const nextUser: PlayerProfile = {
        ...user,
        coins: user.coins - upgradeCost,
        unlockedSkins: isOwned ? user.unlockedSkins : [...user.unlockedSkins, activeSpec.id],
        xSuitLevels: { ...(user.xSuitLevels ?? {}), [activeSpec.id]: nextLv },
      };
      onUpdateUser(nextUser);
      setPreviewLevel(nextLv);
      onEquipSlotSkin('xsuit', activeSpec.id);
      onTriggerXSuitBurst?.('arrival');
      setNotice({ text: isOwned ? `Upgraded to ${nextLv}-Star!` : `Unlocked ${activeSpec.name}!`, tone: 'ok' });
      return true;
    };

    try {
      if (authToken && navigator.onLine) {
        const res = await fetch('/api/workshop/upgrade', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ kind: 'xsuit', itemId: activeSpec.id }),
        });
        const data = (await res.json()) as { ok?: boolean; user?: PlayerProfile; newLevel?: number; error?: string };
        if (data.ok && data.user) {
          onUpdateUser(data.user);
          const nextLv = data.newLevel ?? (isOwned ? ownedLevel + 1 : 1);
          setPreviewLevel(nextLv);
          onEquipSlotSkin('xsuit', activeSpec.id);
          onTriggerXSuitBurst?.('arrival');
          setNotice({ text: isOwned ? `Upgraded to ${nextLv}-Star!` : `Unlocked ${activeSpec.name}!`, tone: 'ok' });
          setBusy(false);
          return;
        }
        if (data.error) {
          setNotice({ text: data.error, tone: 'err' });
          setBusy(false);
          return;
        }
      }
      applyLocal();
    } catch {
      applyLocal();
    } finally {
      setBusy(false);
    }
  };

  const triggerFeature = (kind: XSuitVfxBurstKind) => {
    gameAudio.playUiClick();
    setActiveBurst(kind);
    onTriggerXSuitBurst?.(kind);
    if (kind === 'pose') {
      onPlayEmote?.(EMOTE_CATALOG[0]?.id ?? 'salute');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex h-full w-full overflow-hidden text-white select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Full-stage drag-to-rotate 3D hit area */}
      <div
        className="absolute inset-0 z-0 cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          dragPointerRef.current = e.pointerId;
          lastPosRef.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (dragPointerRef.current !== e.pointerId) return;
          const dx = e.clientX - lastPosRef.current.x;
          const dy = e.clientY - lastPosRef.current.y;
          lastPosRef.current = { x: e.clientX, y: e.clientY };
          onRotateHero?.(isRotatedPortrait ? dy : dx);
        }}
        onPointerUp={() => {
          dragPointerRef.current = null;
        }}
        onPointerCancel={() => {
          dragPointerRef.current = null;
        }}
        onWheel={(e) => {
          setZoom((z) => Math.max(0.75, Math.min(1.65, z - e.deltaY * 0.0012)));
        }}
      />

      {/* LEFT SIDE: Choice X-SUIT strip + Feature VFX icons + Lv.1/Max + Gold CTA */}
      <div className="pointer-events-none relative z-10 flex h-full w-[42%] max-w-[340px] flex-col justify-between p-3 wide:p-4">
        {/* Top-left vertical Choice X-SUIT selectable strip */}
        <div className="hr-no-scrollbar pointer-events-auto flex max-h-[46%] w-14 flex-col gap-1.5 overflow-y-auto pr-0.5">
          {xsuits.map((xs) => {
            const active = xs.id === activeSpec.id;
            const lv = user?.xSuitLevels?.[xs.id] ?? 1;
            const tile = getBgmiTileClasses(xs.rarity, true, lv >= 5, lv);
            return (
              <button
                key={xs.id}
                type="button"
                onClick={() => {
                  gameAudio.playUiClick();
                  setActiveXSuitId(xs.id);
                  setSelectedTileId(null);
                  setNotice(null);
                }}
                className={`relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-[2px] border transition ${tile.bgClass} ${
                  active ? 'border-amber-300 ring-2 ring-amber-400' : 'border-white/30 opacity-85 hover:opacity-100'
                }`}
                title={xs.name}
              >
                <RewardThumb kind="skin" skinId={xs.id} rarity={xs.rarity} xSuitLevel={lv} className="h-full w-full" />
                <span className="absolute left-0 top-0 bg-black/75 px-0.5 text-[6px] font-black uppercase text-amber-200">
                  Choice
                </span>
                <span className="absolute right-0 top-0 bg-black/80 px-0.5 text-[5.5px] font-black text-amber-300">
                  X-SUIT
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom-left feature preview + Lv.1 | Max Level + Title + CTA */}
        <div className="pointer-events-auto space-y-2">
          <div>
            <div className="mb-1 flex items-center gap-0.5 text-[11px] font-extrabold tracking-wide text-white drop-shadow">
              <span>X-Suit</span>
              <ChevronRight className="h-3.5 w-3.5 text-amber-300" />
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { kind: 'pose', icon: User, label: 'Pose', reqLv: 1 },
                  { kind: 'spawn', icon: Sparkles, label: 'Spawn VFX', reqLv: 2 },
                  { kind: 'elim', icon: Flame, label: 'Elim Burst', reqLv: 4 },
                  { kind: 'arrival', icon: Zap, label: 'Arrival Aura', reqLv: 5 },
                ] as Array<{ kind: XSuitVfxBurstKind; icon: React.ComponentType<{ className?: string }>; label: string; reqLv: number }>
              ).map((f) => {
                const Icon = f.icon;
                const active = activeBurst === f.kind;
                const locked = f.reqLv > ownedLevel && previewLevel < f.reqLv;
                return (
                  <button
                    key={f.kind}
                    type="button"
                    title={`Trigger ${f.label}`}
                    onClick={() => triggerFeature(f.kind)}
                    className={`relative flex h-9 w-9 items-center justify-center rounded-[2px] border transition ${
                      active
                        ? 'border-amber-300 bg-amber-500/30 text-amber-200'
                        : 'border-white/25 bg-[#0b101d]/80 text-slate-200 hover:border-amber-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {locked && <Lock className="absolute right-0.5 top-0.5 h-2.5 w-2.5 text-slate-300" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lv. 1 | Max Level segmented toggle + 1-5 stars */}
          <div className="flex items-center gap-2">
            <div className="inline-flex overflow-hidden rounded-[2px] border border-white/25 bg-[#0b101d]/82 text-[10.5px] font-black">
              <button
                type="button"
                onClick={() => setPreviewLevel(1)}
                className={`px-3 py-1 transition ${
                  previewLevel === 1 ? 'bg-white text-slate-950' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                Lv. 1
              </button>
              <button
                type="button"
                onClick={() => setPreviewLevel(5)}
                className={`px-3 py-1 transition ${
                  previewLevel === 5 ? 'bg-white text-slate-950' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                Max Level
              </button>
            </div>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setPreviewLevel(lv)}
                  className="p-0.5"
                  title={`Star ${lv}`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      lv <= previewLevel ? 'fill-amber-400 text-amber-300' : 'text-slate-500'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-sm bg-gradient-to-r from-[#070b14]/88 via-[#070b14]/70 to-transparent px-2 py-1.5">
            <div className="text-[11px] font-bold text-slate-200">
              {activeSpec.name} ({previewLevel}-Star · {toRomanNumeral(previewLevel)})
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="h-3 w-1 bg-rose-500" />
              <span className="font-display text-sm font-black tracking-wide text-white wide:text-base">
                {activeSpec.title}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-slate-300">
              {isOwned ? `Owned Tier: Lv.${ownedLevel} / 5 · Drag 3D hero 360°` : 'Locked · Unlock with Coins in Star Forge'}
            </div>
            {notice && (
              <div
                className={`mt-1 text-[10.5px] font-extrabold ${
                  notice.tone === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {notice.text}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy || isMaxed}
              onClick={handleUpgradeOrUnlock}
              className={`flex items-center justify-center gap-1.5 rounded-[2px] px-4 py-2 text-xs font-black uppercase tracking-wider shadow-xl transition ${
                isMaxed
                  ? 'border border-emerald-400/60 bg-emerald-950/90 text-emerald-300'
                  : 'bg-gradient-to-b from-[#fbd047] via-[#f5b922] to-[#d9950b] text-slate-950 hover:brightness-105'
              }`}
            >
              <Coins className="h-3.5 w-3.5" />
              <span>
                {isMaxed
                  ? 'MAXED LV.5'
                  : isOwned
                  ? `UPGRADE LV.${ownedLevel + 1} · ${upgradeCost}`
                  : `UNLOCK · ${upgradeCost}`}
              </span>
            </button>
            {isOwned && (
              <button
                type="button"
                onClick={() => {
                  gameAudio.playUiClick();
                  onEquipSlotSkin('xsuit', activeSpec.id);
                  onTriggerXSuitBurst?.('arrival');
                  setNotice({ text: `Equipped ${activeSpec.name}`, tone: 'ok' });
                }}
                className={`rounded-[2px] px-4 py-2 text-xs font-black uppercase tracking-wider shadow ${
                  isEquipped
                    ? 'border border-amber-300 bg-slate-900/90 text-amber-300'
                    : 'bg-white/92 text-slate-950 hover:bg-white'
                }`}
              >
                {isEquipped ? 'Equipped' : 'Equip'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT SIDE: Coins + Back button + 3-column dark matching collection grid (matches Image 3) */}
      <div className="pointer-events-none relative z-10 ml-auto flex h-full w-[38%] max-w-[390px] min-w-[235px] flex-col p-3 wide:p-4">
        <div className="pointer-events-auto mb-2.5 flex items-center justify-end gap-3">
          <div className="flex items-center gap-1.5 rounded bg-[#0a0f1c]/82 px-2.5 py-1 text-sm font-black tabular-nums text-amber-300 shadow">
            <Coins className="h-4 w-4 text-amber-400" />
            <span>{(user?.coins ?? 0).toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to Lobby"
            className="flex h-8 w-10 items-center justify-center rounded bg-[#0a0f1c]/82 text-white shadow hover:bg-amber-400 hover:text-slate-950"
          >
            <Undo2 className="h-5 w-5" />
          </button>
        </div>

        <div className="hr-scroll-thin pointer-events-auto grid min-h-0 flex-1 auto-rows-max grid-cols-3 gap-1.5 overflow-y-auto pr-0.5">
          {collectionTiles.map((tile) => {
            const style = getBgmiTileClasses(tile.rarity);
            const selected = selectedTileId === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  gameAudio.playUiClick();
                  setSelectedTileId(tile.id);
                  if (tile.thumbKind === 'emote' && tile.emoteId) {
                    onPlayEmote?.(tile.emoteId);
                    onSetLobbyPreviewOverrides?.({
                      creatureId: activeSpec.linkedCreatureId ?? 'commando',
                      equippedSkins: { xsuit: activeSpec.id },
                      xSuitLevel: previewLevel,
                      itemSpec: null,
                    });
                  } else if (tile.thumbKind === 'skin' && tile.skinId) {
                    const sk = ALL_SKIN_CATALOG.find((s) => s.id === tile.skinId);
                    if (sk && (sk.category === 'helmet' || sk.category === 'bag')) {
                      onSetLobbyPreviewOverrides?.({
                        creatureId: activeSpec.linkedCreatureId ?? 'commando',
                        equippedSkins: { xsuit: activeSpec.id, [sk.category]: sk.id },
                        xSuitLevel: previewLevel,
                        itemSpec: null,
                      });
                    } else if (sk?.category === 'gun') {
                      onSetLobbyPreviewOverrides?.({
                        creatureId: activeSpec.linkedCreatureId ?? 'commando',
                        equippedSkins: { xsuit: activeSpec.id, gun: sk.id },
                        weaponId: sk.previewWeaponId,
                        xSuitLevel: previewLevel,
                        itemSpec: null,
                      });
                    }
                  }
                }}
                title={tile.title}
                className={`relative flex aspect-[3/4] flex-col overflow-hidden rounded-[2px] border transition ${style.bgClass} ${
                  selected ? 'border-amber-300 ring-2 ring-amber-400' : style.borderClass
                }`}
              >
                {tile.discount && (
                  <span className="absolute left-0 top-0 z-10 bg-rose-600 px-1 py-[1px] text-[8px] font-black text-white">
                    {tile.discount}
                  </span>
                )}
                {tile.badge && (
                  <span className="absolute right-0.5 top-0.5 z-10 rounded-[1px] bg-amber-400 px-1 text-[6.5px] font-black italic text-slate-950">
                    {tile.badge}
                  </span>
                )}
                {tile.isAudio && (
                  <Volume2 className="absolute left-1 top-1 z-10 h-3 w-3 text-white/90" />
                )}
                <div className="min-h-0 flex-1 p-1">
                  <RewardThumb
                    kind={tile.thumbKind}
                    skinId={tile.skinId}
                    emoteId={tile.emoteId}
                    supplyType={tile.supplyType}
                    crateType={tile.crateType}
                    rarity={tile.rarity}
                    className="h-full w-full"
                  />
                </div>
                <div className="flex h-5 shrink-0 items-center justify-center gap-0.5 bg-black/78 px-1 text-[9px] font-black">
                  {tile.owned ? (
                    <span className="flex items-center gap-0.5 text-emerald-300">
                      <Check className="h-2.5 w-2.5" /> Owned
                    </span>
                  ) : (
                    <span className="flex items-center gap-0.5 text-amber-300 tabular-nums">
                      <Coins className="h-2.5 w-2.5" /> {tile.price ?? 0}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
