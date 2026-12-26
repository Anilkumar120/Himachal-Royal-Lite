import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Bike,
  Bomb,
  Box,
  Bookmark,
  Camera,
  Car,
  CarFront,
  Check,
  Coins,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Filter,
  Flame,
  HardHat,
  Heart,
  Lock,
  Palette,
  PawPrint,
  Plane,
  RotateCcw,
  RotateCw,
  Search,
  Shield,
  Shirt,
  Smile,
  Sparkles,
  Star,
  Ticket,
  Trash2,
  Truck,
  Upload,
  User,
  Users,
  Wind,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ALL_SKIN_CATALOG,
  ALL_WEAPON_IDS,
  CREATURE_CATALOG,
  DEFAULT_VEHICLE_SKIN,
  EMOTE_CATALOG,
  LOBBY_THEMES,
  PET_CATALOG,
  VEHICLE_CATALOG,
  VEHICLE_SKIN_CATALOG,
  WEAPON_SPECS,
  XSUIT_CATALOG,
  computeRpLevel,
  type CreatureId,
  type EmoteId,
  type EquippedSkins,
  type HimachalDistrict,
  type LobbyThemeId,
  type PetId,
  type PetVariantId,
  type PlayerProfile,
  type SkinCategory,
  type SkinItem,
  type SkinRarity,
  type VehicleKind,
  type WeaponId,
} from '../shared/types.ts';
import type {
  LobbyCameraFocus,
  LobbyDisplayFlags,
  LobbyPreviewOverrides,
} from '../game/GameEngine.ts';
import type { GlbAvatarState } from '../game/glbCharacter.ts';
import type { LobbyStageMode } from '../game/lobbyThemes.ts';
import type { RewardVisualSpec } from '../game/rewardPreview3d.ts';
import type { XSuitVfxBurstKind } from '../game/xsuitVfx.ts';
import { gameAudio } from '../game/audio.ts';
import { CreaturePortraitIcon } from './GameItemIcons.tsx';
import { RewardThumb } from './RewardThumb.tsx';
import { getBgmiTileClasses, getRarityRank, toRomanNumeral } from './bgmiRarity.ts';
import type { ArmoryTabId } from './HubModals.tsx';

type MainCat = 'outfits' | 'guns' | 'vehicles' | 'gear' | 'supplies' | 'pets';
type OutfitSub = 'xsuit' | 'outfit' | 'helmet' | 'cap' | 'bag' | 'pants' | 'hero';
type GunSub = 'all' | 'ar' | 'sniper' | 'smg' | 'lmg' | 'upgradable';
type GearSub = 'throwable' | 'emote' | 'parachute' | 'plane';
type SupplySub = 'all' | 'crates' | 'cards' | 'forge';
type SortMode = 'quality' | 'name' | 'owned';

interface SavedLookPreset {
  name: string;
  creatureId: CreatureId;
  equippedSkins: EquippedSkins;
}

const SAVED_LOOKS_KEY = 'himachal_royale_saved_looks_v1';

const GARAGE_VEHICLE_ORDER: VehicleKind[] = [
  'coupe_rb',
  'zima',
  'thar',
  'uaz_closed',
  'mirado',
  'mirado_open',
  'dacia',
  'buggy',
  'motorcycle',
  'moto_sidecar',
  'scooter',
  'mini_bus',
  'tukshai',
  'monster_truck',
];

const STAR_TIERS = [
  { level: 1, stars: 1, label: '1★' },
  { level: 3, stars: 3, label: '3★' },
  { level: 4, stars: 4, label: '4★' },
  { level: 5, stars: 5, label: '6★' },
];

export interface BgmiInventoryModalProps {
  open: boolean;
  initialTab?: ArmoryTabId;
  user: PlayerProfile | null;
  selectedCreature: CreatureId;
  selectedSkin: string;
  equippedSkins: EquippedSkins;
  equippedVehicleSkins?: Record<string, string>;
  xSuitLevels?: Record<string, number>;
  selectedWeapon: WeaponId;
  selectedPet: PetId;
  selectedPetVariant: PetVariantId;
  selectedZone?: HimachalDistrict;
  faceDataUrl?: string;
  isRotatedPortrait?: boolean;
  lobbyTheme?: LobbyThemeId;
  glbAvatarState?: GlbAvatarState;
  onRotateHero?: (deltaX: number) => void;
  onPreviewVehicle?: (kind: VehicleKind | null, skinId?: string) => void;
  onEquipVehicleSkin?: (kind: VehicleKind, skinId: string) => void;
  onSetLobbyParkedVehicle?: (kind: VehicleKind, skinId: string) => void;
  onPlayEmote?: (emoteId: EmoteId) => void;
  onEquipEmoteWheel?: (emotes: EmoteId[]) => void;
  onClose: () => void;
  onSelectCreature: (c: CreatureId) => void;
  onSelectSkin: (s: string) => void;
  onEquipSlotSkin: (category: SkinCategory, skinId: string) => void;
  onSelectWeapon: (w: WeaponId) => void;
  onSelectPet: (pet: PetId, variant?: PetVariantId) => void;
  onSelectZone?: (zone: HimachalDistrict) => void;
  onUpdateFace: (dataUrl?: string) => void;
  onRenamePlayer?: (newName: string) => Promise<void>;
  onCycleLobbyTheme?: () => void;
  onSetLobbyStageMode?: (mode: LobbyStageMode) => void;
  onSetLobbyDrawerOffset?: (offset: number) => void;
  onSetLobbyZoomFactor?: (zoom: number) => void;
  onSetLobbyCameraFocus?: (focus: LobbyCameraFocus) => void;
  onSetLobbyDisplayFlags?: (flags: LobbyDisplayFlags) => void;
  onSetLobbyPreviewOverrides?: (preview: LobbyPreviewOverrides | null) => void;
  onTriggerXSuitBurst?: (kind?: XSuitVfxBurstKind) => void;
  onSetPetAction?: (action: 'jump' | 'dance' | 'love') => void;
  onOpenXSuitShowcase?: (xsuitId?: string) => void;
  onOpenShopTab?: (tab: 'crates' | 'royal_pass' | 'workshop' | 'spin') => void;
  onUploadGlbFile?: (file: File) => void;
  onUseSampleSoldierGlb?: () => void;
  onUseBuiltinHero?: () => void;
  onToggleGlbFlip?: () => void;
}

interface SupplyCatalogItem {
  id: string;
  name: string;
  sub: Exclude<SupplySub, 'all'>;
  rarity: SkinRarity;
  count: number;
  description: string;
  thumbKind: 'crate' | 'classic_coupon' | 'premium_coupon' | 'rp_card' | 'xp_card' | 'supply';
  crateType?: 'classic' | 'premium';
  supplyType?: 'starforge_stone' | 'star_fragment' | 'paint';
  actionTab: 'crates' | 'royal_pass' | 'workshop';
  actionLabel: string;
}

function mapInitialTab(tab?: ArmoryTabId): {
  main: MainCat;
  outfitSub: OutfitSub;
  gearSub: GearSub;
  looksMode: 'outfits' | 'looks';
} {
  switch (tab) {
    case 'garage':
      return { main: 'vehicles', outfitSub: 'xsuit', gearSub: 'throwable', looksMode: 'outfits' };
    case 'weapons':
      return { main: 'guns', outfitSub: 'xsuit', gearSub: 'throwable', looksMode: 'outfits' };
    case 'pets':
      return { main: 'pets', outfitSub: 'xsuit', gearSub: 'throwable', looksMode: 'outfits' };
    case 'emotes':
      return { main: 'gear', outfitSub: 'xsuit', gearSub: 'emote', looksMode: 'outfits' };
    case 'operators':
      return { main: 'outfits', outfitSub: 'hero', gearSub: 'throwable', looksMode: 'outfits' };
    case 'face':
      return { main: 'outfits', outfitSub: 'xsuit', gearSub: 'throwable', looksMode: 'looks' };
    case 'supplies':
      return { main: 'supplies', outfitSub: 'xsuit', gearSub: 'throwable', looksMode: 'outfits' };
    case 'xsuits':
      return { main: 'outfits', outfitSub: 'xsuit', gearSub: 'throwable', looksMode: 'outfits' };
    case 'skins':
    default:
      return { main: 'outfits', outfitSub: 'xsuit', gearSub: 'throwable', looksMode: 'outfits' };
  }
}

export const BgmiInventoryModal: React.FC<BgmiInventoryModalProps> = ({
  open,
  initialTab,
  user,
  selectedCreature,
  equippedSkins,
  equippedVehicleSkins = {},
  xSuitLevels = {},
  selectedWeapon,
  selectedPet,
  selectedPetVariant,
  faceDataUrl,
  isRotatedPortrait = false,
  lobbyTheme = 'golden_waterfall',
  glbAvatarState,
  onRotateHero,
  onPreviewVehicle,
  onEquipVehicleSkin,
  onSetLobbyParkedVehicle,
  onPlayEmote,
  onClose,
  onSelectCreature,
  onEquipSlotSkin,
  onSelectWeapon,
  onSelectPet,
  onUpdateFace,
  onRenamePlayer,
  onCycleLobbyTheme,
  onSetLobbyStageMode,
  onSetLobbyDrawerOffset,
  onSetLobbyZoomFactor,
  onSetLobbyCameraFocus,
  onSetLobbyDisplayFlags,
  onSetLobbyPreviewOverrides,
  onTriggerXSuitBurst,
  onSetPetAction,
  onOpenXSuitShowcase,
  onOpenShopTab,
  onUploadGlbFile,
  onUseSampleSoldierGlb,
  onUseBuiltinHero,
  onToggleGlbFlip,
}) => {
  const [mainCat, setMainCat] = useState<MainCat>('outfits');
  const [looksMode, setLooksMode] = useState<'outfits' | 'looks'>('outfits');
  const [outfitSub, setOutfitSub] = useState<OutfitSub>('xsuit');
  const [gunSub, setGunSub] = useState<GunSub>('all');
  const [gearSub, setGearSub] = useState<GearSub>('throwable');
  const [supplySub, setSupplySub] = useState<SupplySub>('all');
  const [activeVehicleKind, setActiveVehicleKind] = useState<VehicleKind>('coupe_rb');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('owned');
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [displayFlags, setDisplayFlags] = useState<LobbyDisplayFlags>({});
  const [previewXSuitLevel, setPreviewXSuitLevel] = useState<number>(1);
  const [previewSkin, setPreviewSkin] = useState<SkinItem | null>(null);
  const [previewCreature, setPreviewCreature] = useState<CreatureId | null>(null);
  const [previewVehicleSkinId, setPreviewVehicleSkinId] = useState<string>('veh_silver_spyder');
  const [previewEmoteId, setPreviewEmoteId] = useState<EmoteId | null>(null);
  const [previewPetId, setPreviewPetId] = useState<Exclude<PetId, 'none'>>('bastet_cat');
  const [previewPetVar, setPreviewPetVar] = useState<PetVariantId>('default');
  const [selectedSupplyId, setSelectedSupplyId] = useState<string>('classic_crate');
  const [callsignDraft, setCallsignDraft] = useState(user?.name ?? '');
  const [renameStatus, setRenameStatus] = useState<string | null>(null);
  const [savedLooks, setSavedLooks] = useState<Array<SavedLookPreset | null>>(() => {
    try {
      const raw = localStorage.getItem(SAVED_LOOKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Array<SavedLookPreset | null>;
        if (Array.isArray(parsed) && parsed.length === 3) return parsed;
      }
    } catch {
      // ignore
    }
    return [null, null, null];
  });
  const [savePopoverOpen, setSavePopoverOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const dragPointerRef = useRef<number | null>(null);
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const faceInputRef = useRef<HTMLInputElement | null>(null);
  const syncedOpenKeyRef = useRef<string>('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2000);
  };

  // Sync initial tab on open
  useEffect(() => {
    if (!open) {
      syncedOpenKeyRef.current = '';
      return;
    }
    const mapped = mapInitialTab(initialTab);
    syncedOpenKeyRef.current = `${initialTab ?? 'skins'}`;
    setMainCat(mapped.main);
    setOutfitSub(mapped.outfitSub);
    setGearSub(mapped.gearSub);
    setLooksMode(mapped.looksMode);
    setCinemaMode(false);
    setZoom(1);
    setSearchQuery('');
    setCallsignDraft(user?.name ?? '');
    setPreviewSkin(null);
    setPreviewCreature(null);
    setPreviewEmoteId(null);
    const activePet = selectedPet === 'none' ? 'bastet_cat' : selectedPet;
    setPreviewPetId(activePet);
    setPreviewPetVar(selectedPetVariant || 'default');
    const curX = equippedSkins.xsuit && equippedSkins.xsuit !== 'xsuit_none' ? equippedSkins.xsuit : 'xsuit_pharaoh';
    setPreviewXSuitLevel(Math.max(1, Math.min(5, xSuitLevels[curX] ?? 1)));
    const initVehKind: VehicleKind = 'coupe_rb';
    setActiveVehicleKind(initVehKind);
    setPreviewVehicleSkinId(equippedVehicleSkins[initVehKind] ?? 'veh_silver_spyder');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab]);

  const unlockedSet = useMemo(() => {
    const s = new Set<string>(user?.unlockedSkins ?? []);
    for (const sk of ALL_SKIN_CATALOG) {
      if (sk.unlockSource === 'starter') s.add(sk.id);
    }
    for (const vs of VEHICLE_SKIN_CATALOG) {
      if (vs.unlockSource === 'starter') s.add(vs.id);
    }
    return s;
  }, [user?.unlockedSkins]);

  const suppliesList = useMemo<SupplyCatalogItem[]>(() => {
    const forgeStones = Math.max(2, Math.floor((user?.coins ?? 0) / 300));
    const forgeFrags = Math.max(12, Math.floor((user?.coins ?? 0) / 40));
    return [
      {
        id: 'classic_crate',
        name: 'Classic Supply Crate',
        sub: 'crates',
        rarity: 'Epic',
        count: user?.classicCrateCoupons ?? 2,
        description: 'Open in Crates to roll Mythic & Epic outfits, firearm finishes, backpacks, and vehicle wraps.',
        thumbKind: 'classic_coupon',
        crateType: 'classic',
        actionTab: 'crates',
        actionLabel: 'Use Coupon',
      },
      {
        id: 'premium_crate',
        name: 'Premium Royal Crate',
        sub: 'crates',
        rarity: 'Mythic',
        count: user?.premiumCrateCoupons ?? 1,
        description: 'Guaranteed high-tier crate featuring Conqueror vehicles, X-Suit accessories, and signature weapons.',
        thumbKind: 'premium_coupon',
        crateType: 'premium',
        actionTab: 'crates',
        actionLabel: 'Use Coupon',
      },
      {
        id: 'rp_card',
        name: 'Royale Pass Mission Card',
        sub: 'cards',
        rarity: 'Epic',
        count: user?.rpPointCards ?? 2,
        description: 'Instantly boost your Royale Pass rank inside the Season Pass terminal.',
        thumbKind: 'rp_card',
        actionTab: 'royal_pass',
        actionLabel: 'Open Pass',
      },
      {
        id: 'xp_card',
        name: '2x Expedition XP Card',
        sub: 'cards',
        rarity: 'Rare',
        count: user?.xpCards ?? 1,
        description: 'Doubles career XP earned in Classic & Arena matches across Himachal Pradesh.',
        thumbKind: 'xp_card',
        actionTab: 'royal_pass',
        actionLabel: 'Activate',
      },
      {
        id: 'starforge_stone',
        name: 'Starforge Stone',
        sub: 'forge',
        rarity: 'Mythic',
        count: forgeStones,
        description: 'Rare crystalline core required to evolve mythic X-Suits to higher star tiers and unlock arrival VFX.',
        thumbKind: 'supply',
        supplyType: 'starforge_stone',
        actionTab: 'workshop',
        actionLabel: 'Open Forge',
      },
      {
        id: 'star_fragment',
        name: 'Star Fragment',
        sub: 'forge',
        rarity: 'Epic',
        count: forgeFrags,
        description: 'Radiant gilded prism used alongside Starforge Stones inside the X-Suit Star Forge.',
        thumbKind: 'supply',
        supplyType: 'star_fragment',
        actionTab: 'workshop',
        actionLabel: 'Open Forge',
      },
      {
        id: 'weapon_paint',
        name: 'Tactical Lab Paint',
        sub: 'forge',
        rarity: 'Rare',
        count: 6,
        description: 'Anodized metallic coating used in Gun Lab to refine upgradable firearm finishes.',
        thumbKind: 'supply',
        supplyType: 'paint',
        actionTab: 'workshop',
        actionLabel: 'Gun Lab',
      },
    ];
  }, [user]);

  const activeSupply =
    suppliesList.find((s) => s.id === selectedSupplyId) ?? suppliesList[0];

  // Keep engine callback refs stable so inline parent arrows never trigger 3D rebuild churn
  const cbRef = useRef({
    onSetLobbyDrawerOffset,
    onSetLobbyZoomFactor,
    onSetLobbyDisplayFlags,
    onSetLobbyStageMode,
    onSetLobbyPreviewOverrides,
    onPreviewVehicle,
    onSetLobbyCameraFocus,
  });
  cbRef.current = {
    onSetLobbyDrawerOffset,
    onSetLobbyZoomFactor,
    onSetLobbyDisplayFlags,
    onSetLobbyStageMode,
    onSetLobbyPreviewOverrides,
    onPreviewVehicle,
    onSetLobbyCameraFocus,
  };

  // Drive GameEngine 3D stage mode, offset, zoom, and live preview
  useEffect(() => {
    if (!open) return;
    cbRef.current.onSetLobbyDrawerOffset?.(cinemaMode ? 0 : 0.175);
    cbRef.current.onSetLobbyZoomFactor?.(zoom);
  }, [open, cinemaMode, zoom]);

  useEffect(() => {
    if (!open) return;
    cbRef.current.onSetLobbyDisplayFlags?.(displayFlags);
  }, [open, displayFlags]);

  useEffect(() => {
    if (!open) return;
    const cb = cbRef.current;
    const initialMapped = mapInitialTab(initialTab);
    const openKey = `${initialTab ?? 'skins'}`;
    if (syncedOpenKeyRef.current === openKey && initialMapped.main === 'vehicles' && mainCat !== 'vehicles') {
      syncedOpenKeyRef.current = '';
      return;
    }
    if (mainCat === 'vehicles') {
      cb.onSetLobbyStageMode?.('garage');
      cb.onSetLobbyPreviewOverrides?.(null);
      cb.onPreviewVehicle?.(activeVehicleKind, previewVehicleSkinId);
      return;
    }

    cb.onPreviewVehicle?.(null);

    if (mainCat === 'guns') {
      const gunItem = previewSkin && previewSkin.category === 'gun' ? previewSkin : null;
      const spec: RewardVisualSpec | null = gunItem
        ? {
            kind: 'skin',
            skinId: gunItem.id,
            preferredWeapon: gunItem.previewWeaponId ?? selectedWeapon,
            rarity: gunItem.rarity,
          }
        : {
            kind: 'skin',
            skinId: equippedSkins.gun,
            preferredWeapon: selectedWeapon,
          };
      const tile = getBgmiTileClasses(gunItem?.rarity ?? 'Epic');
      cb.onSetLobbyStageMode?.('hangar');
      cb.onSetLobbyPreviewOverrides?.({ itemSpec: spec, accentHex: tile.accentHex });
      return;
    }

    if (mainCat === 'gear' && gearSub !== 'emote') {
      const skin =
        previewSkin && previewSkin.category === gearSub
          ? previewSkin
          : ALL_SKIN_CATALOG.find((s) => s.id === equippedSkins[gearSub]) ??
            ALL_SKIN_CATALOG.find((s) => s.category === gearSub);
      if (skin) {
        const tile = getBgmiTileClasses(skin.rarity);
        cb.onSetLobbyStageMode?.('hangar');
        cb.onSetLobbyPreviewOverrides?.({
          itemSpec: { kind: 'skin', skinId: skin.id, rarity: skin.rarity },
          accentHex: tile.accentHex,
        });
        return;
      }
    }

    if (mainCat === 'supplies' && activeSupply) {
      const tile = getBgmiTileClasses(activeSupply.rarity);
      cb.onSetLobbyStageMode?.('hangar');
      cb.onSetLobbyPreviewOverrides?.({
        itemSpec: {
          kind: activeSupply.thumbKind,
          crateType: activeSupply.crateType,
          supplyType: activeSupply.supplyType,
          rarity: activeSupply.rarity,
        },
        accentHex: tile.accentHex,
      });
      return;
    }

    if (mainCat === 'pets') {
      cb.onSetLobbyStageMode?.('lobby');
      cb.onSetLobbyPreviewOverrides?.({
        petId: previewPetId,
        petVariant: previewPetVar,
      });
      cb.onSetLobbyCameraFocus?.('pet');
      return;
    }

    // Outfits or Emotes -> live hero stage
    cb.onSetLobbyStageMode?.('lobby');
    const overrides: LobbyPreviewOverrides = {};
    let hasOverride = false;
    if (previewCreature) {
      overrides.creatureId = previewCreature;
      hasOverride = true;
    }
    if (previewSkin) {
      const patch: Partial<EquippedSkins> = { [previewSkin.category]: previewSkin.id };
      if (previewSkin.category === 'outfit') {
        patch.xsuit = 'xsuit_none';
      }
      if (previewSkin.category === 'xsuit') {
        overrides.xSuitLevel = previewXSuitLevel;
        const xs = XSUIT_CATALOG.find((x) => x.id === previewSkin.id);
        if (xs?.linkedCreatureId) {
          overrides.creatureId = xs.linkedCreatureId;
        }
      }
      overrides.equippedSkins = patch;
      hasOverride = true;
    } else if (equippedSkins.xsuit && equippedSkins.xsuit !== 'xsuit_none') {
      overrides.xSuitLevel = previewXSuitLevel;
      hasOverride = true;
    }
    cb.onSetLobbyPreviewOverrides?.(hasOverride ? overrides : null);
    if (mainCat === 'outfits' && (outfitSub === 'helmet' || outfitSub === 'cap')) {
      cb.onSetLobbyCameraFocus?.('face');
    } else {
      cb.onSetLobbyCameraFocus?.('hero');
    }
  }, [
    open,
    mainCat,
    outfitSub,
    gearSub,
    activeVehicleKind,
    previewVehicleSkinId,
    previewSkin,
    previewCreature,
    previewXSuitLevel,
    previewPetId,
    previewPetVar,
    activeSupply,
    selectedWeapon,
    equippedSkins,
  ]);

  const hasActiveXSuit = Boolean(equippedSkins.xsuit && equippedSkins.xsuit !== 'xsuit_none');

  // Filtered skin lists
  const outfitItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list: SkinItem[];
    if (outfitSub === 'xsuit') {
      list = ALL_SKIN_CATALOG.filter((s) => s.category === 'xsuit' || s.category === 'outfit').filter(
        (s) => s.id !== 'xsuit_none'
      );
    } else {
      list = ALL_SKIN_CATALOG.filter((s) => s.category === outfitSub && s.id !== 'xsuit_none');
    }
    if (ownedOnly) list = list.filter((s) => unlockedSet.has(s.id));
    if (q) list = list.filter((s) => s.name.toLowerCase().includes(q));
    return [...list].sort((a, b) => {
      const aEq = !(a.category === 'outfit' && hasActiveXSuit) && equippedSkins[a.category] === a.id ? 1 : 0;
      const bEq = !(b.category === 'outfit' && hasActiveXSuit) && equippedSkins[b.category] === b.id ? 1 : 0;
      if (aEq !== bEq) return bEq - aEq;
      if (outfitSub === 'xsuit') {
        const aX = a.category === 'xsuit' ? 1 : 0;
        const bX = b.category === 'xsuit' ? 1 : 0;
        if (aX !== bX) return bX - aX;
      }
      const ao = unlockedSet.has(a.id) ? 1 : 0;
      const bo = unlockedSet.has(b.id) ? 1 : 0;
      if (ao !== bo) return bo - ao;
      if (sortMode === 'name') return a.name.localeCompare(b.name);
      const ra = getRarityRank(a.rarity, a.category === 'xsuit', xSuitLevels[a.id] ?? 1);
      const rb = getRarityRank(b.rarity, b.category === 'xsuit', xSuitLevels[b.id] ?? 1);
      return rb - ra || a.name.localeCompare(b.name);
    });
  }, [outfitSub, searchQuery, ownedOnly, sortMode, unlockedSet, equippedSkins, xSuitLevels, hasActiveXSuit]);

  const gunItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = ALL_SKIN_CATALOG.filter((s) => s.category === 'gun');
    if (gunSub === 'upgradable') list = list.filter((s) => s.upgradable || s.rarity === 'Mythic' || s.rarity === 'Conqueror');
    else if (gunSub !== 'all') {
      list = list.filter((s) => {
        const w = s.previewWeaponId ? WEAPON_SPECS[s.previewWeaponId] : undefined;
        if (!w) return gunSub === 'ar';
        const cat = String(w.category).toLowerCase();
        if (gunSub === 'sniper') return cat.includes('sniper') || cat.includes('dmr');
        return cat.includes(gunSub);
      });
    }
    if (ownedOnly) list = list.filter((s) => unlockedSet.has(s.id));
    if (q) list = list.filter((s) => s.name.toLowerCase().includes(q));
    return [...list].sort((a, b) => {
      const ra = getRarityRank(a.rarity);
      const rb = getRarityRank(b.rarity);
      return sortMode === 'name' ? a.name.localeCompare(b.name) : rb - ra;
    });
  }, [gunSub, searchQuery, ownedOnly, sortMode, unlockedSet]);

  const vehicleSkinItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = VEHICLE_SKIN_CATALOG.filter((vs) =>
      vs.id === DEFAULT_VEHICLE_SKIN || !vs.preferredVehicleKind || vs.preferredVehicleKind === activeVehicleKind
    );
    // Also show all universal mythic/starter finishes below exact matches so every vehicle has rich choices
    const matchingIds = new Set(list.map((v) => v.id));
    const others = VEHICLE_SKIN_CATALOG.filter((v) => !matchingIds.has(v.id));
    list = [...list, ...others];
    if (ownedOnly) list = list.filter((s) => unlockedSet.has(s.id));
    if (q) list = list.filter((s) => s.name.toLowerCase().includes(q));
    return list.sort((a, b) => {
      const aMatch = a.preferredVehicleKind === activeVehicleKind ? 1 : 0;
      const bMatch = b.preferredVehicleKind === activeVehicleKind ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      return getRarityRank(b.rarity) - getRarityRank(a.rarity);
    });
  }, [activeVehicleKind, searchQuery, ownedOnly, unlockedSet]);

  const gearItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (gearSub === 'emote') return [];
    let list = ALL_SKIN_CATALOG.filter((s) => s.category === gearSub);
    if (ownedOnly) list = list.filter((s) => unlockedSet.has(s.id));
    if (q) list = list.filter((s) => s.name.toLowerCase().includes(q));
    return [...list].sort((a, b) => getRarityRank(b.rarity) - getRarityRank(a.rarity));
  }, [gearSub, searchQuery, ownedOnly, unlockedSet]);

  const filteredSupplies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suppliesList.filter(
      (s) => (supplySub === 'all' || s.sub === supplySub) && (!q || s.name.toLowerCase().includes(q))
    );
  }, [suppliesList, supplySub, searchQuery]);

  if (!open) return null;

  const isLightDrawer = mainCat === 'outfits';
  const activeXSuitId =
    previewSkin?.category === 'xsuit'
      ? previewSkin.id
      : !previewSkin && equippedSkins.xsuit && equippedSkins.xsuit !== 'xsuit_none'
      ? equippedSkins.xsuit
      : null;
  const showStarRail = mainCat === 'outfits' && !cinemaMode && Boolean(activeXSuitId);
  const ownedXSuitLevel = activeXSuitId ? xSuitLevels[activeXSuitId] ?? 1 : 1;
  const activeThemeLabel =
    LOBBY_THEMES.find((t) => t.id === lobbyTheme)?.label ?? 'Golden Temple';
  const rpProgress = computeRpLevel(user);

  const handleSaveLook = (slotIdx: number) => {
    const next = [...savedLooks];
    next[slotIdx] = {
      name: `Look ${slotIdx + 1}`,
      creatureId: selectedCreature,
      equippedSkins: { ...equippedSkins },
    };
    setSavedLooks(next);
    try {
      localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setSavePopoverOpen(false);
    showToast(`Saved Look ${slotIdx + 1}`);
  };

  const handleLoadLook = (slotIdx: number) => {
    const preset = savedLooks[slotIdx];
    if (!preset) return;
    onSelectCreature(preset.creatureId);
    (Object.keys(preset.equippedSkins) as SkinCategory[]).forEach((cat) => {
      const id = preset.equippedSkins[cat];
      if (id) onEquipSlotSkin(cat, id);
    });
    setPreviewSkin(null);
    setPreviewCreature(null);
    setSavePopoverOpen(false);
    showToast(`Equipped ${preset.name}`);
  };

  const handleFaceFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateFace(reader.result);
        showToast('Face texture updated');
      }
    };
    reader.readAsDataURL(file);
  };

  // Compute bottom-center nameplate data
  let nameplateTitle = '';
  let nameplateSub = '';
  let nameplateRarity: string = 'Mythic';
  let nameplateIsXSuit = false;
  let nameplateCta: { label: string; gold?: boolean; disabled?: boolean; onClick: () => void } | null = null;
  let nameplateSecCta: { label: string; onClick: () => void } | null = null;

  if (mainCat === 'vehicles') {
    const vSpec = VEHICLE_CATALOG.find((v) => v.id === activeVehicleKind);
    const vSkin = VEHICLE_SKIN_CATALOG.find((s) => s.id === previewVehicleSkinId);
    const owned = unlockedSet.has(previewVehicleSkinId);
    const isEq = (equippedVehicleSkins[activeVehicleKind] ?? DEFAULT_VEHICLE_SKIN) === previewVehicleSkinId;
    nameplateTitle = vSkin?.name ?? vSpec?.name ?? 'Vehicle';
    nameplateSub = `${vSpec?.name ?? activeVehicleKind} · ${Math.round((vSpec?.topSpeed ?? 36) * 3.6)} km/h`;
    nameplateRarity = vSkin?.rarity ?? 'Common';
    nameplateCta = owned
      ? {
          label: isEq ? 'Equipped' : 'Equip Finish',
          gold: !isEq,
          disabled: isEq,
          onClick: () => {
            gameAudio.playUiClick();
            onEquipVehicleSkin?.(activeVehicleKind, previewVehicleSkinId);
            showToast(`Equipped ${nameplateTitle}`);
          },
        }
      : {
          label: `Locked · ${vSkin?.unlockSource?.toUpperCase() ?? 'CRATE'}`,
          onClick: () => onOpenShopTab?.(vSkin?.unlockSource === 'spin' ? 'spin' : vSkin?.unlockSource === 'pass' ? 'royal_pass' : 'crates'),
        };
    if (owned && onSetLobbyParkedVehicle) {
      nameplateSecCta = {
        label: 'Park in Lobby',
        onClick: () => {
          onSetLobbyParkedVehicle(activeVehicleKind, previewVehicleSkinId);
          showToast('Parked in Lobby Showcase');
        },
      };
    }
  } else if (mainCat === 'pets') {
    const pSpec = PET_CATALOG.find((p) => p.id === previewPetId) ?? PET_CATALOG[0];
    const isEq = selectedPet === previewPetId && selectedPetVariant === previewPetVar;
    nameplateTitle = pSpec.name;
    nameplateSub = pSpec.tagline;
    nameplateRarity = 'Mythic';
    nameplateCta = {
      label: isEq ? 'Following You' : 'Set Companion',
      gold: !isEq,
      disabled: isEq,
      onClick: () => {
        onSelectPet(previewPetId, previewPetVar);
        onSetPetAction?.('jump');
        showToast(`${pSpec.name} equipped`);
      },
    };
    nameplateSecCta = {
      label: 'Dance',
      onClick: () => onSetPetAction?.('dance'),
    };
  } else if (mainCat === 'gear' && gearSub === 'emote') {
    const em = EMOTE_CATALOG.find((e) => e.id === previewEmoteId) ?? EMOTE_CATALOG[0];
    nameplateTitle = em.name;
    nameplateSub = '3D Lobby & Victory Emote';
    nameplateRarity = 'Epic';
    nameplateCta = {
      label: 'Play Emote',
      gold: true,
      onClick: () => onPlayEmote?.(em.id),
    };
  } else if (mainCat === 'outfits' && outfitSub === 'hero') {
    const cr = CREATURE_CATALOG.find((c) => c.id === (previewCreature ?? selectedCreature)) ?? CREATURE_CATALOG[0];
    const isEq = selectedCreature === cr.id;
    nameplateTitle = cr.name;
    nameplateSub = cr.tagline;
    nameplateRarity = 'Legendary';
    nameplateCta = {
      label: isEq ? 'Active Hero' : 'Deploy Hero',
      gold: !isEq,
      disabled: isEq,
      onClick: () => {
        onSelectCreature(cr.id);
        setPreviewCreature(null);
        showToast(`Hero: ${cr.name}`);
      },
    };
  } else if (previewSkin) {
    const owned = unlockedSet.has(previewSkin.id);
    const isEq = equippedSkins[previewSkin.category] === previewSkin.id;
    nameplateTitle = previewSkin.name;
    nameplateSub = previewSkin.description ?? `${previewSkin.rarity} ${previewSkin.category.toUpperCase()}`;
    nameplateRarity = previewSkin.rarity;
    nameplateIsXSuit = previewSkin.category === 'xsuit';
    nameplateCta = owned
      ? {
          label: isEq ? 'Equipped' : 'Equip',
          gold: !isEq,
          disabled: isEq,
          onClick: () => {
            gameAudio.playUiClick();
            onEquipSlotSkin(previewSkin.category, previewSkin.id);
            if (previewSkin.category === 'xsuit') {
              onTriggerXSuitBurst?.('spawn');
            }
            if (previewSkin.category === 'gun' && previewSkin.previewWeaponId) {
              onSelectWeapon(previewSkin.previewWeaponId);
            }
            showToast(`Equipped ${previewSkin.name}`);
          },
        }
      : {
          label: previewSkin.category === 'xsuit' ? 'Unlock in Forge' : `Get in ${previewSkin.unlockSource.toUpperCase()}`,
          onClick: () => {
            if (previewSkin.category === 'xsuit' && onOpenXSuitShowcase) {
              onOpenXSuitShowcase(previewSkin.id);
            } else {
              onOpenShopTab?.(previewSkin.unlockSource === 'pass' ? 'royal_pass' : previewSkin.unlockSource === 'spin' ? 'spin' : 'crates');
            }
          },
        };
    if (previewSkin.category === 'xsuit' && onOpenXSuitShowcase) {
      nameplateSecCta = {
        label: 'X-Suit Forge',
        onClick: () => onOpenXSuitShowcase(previewSkin.id),
      };
    }
  } else if (mainCat === 'guns') {
    const eqGun = ALL_SKIN_CATALOG.find((s) => s.id === equippedSkins.gun);
    nameplateTitle = eqGun?.name ?? WEAPON_SPECS[selectedWeapon].name;
    nameplateSub = 'Equipped Firearm Finish · Drag 360°';
    nameplateRarity = eqGun?.rarity ?? 'Common';
  }

  const nameplateStyle = getBgmiTileClasses(nameplateRarity, nameplateIsXSuit, previewXSuitLevel >= 5, previewXSuitLevel);

  const toggleFlag = (key: keyof LobbyDisplayFlags) => {
    setDisplayFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex h-full w-full overflow-hidden select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* LEFT 3D VIEWPORT (65% when drawer open, 100% in cinema mode) */}
      <div
        className={`relative h-full min-w-0 flex-1 touch-none ${cinemaMode ? 'w-full' : ''}`}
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
          setZoom((z) => Math.max(0.72, Math.min(1.85, z - e.deltaY * 0.0012)));
        }}
      >
        {/* Toast feedback */}
        {toastMsg && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded border border-amber-400/80 bg-[#0b101d]/92 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-300 shadow-xl">
            {toastMsg}
          </div>
        )}

        {/* Cinema exit floating button */}
        {cinemaMode && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setCinemaMode(false)}
            className="absolute right-3 top-3 z-30 flex items-center gap-1.5 rounded border border-amber-400/80 bg-[#0b101d]/90 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300 shadow-xl hover:bg-amber-400 hover:text-slate-950"
          >
            <Eye className="h-3.5 w-3.5" />
            Exit Preview
          </button>
        )}

        {/* Far-left slim vertical utility rail (matches Image 2) */}
        {!cinemaMode && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-2.5 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1.5"
          >
            {[
              {
                id: 'helm',
                icon: HardHat,
                label: 'Hide Helmet',
                active: Boolean(displayFlags.hideHelmet),
                onClick: () => toggleFlag('hideHelmet'),
              },
              {
                id: 'bag',
                icon: Backpack,
                label: 'Hide Backpack',
                active: Boolean(displayFlags.hideBag),
                onClick: () => toggleFlag('hideBag'),
              },
              {
                id: 'gun',
                icon: Crosshair,
                label: 'Hide Weapon',
                active: Boolean(displayFlags.hideWeapon),
                onClick: () => toggleFlag('hideWeapon'),
              },
              {
                id: 'pet',
                icon: PawPrint,
                label: 'Hide Companion',
                active: Boolean(displayFlags.hidePet),
                onClick: () => toggleFlag('hidePet'),
              },
              {
                id: 'car',
                icon: Car,
                label: 'Hide Lobby Car',
                active: Boolean(displayFlags.hideVehicle),
                onClick: () => toggleFlag('hideVehicle'),
              },
              {
                id: 'cinema',
                icon: EyeOff,
                label: 'Cinema View',
                active: cinemaMode,
                onClick: () => setCinemaMode(true),
              },
              {
                id: 'theme',
                icon: Palette,
                label: `Stage: ${activeThemeLabel}`,
                active: false,
                onClick: () => onCycleLobbyTheme?.(),
              },
            ].map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.id}
                  type="button"
                  title={btn.label}
                  onClick={btn.onClick}
                  className={`flex h-8 w-8 items-center justify-center rounded-sm border transition ${
                    btn.active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-300'
                      : 'border-white/15 bg-[#121620]/82 text-slate-200 hover:border-amber-300/70 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}

            {/* Save Look button */}
            <div className="relative mt-1">
              <button
                type="button"
                onClick={() => setSavePopoverOpen((v) => !v)}
                className="flex items-center gap-1 rounded-sm border border-white/20 bg-[#121620]/88 px-2 py-1.5 text-[10px] font-bold text-slate-100 hover:border-amber-400"
                title="Save or load 3 outfit presets"
              >
                <Bookmark className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden whitespace-nowrap wide:inline">Save Look</span>
              </button>
              {savePopoverOpen && (
                <div className="absolute bottom-0 left-full ml-1.5 w-40 rounded border border-amber-400/50 bg-[#0d1220]/95 p-1.5 shadow-2xl">
                  <div className="mb-1 text-[9px] font-black uppercase tracking-wider text-amber-300">
                    Saved Looks
                  </div>
                  {[0, 1, 2].map((idx) => {
                    const preset = savedLooks[idx];
                    return (
                      <div key={idx} className="mb-1 flex items-center gap-1 last:mb-0">
                        <button
                          type="button"
                          disabled={!preset}
                          onClick={() => handleLoadLook(idx)}
                          className={`flex-1 truncate rounded px-1.5 py-1 text-left text-[10px] font-bold ${
                            preset
                              ? 'bg-slate-800 text-white hover:bg-amber-400 hover:text-slate-950'
                              : 'bg-slate-900/60 text-slate-500'
                          }`}
                        >
                          {preset ? preset.name : `Empty ${idx + 1}`}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveLook(idx)}
                          className="rounded bg-amber-500/20 px-1.5 py-1 text-[9px] font-extrabold text-amber-300 hover:bg-amber-400 hover:text-slate-950"
                        >
                          Save
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Vertical 4-slot X-Suit Star Tier Selector (right edge of 3D viewport, matches Image 2) */}
        {showStarRail && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute right-2.5 top-[14%] z-20 flex flex-col gap-1.5"
          >
            {STAR_TIERS.map((tier) => {
              const selected = previewXSuitLevel === tier.level;
              const locked = tier.level > ownedXSuitLevel;
              return (
                <button
                  key={tier.level}
                  type="button"
                  onClick={() => {
                    gameAudio.playUiClick();
                    setPreviewXSuitLevel(tier.level);
                    onTriggerXSuitBurst?.(tier.level >= 4 ? 'arrival' : 'pose');
                  }}
                  title={`Preview ${tier.label} X-Suit form`}
                  className={`relative flex h-11 w-10 flex-col items-center justify-center rounded-sm border transition ${
                    selected
                      ? 'border-amber-400 bg-amber-500/28 ring-2 ring-amber-400/80'
                      : 'border-white/25 bg-[#1b202c]/78 hover:border-amber-300'
                  }`}
                >
                  {locked && (
                    <Lock className="absolute right-0.5 top-0.5 h-2.5 w-2.5 text-slate-200/85" />
                  )}
                  <Shirt className={`h-4 w-4 ${selected ? 'text-amber-200' : 'text-slate-300'}`} />
                  <span className="mt-0.5 text-[8px] font-black leading-none text-amber-300">
                    {'★'.repeat(Math.min(5, tier.stars))}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Supplies Floating Item Detail Card (left of 3D stage, matches Image 10) */}
        {mainCat === 'supplies' && activeSupply && !cinemaMode && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-12 top-1/2 z-20 w-52 -translate-y-1/2 rounded border border-white/15 bg-[#111623]/92 p-3 text-slate-100 shadow-2xl wide:w-60"
          >
            <div className={`h-0.5 w-full ${getBgmiTileClasses(activeSupply.rarity).accentBarClass}`} />
            <div className="mt-2 flex items-center gap-2.5">
              <div
                className={`h-14 w-14 shrink-0 rounded-sm border p-1 ${
                  getBgmiTileClasses(activeSupply.rarity).bgClass
                } ${getBgmiTileClasses(activeSupply.rarity).borderClass}`}
              >
                <RewardThumb
                  kind={activeSupply.thumbKind}
                  crateType={activeSupply.crateType}
                  supplyType={activeSupply.supplyType}
                  rarity={activeSupply.rarity}
                  eager
                />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-white">{activeSupply.name}</div>
                <div className="mt-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
                  Owned: {activeSupply.count}
                </div>
              </div>
            </div>
            <p className="mt-2 text-[10.5px] leading-snug text-slate-300">
              {activeSupply.description}
            </p>
            <button
              type="button"
              onClick={() => onOpenShopTab?.(activeSupply.actionTab)}
              className="mt-3 w-full rounded-sm bg-gradient-to-b from-[#fbd047] to-[#d9950b] py-1.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow hover:brightness-105"
            >
              {activeSupply.actionLabel}
            </button>
          </div>
        )}

        {/* Bottom-left compact zoom/rotate controls */}
        {!cinemaMode && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-2.5 left-2.5 z-20 flex items-center gap-1 rounded border border-white/15 bg-[#0e1320]/84 p-1 text-slate-200"
          >
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.72, z - 0.16))}
              className="rounded p-1 hover:bg-white/10"
              title="Zoom Out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.85, z + 0.16))}
              className="rounded p-1 hover:bg-white/10"
              title="Zoom In"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onRotateHero?.(45)}
              className="rounded p-1 hover:bg-white/10"
              title="Rotate 3D Model"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                onRotateHero?.(-45);
              }}
              className="rounded p-1 hover:bg-white/10"
              title="Reset View"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Bottom-center rarity-topped compact Nameplate + CTA */}
        {!cinemaMode && nameplateTitle && mainCat !== 'supplies' && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-2.5 left-1/2 z-20 flex max-w-[72%] -translate-x-1/2 items-center gap-2.5 rounded-sm border border-white/15 bg-[#0d1220]/90 px-3 py-1.5 shadow-2xl"
          >
            <div className={`absolute inset-x-0 top-0 h-[2px] ${nameplateStyle.nameplateTopClass}`} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`shrink-0 rounded-[2px] px-1 py-0.5 text-[8px] font-black uppercase tracking-wider ${nameplateStyle.nameplateBadgeClass}`}
                >
                  {nameplateIsXSuit ? `X-SUIT ${toRomanNumeral(previewXSuitLevel)}` : nameplateStyle.label}
                </span>
                <span className="truncate text-xs font-extrabold text-white">{nameplateTitle}</span>
              </div>
              {nameplateSub && (
                <div className="truncate text-[9.5px] text-slate-300">{nameplateSub}</div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {nameplateSecCta && (
                <button
                  type="button"
                  onClick={nameplateSecCta.onClick}
                  className="whitespace-nowrap rounded-sm border border-amber-400/60 bg-slate-900/90 px-2 py-1 text-[10px] font-extrabold uppercase text-amber-300 hover:bg-amber-400 hover:text-slate-950"
                >
                  {nameplateSecCta.label}
                </button>
              )}
              {nameplateCta && (
                <button
                  type="button"
                  disabled={nameplateCta.disabled}
                  onClick={nameplateCta.onClick}
                  className={`whitespace-nowrap rounded-sm px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition ${
                    nameplateCta.disabled
                      ? 'border border-emerald-400/50 bg-emerald-950/80 text-emerald-300'
                      : nameplateCta.gold
                      ? 'bg-gradient-to-b from-[#fbd047] to-[#d9950b] text-slate-950 hover:brightness-105'
                      : 'border border-white/25 bg-slate-800 text-amber-200 hover:bg-slate-700'
                  }`}
                >
                  {nameplateCta.label}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT TRANSLUCENT DRAWER (~36% width, light-frosted on Outfits, dark-frosted on others) */}
      {!cinemaMode && (
        <aside
          className={`flex h-full w-[42%] max-w-[440px] min-w-[270px] shrink-0 flex-col border-l shadow-2xl wide:w-[36%] ${
            isLightDrawer
              ? 'border-white/50 bg-[rgba(229,233,239,0.90)] text-slate-900'
              : 'border-white/15 bg-[rgba(14,19,32,0.90)] text-slate-100'
          }`}
        >
          {/* Top Currency & Close Header */}
          <div
            className={`flex h-10 shrink-0 items-center justify-between gap-2 border-b px-2.5 ${
              isLightDrawer ? 'border-slate-400/40 bg-[rgba(216,221,230,0.65)]' : 'border-white/10 bg-[#0b101d]/80'
            }`}
          >
            <div className="flex items-center gap-1 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[9.5px] font-black uppercase tracking-wide text-emerald-700">
              <Check className="h-3 w-3" />
              <span className="tabular-nums">
                Owned {unlockedSet.size}/{ALL_SKIN_CATALOG.length + VEHICLE_SKIN_CATALOG.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 text-[11px] font-black tabular-nums">
              <Ticket className="h-3.5 w-3.5 text-sky-500" />
              <span>{(user?.classicCrateCoupons ?? 0) + (user?.premiumCrateCoupons ?? 0)}</span>
            </div>
            <div className="flex items-center gap-1 text-[11px] font-black tabular-nums">
              <Crown className="h-3.5 w-3.5 text-amber-500" />
              <span>RP {rpProgress.rpLevel}</span>
            </div>
            <div className="flex items-center gap-1 text-[11px] font-black tabular-nums">
              <Coins className="h-3.5 w-3.5 text-amber-500" />
              <span>{(user?.coins ?? 0).toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Inventory"
              className={`ml-1 flex h-7 w-7 items-center justify-center rounded-sm transition ${
                isLightDrawer
                  ? 'text-slate-800 hover:bg-slate-400/40'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <X className="h-5 w-5" />
            </button>
            </div>
          </div>

          {/* Drawer Body: Grid Area + Inner Sub Rail + Outer Main Rail */}
          <div className="flex min-h-0 flex-1">
            {/* Main Grid Column */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {/* OUTFITS | LOOKS Toggle Strip */}
              {mainCat === 'outfits' && (
                <div className="grid shrink-0 grid-cols-2 border-b border-slate-400/40 text-[11px] font-extrabold uppercase tracking-wider">
                  {(['outfits', 'looks'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setLooksMode(tab)}
                      className={`py-2 uppercase transition ${
                        looksMode === tab
                          ? 'border-b-2 border-blue-600 bg-slate-700/90 text-white'
                          : 'bg-slate-300/75 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              )}

              {/* Search / Sort / Owned Filter Row */}
              {!(mainCat === 'outfits' && looksMode === 'looks') && mainCat !== 'pets' && (
                <div
                  className={`flex shrink-0 items-center gap-1 border-b px-1.5 py-1.5 ${
                    isLightDrawer ? 'border-slate-400/35' : 'border-white/10'
                  }`}
                >
                  <div
                    className={`flex min-w-0 flex-1 items-center gap-1 rounded-[2px] border px-1.5 py-1 text-[10px] ${
                      isLightDrawer
                        ? 'border-slate-500/50 bg-white/55 text-slate-800'
                        : 'border-white/15 bg-slate-900/80 text-slate-100'
                    }`}
                  >
                    <Search className="h-3 w-3 shrink-0 opacity-65" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search"
                      className="min-w-0 flex-1 bg-transparent text-[10px] font-semibold outline-none placeholder:text-current placeholder:opacity-55"
                    />
                  </div>
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className={`rounded-[2px] border px-1 py-1 text-[9.5px] font-bold outline-none ${
                      isLightDrawer
                        ? 'border-slate-500/50 bg-white/55 text-slate-800'
                        : 'border-white/15 bg-slate-900/90 text-slate-100'
                    }`}
                  >
                    <option value="quality">By Quality</option>
                    <option value="owned">Owned First</option>
                    <option value="name">A - Z</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setOwnedOnly((v) => !v)}
                    title="Toggle Owned Only"
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border ${
                      ownedOnly
                        ? 'border-amber-500 bg-amber-400 text-slate-950'
                        : isLightDrawer
                        ? 'border-slate-500/50 bg-white/55 text-slate-700'
                        : 'border-white/15 bg-slate-900/80 text-slate-300'
                    }`}
                  >
                    <Filter className="h-3 w-3" />
                  </button>
                </div>
              )}

              {/* Scrollable Grid / LOOKS Panel */}
              <div className="hr-scroll-thin min-h-0 flex-1 overflow-y-auto p-1.5">
                {/* LOOKS PANEL (Callsign, Face Photo, Custom .GLB, Saved Looks) */}
                {mainCat === 'outfits' && looksMode === 'looks' && (
                  <div className="space-y-2.5 text-slate-900">
                    <div className="rounded border border-slate-400/50 bg-white/65 p-2">
                      <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-slate-700">
                        Callsign
                      </div>
                      <div className="flex gap-1">
                        <input
                          type="text"
                          maxLength={18}
                          value={callsignDraft}
                          onChange={(e) => setCallsignDraft(e.target.value)}
                          className="min-w-0 flex-1 rounded border border-slate-400 bg-white px-2 py-1 text-xs font-bold text-slate-900 outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const trimmed = callsignDraft.trim();
                            if (!trimmed || !onRenamePlayer) return;
                            await onRenamePlayer(trimmed);
                            setRenameStatus('Saved!');
                            setTimeout(() => setRenameStatus(null), 1800);
                          }}
                          className="rounded bg-amber-500 px-2.5 py-1 text-[10px] font-black uppercase text-slate-950 hover:bg-amber-400"
                        >
                          Save
                        </button>
                      </div>
                      {renameStatus && (
                        <div className="mt-1 text-[9.5px] font-bold text-emerald-700">{renameStatus}</div>
                      )}
                    </div>

                    <div className="rounded border border-slate-400/50 bg-white/65 p-2">
                      <div className="mb-1.5 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-700">
                        <span>Face Portrait</span>
                        {faceDataUrl && (
                          <button
                            type="button"
                            onClick={() => onUpdateFace(undefined)}
                            className="flex items-center gap-0.5 text-[9px] text-rose-600 hover:underline"
                          >
                            <Trash2 className="h-3 w-3" /> Reset
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <CreaturePortraitIcon
                          creatureId={selectedCreature}
                          faceDataUrl={faceDataUrl}
                          className="h-12 w-12 shrink-0"
                        />
                        <div className="flex flex-1 flex-col gap-1">
                          <input
                            ref={faceInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleFaceFile(f);
                              e.currentTarget.value = '';
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => faceInputRef.current?.click()}
                            className="flex items-center justify-center gap-1 rounded bg-slate-800 px-2 py-1.5 text-[10px] font-extrabold uppercase text-amber-300 hover:bg-slate-700"
                          >
                            <Camera className="h-3 w-3" /> Upload Face Photo
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="rounded border border-slate-400/50 bg-white/65 p-2">
                      <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-slate-700">
                        3D Avatar Rig (.GLB)
                      </div>
                      <div className="mb-1.5 text-[10px] text-slate-600">
                        Active: <span className="font-extrabold text-slate-900">{glbAvatarState?.sourceLabel ?? 'Sculpted Operator'}</span>
                      </div>
                      <input
                        ref={glbInputRef}
                        type="file"
                        accept=".glb,.gltf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) onUploadGlbFile?.(f);
                          e.currentTarget.value = '';
                        }}
                      />
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => glbInputRef.current?.click()}
                          className="flex items-center justify-center gap-1 rounded bg-amber-500 px-2 py-1 text-[9.5px] font-black uppercase text-slate-950"
                        >
                          <Upload className="h-3 w-3" /> Upload .GLB
                        </button>
                        <button
                          type="button"
                          onClick={() => onUseBuiltinHero?.()}
                          className="rounded bg-slate-800 px-2 py-1 text-[9.5px] font-extrabold uppercase text-white"
                        >
                          Sculpted 3D
                        </button>
                        <button
                          type="button"
                          onClick={() => onUseSampleSoldierGlb?.()}
                          className="rounded border border-slate-400 bg-white px-2 py-1 text-[9.5px] font-bold uppercase text-slate-800"
                        >
                          Preset .GLB
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleGlbFlip?.()}
                          className="rounded border border-slate-400 bg-white px-2 py-1 text-[9.5px] font-bold uppercase text-slate-800"
                        >
                          Flip 180°
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* OUTFITS / SKINS 3-COLUMN GRID */}
                {mainCat === 'outfits' && looksMode === 'outfits' && outfitSub !== 'hero' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {outfitItems.map((item) => {
                      const isX = item.category === 'xsuit';
                      const lv = isX ? xSuitLevels[item.id] ?? 1 : 1;
                      const owned = unlockedSet.has(item.id);
                      const isEq =
                        !(item.category === 'outfit' && hasActiveXSuit) &&
                        equippedSkins[item.category] === item.id;
                      const isSel = previewSkin?.id === item.id || (!previewSkin && isEq);
                      const tile = getBgmiTileClasses(item.rarity, isX, lv >= 5, lv);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            gameAudio.playUiClick();
                            setPreviewSkin(item);
                            if (isX) {
                              setPreviewXSuitLevel(lv);
                              onTriggerXSuitBurst?.('pose');
                            }
                            if (owned && !isEq) {
                              onEquipSlotSkin(item.category, item.id);
                            }
                          }}
                          className={`group relative aspect-[3/4] overflow-hidden rounded-[2px] border transition ${tile.bgClass} ${
                            isSel ? tile.selectedBorderClass : tile.borderClass
                          }`}
                          title={item.name}
                        >
                          <RewardThumb
                            kind="skin"
                            skinId={item.id}
                            rarity={item.rarity}
                            xSuitLevel={lv}
                            className="h-full w-full p-0.5"
                          />
                          {isEq && (
                            <span className="absolute left-0 top-0 flex h-4 w-4 items-center justify-center bg-amber-400 text-slate-950">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                          {isX && (
                            <span className="absolute right-0.5 top-0.5 rounded-[1px] bg-black/80 px-1 py-[1px] text-[7px] font-black uppercase tracking-wider text-amber-300">
                              X-SUIT
                            </span>
                          )}
                          {!owned && (
                            <span className="absolute right-0.5 bottom-4 flex h-4 w-4 items-center justify-center rounded-full bg-black/75 text-slate-200">
                              <Lock className="h-2.5 w-2.5" />
                            </span>
                          )}
                          {isX && owned && (
                            <span className="absolute bottom-1 left-1 rounded-[1px] bg-black/70 px-1 text-[7.5px] font-black text-amber-300">
                              {toRomanNumeral(lv)}
                            </span>
                          )}
                          <span className="absolute bottom-0.5 right-1 text-[9px] font-black text-white drop-shadow">
                            1
                          </span>
                          <div className={`absolute inset-x-0 bottom-0 h-[2px] ${tile.accentBarClass}`} />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* HEROES 3-COLUMN GRID */}
                {mainCat === 'outfits' && looksMode === 'outfits' && outfitSub === 'hero' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {CREATURE_CATALOG.map((cr) => {
                      const isEq = selectedCreature === cr.id;
                      const isSel = (previewCreature ?? selectedCreature) === cr.id;
                      const tile = getBgmiTileClasses('Legendary');
                      return (
                        <button
                          key={cr.id}
                          type="button"
                          onClick={() => {
                            gameAudio.playUiClick();
                            setPreviewCreature(cr.id);
                            onSelectCreature(cr.id);
                          }}
                          className={`relative aspect-[3/4] overflow-hidden rounded-[2px] border p-1 ${tile.bgClass} ${
                            isSel ? tile.selectedBorderClass : tile.borderClass
                          }`}
                        >
                          <CreaturePortraitIcon creature={cr} className="h-full w-full" />
                          {isEq && (
                            <span className="absolute left-0 top-0 flex h-4 w-4 items-center justify-center bg-amber-400 text-slate-950">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                          <div className="absolute inset-x-0 bottom-0 bg-black/70 px-1 py-0.5 text-center text-[8px] font-extrabold text-white truncate">
                            {cr.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* GUNS 3-COLUMN GRID + BASE WEAPON STRIP */}
                {mainCat === 'guns' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      {gunItems.map((item, idx) => {
                        const owned = unlockedSet.has(item.id);
                        const isEq = equippedSkins.gun === item.id;
                        const isSel = previewSkin?.id === item.id || (!previewSkin && isEq);
                        const tile = getBgmiTileClasses(item.rarity);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              gameAudio.playUiClick();
                              setPreviewSkin(item);
                              if (owned) {
                                onEquipSlotSkin('gun', item.id);
                                if (item.previewWeaponId) onSelectWeapon(item.previewWeaponId);
                              }
                            }}
                            className={`relative aspect-[4/3] overflow-hidden rounded-[2px] border transition ${tile.bgClass} ${
                              isSel ? tile.selectedBorderClass : tile.borderClass
                            }`}
                          >
                            <RewardThumb
                              kind="skin"
                              skinId={item.id}
                              rarity={item.rarity}
                              eager={idx < 15}
                              className="h-full w-full p-1"
                            />
                            {isEq && (
                              <span className="absolute left-0 top-0 flex h-3.5 w-3.5 items-center justify-center bg-amber-400 text-slate-950">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            )}
                            {item.upgradable && (
                              <span className="absolute right-0.5 top-0.5 rounded-[1px] bg-amber-400 px-1 text-[6.5px] font-black uppercase text-slate-950">
                                LAB
                              </span>
                            )}
                            {!owned && <Lock className="absolute bottom-3.5 right-0.5 h-2.5 w-2.5 text-slate-200" />}
                            <div className="absolute inset-x-0 bottom-[2px] truncate bg-[#0b1019]/78 px-1 py-[1px] text-[7.5px] font-bold text-slate-100">
                              {item.name}
                            </div>
                            <div className={`absolute inset-x-0 bottom-0 h-[2px] ${tile.accentBarClass}`} />
                          </button>
                        );
                      })}
                    </div>
                    <div className="border-t border-white/10 pt-1.5">
                      <div className="mb-1 text-[9px] font-black uppercase tracking-wider text-slate-400">
                        Lobby Rifle
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {ALL_WEAPON_IDS.slice(0, 10).map((wid) => (
                          <button
                            key={wid}
                            type="button"
                            onClick={() => onSelectWeapon(wid)}
                            className={`rounded-[2px] border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              selectedWeapon === wid
                                ? 'border-amber-400 bg-amber-400 text-slate-950'
                                : 'border-white/15 bg-slate-900 text-slate-300'
                            }`}
                          >
                            {WEAPON_SPECS[wid].name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* VEHICLES 2-COLUMN / 3-COLUMN GRID (matches Image 5 Vehicle Skins Garage) */}
                {mainCat === 'vehicles' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {vehicleSkinItems.map((vs, idx) => {
                      const owned = unlockedSet.has(vs.id);
                      const isEq = (equippedVehicleSkins[activeVehicleKind] ?? DEFAULT_VEHICLE_SKIN) === vs.id;
                      const isSel = previewVehicleSkinId === vs.id;
                      const tile = getBgmiTileClasses(vs.rarity);
                      return (
                        <button
                          key={vs.id}
                          type="button"
                          onClick={() => {
                            gameAudio.playUiClick();
                            setPreviewVehicleSkinId(vs.id);
                            if (owned) {
                              onEquipVehicleSkin?.(activeVehicleKind, vs.id);
                            }
                          }}
                          className={`relative aspect-[16/10] overflow-hidden rounded-[2px] border transition ${tile.bgClass} ${
                            isSel ? tile.selectedBorderClass : tile.borderClass
                          }`}
                        >
                          <RewardThumb
                            kind="vehicle_skin"
                            vehicleSkinId={vs.id}
                            vehicleKind={activeVehicleKind}
                            rarity={vs.rarity}
                            eager={idx < 12}
                            className="h-full w-full p-1"
                          />
                          {isEq && (
                            <span className="absolute left-0 top-0 flex h-4 w-4 items-center justify-center bg-amber-400 text-slate-950">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                          {!owned && <Lock className="absolute right-1 top-1 h-3 w-3 text-white/90" />}
                          <div className="absolute inset-x-0 bottom-[2px] truncate bg-[#0b1019]/78 px-1.5 py-0.5 text-[8.5px] font-extrabold text-slate-100">
                            {vs.name}
                          </div>
                          <div className={`absolute inset-x-0 bottom-0 h-[2px] ${tile.accentBarClass}`} />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* GEAR (Throwables / Emotes / Parachutes / Planes) */}
                {mainCat === 'gear' && gearSub !== 'emote' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {gearItems.map((item) => {
                      const owned = unlockedSet.has(item.id);
                      const isEq = equippedSkins[item.category] === item.id;
                      const isSel = previewSkin?.id === item.id || (!previewSkin && isEq);
                      const tile = getBgmiTileClasses(item.rarity);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            gameAudio.playUiClick();
                            setPreviewSkin(item);
                            if (owned) onEquipSlotSkin(item.category, item.id);
                          }}
                          className={`relative aspect-square overflow-hidden rounded-[2px] border ${tile.bgClass} ${
                            isSel ? tile.selectedBorderClass : tile.borderClass
                          }`}
                        >
                          <RewardThumb kind="skin" skinId={item.id} rarity={item.rarity} className="h-full w-full p-1" />
                          {isEq && (
                            <span className="absolute left-0 top-0 flex h-3.5 w-3.5 items-center justify-center bg-amber-400 text-slate-950">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                          {!owned && <Lock className="absolute right-1 top-1 h-2.5 w-2.5 text-white" />}
                          <div className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-1 py-[1px] text-[7.5px] font-bold text-white">
                            {item.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {mainCat === 'gear' && gearSub === 'emote' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {EMOTE_CATALOG.map((em) => {
                      const isSel = previewEmoteId === em.id;
                      const tile = getBgmiTileClasses(em.isNew41 ? 'Mythic' : 'Epic');
                      return (
                        <button
                          key={em.id}
                          type="button"
                          onClick={() => {
                            gameAudio.playUiClick();
                            setPreviewEmoteId(em.id);
                            onPlayEmote?.(em.id);
                          }}
                          className={`relative aspect-square overflow-hidden rounded-[2px] border ${tile.bgClass} ${
                            isSel ? tile.selectedBorderClass : tile.borderClass
                          }`}
                        >
                          <RewardThumb kind="emote" emoteId={em.id} className="h-full w-full p-1" />
                          <div className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-1 py-[1px] text-[7.5px] font-bold text-white">
                            {em.shortLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* SUPPLIES 3-COLUMN GRID */}
                {mainCat === 'supplies' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {filteredSupplies.map((sup) => {
                      const isSel = activeSupply?.id === sup.id;
                      const tile = getBgmiTileClasses(sup.rarity);
                      return (
                        <button
                          key={sup.id}
                          type="button"
                          onClick={() => {
                            gameAudio.playUiClick();
                            setSelectedSupplyId(sup.id);
                          }}
                          className={`relative aspect-square overflow-hidden rounded-[2px] border ${tile.bgClass} ${
                            isSel ? tile.selectedBorderClass : tile.borderClass
                          }`}
                        >
                          <RewardThumb
                            kind={sup.thumbKind}
                            crateType={sup.crateType}
                            supplyType={sup.supplyType}
                            rarity={sup.rarity}
                            className="h-full w-full p-1.5"
                          />
                          <span className="absolute bottom-0.5 right-1 rounded bg-black/70 px-1 text-[9px] font-black text-white tabular-nums">
                            {sup.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* PETS 3-COLUMN GRID + VARIANT SWATCHES */}
                {mainCat === 'pets' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {PET_CATALOG.map((pet, idx) => {
                        const isEq = selectedPet === pet.id;
                        const isSel = previewPetId === pet.id;
                        const tile = getBgmiTileClasses(idx < 4 ? 'Mythic' : 'Epic');
                        return (
                          <button
                            key={pet.id}
                            type="button"
                            onClick={() => {
                              gameAudio.playUiClick();
                              setPreviewPetId(pet.id);
                              setPreviewPetVar(pet.variants[0]?.id ?? 'default');
                              onSelectPet(pet.id, pet.variants[0]?.id ?? 'default');
                              onSetPetAction?.('jump');
                            }}
                            className={`relative aspect-square overflow-hidden rounded-[2px] border ${tile.bgClass} ${
                              isSel ? tile.selectedBorderClass : tile.borderClass
                            }`}
                          >
                            <RewardThumb
                              kind="pet"
                              petId={pet.id}
                              petVariant={pet.variants[0]?.id}
                              className="h-full w-full p-1"
                            />
                            {isEq && (
                              <span className="absolute left-0 top-0 flex h-3.5 w-3.5 items-center justify-center bg-amber-400 text-slate-950">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            )}
                            <div className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-1 py-[1px] text-[7.5px] font-bold text-white">
                              {pet.name}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Variant Swatches + Emotes */}
                    {(() => {
                      const activePetSpec = PET_CATALOG.find((p) => p.id === previewPetId) ?? PET_CATALOG[0];
                      return (
                        <div className="rounded border border-white/10 bg-slate-900/75 p-2">
                          <div className="mb-1.5 text-[9.5px] font-black uppercase tracking-wider text-amber-300">
                            Coat Variant · {activePetSpec.name}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activePetSpec.variants.map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => {
                                  setPreviewPetVar(v.id);
                                  onSelectPet(previewPetId, v.id);
                                }}
                                className={`flex items-center gap-1 rounded border px-2 py-1 text-[9.5px] font-bold ${
                                  previewPetVar === v.id
                                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                    : 'border-white/15 bg-slate-950 text-slate-300'
                                }`}
                              >
                                <span
                                  className="h-2.5 w-2.5 rounded-full border border-white/40"
                                  style={{ backgroundColor: v.cssColor }}
                                />
                                {v.label}
                              </button>
                            ))}
                          </div>
                          <div className="mt-2 flex gap-1">
                            {(['jump', 'dance', 'love'] as const).map((act) => (
                              <button
                                key={act}
                                type="button"
                                onClick={() => onSetPetAction?.(act)}
                                className="flex-1 rounded border border-white/15 bg-slate-950 py-1 text-[9px] font-extrabold uppercase text-sky-300 hover:border-amber-400"
                              >
                                {act}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* INNER SLIM SUB-CATEGORY ICON RAIL */}
            <div
              className={`hr-no-scrollbar flex w-9 shrink-0 flex-col items-center gap-1 overflow-y-auto border-l py-1.5 ${
                isLightDrawer
                  ? 'border-slate-400/40 bg-[rgba(205,212,222,0.85)]'
                  : 'border-white/10 bg-[#0c111e]/92'
              }`}
            >
              {mainCat === 'outfits' &&
                (
                  [
                    { id: 'xsuit', icon: Sparkles, label: 'All & X-Suits' },
                    { id: 'outfit', icon: Shirt, label: 'Outfits' },
                    { id: 'helmet', icon: HardHat, label: 'Helmets' },
                    { id: 'cap', icon: Crown, label: 'Headgear & Caps' },
                    { id: 'bag', icon: Backpack, label: 'Backpacks' },
                    { id: 'pants', icon: Shield, label: 'Bottoms' },
                    { id: 'hero', icon: Users, label: 'Heroes' },
                  ] as Array<{ id: OutfitSub; icon: React.ComponentType<{ className?: string }>; label: string }>
                ).map((sub) => {
                  const Icon = sub.icon;
                  const active = outfitSub === sub.id && looksMode === 'outfits';
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      title={sub.label}
                      onClick={() => {
                        setLooksMode('outfits');
                        setOutfitSub(sub.id);
                        setPreviewSkin(null);
                      }}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm transition ${
                        active
                          ? 'bg-slate-800 text-amber-300 shadow'
                          : 'text-slate-700 hover:bg-slate-400/40'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}

              {mainCat === 'guns' &&
                (
                  [
                    { id: 'all', icon: Crosshair, label: 'All Guns' },
                    { id: 'upgradable', icon: Star, label: 'Upgradable' },
                    { id: 'ar', icon: Flame, label: 'AR' },
                    { id: 'sniper', icon: Search, label: 'Sniper / DMR' },
                    { id: 'smg', icon: Wind, label: 'SMG' },
                    { id: 'lmg', icon: Shield, label: 'LMG' },
                  ] as Array<{ id: GunSub; icon: React.ComponentType<{ className?: string }>; label: string }>
                ).map((sub) => {
                  const Icon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      title={sub.label}
                      onClick={() => setGunSub(sub.id)}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${
                        gunSub === sub.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}

              {mainCat === 'vehicles' &&
                GARAGE_VEHICLE_ORDER.filter((k) => VEHICLE_CATALOG.some((v) => v.id === k)).map((kind) => {
                  const vSpec = VEHICLE_CATALOG.find((v) => v.id === kind)!;
                  const Icon =
                    kind === 'motorcycle' || kind === 'moto_sidecar'
                      ? Bike
                      : kind === 'monster_truck' || kind === 'uaz_closed'
                      ? Truck
                      : kind === 'coupe_rb' || kind === 'mirado_open'
                      ? CarFront
                      : Car;
                  return (
                    <button
                      key={kind}
                      type="button"
                      title={vSpec.name}
                      onClick={() => {
                        setActiveVehicleKind(kind);
                        const matchingStarter = VEHICLE_SKIN_CATALOG.find(
                          (vs) => vs.preferredVehicleKind === kind && vs.unlockSource === 'starter'
                        );
                        setPreviewVehicleSkinId(
                          equippedVehicleSkins[kind] ?? matchingStarter?.id ?? DEFAULT_VEHICLE_SKIN
                        );
                      }}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${
                        activeVehicleKind === kind
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}

              {mainCat === 'gear' &&
                (
                  [
                    { id: 'throwable', icon: Bomb, label: 'Throwables' },
                    { id: 'emote', icon: Smile, label: 'Emotes' },
                    { id: 'parachute', icon: Wind, label: 'Parachutes' },
                    { id: 'plane', icon: Plane, label: 'Planes' },
                  ] as Array<{ id: GearSub; icon: React.ComponentType<{ className?: string }>; label: string }>
                ).map((sub) => {
                  const Icon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      title={sub.label}
                      onClick={() => {
                        setGearSub(sub.id);
                        setPreviewSkin(null);
                      }}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${
                        gearSub === sub.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}

              {mainCat === 'supplies' &&
                (
                  [
                    { id: 'all', icon: Box, label: 'All Supplies' },
                    { id: 'crates', icon: Ticket, label: 'Crates & Coupons' },
                    { id: 'cards', icon: Crown, label: 'RP & XP Cards' },
                    { id: 'forge', icon: Sparkles, label: 'Forge Materials' },
                  ] as Array<{ id: SupplySub; icon: React.ComponentType<{ className?: string }>; label: string }>
                ).map((sub) => {
                  const Icon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      title={sub.label}
                      onClick={() => setSupplySub(sub.id)}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${
                        supplySub === sub.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}

              {mainCat === 'pets' && (
                <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-amber-400 text-slate-950">
                  <Heart className="h-4 w-4" />
                </div>
              )}
            </div>

            {/* OUTER SLIM MAIN CATEGORY ICON RAIL (matches Image 2 far-right rail) */}
            <div
              className={`flex w-10 shrink-0 flex-col items-center gap-1 border-l py-1.5 ${
                isLightDrawer
                  ? 'border-slate-500/35 bg-[rgba(182,190,202,0.88)]'
                  : 'border-white/15 bg-[#080c17]/95'
              }`}
            >
              {(
                [
                  { id: 'outfits', icon: User, label: 'Outfits & Heroes' },
                  { id: 'guns', icon: Crosshair, label: 'Weapons' },
                  { id: 'vehicles', icon: Car, label: 'Vehicles' },
                  { id: 'gear', icon: Smile, label: 'Gear & Emotes' },
                  { id: 'supplies', icon: Box, label: 'Supplies' },
                  { id: 'pets', icon: PawPrint, label: 'Companions' },
                ] as Array<{ id: MainCat; icon: React.ComponentType<{ className?: string }>; label: string }>
              ).map((cat) => {
                const Icon = cat.icon;
                const active = mainCat === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    title={cat.label}
                    onClick={() => {
                      gameAudio.playUiClick();
                      setMainCat(cat.id);
                      setPreviewSkin(null);
                      setSearchQuery('');
                    }}
                    className={`relative flex h-10 w-full items-center justify-center transition ${
                      active
                        ? 'border-l-[3px] border-blue-500 bg-slate-800/90 text-white'
                        : isLightDrawer
                        ? 'text-slate-700 hover:bg-slate-400/40'
                        : 'text-slate-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
