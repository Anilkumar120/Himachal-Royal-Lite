import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Crown,
  LogOut,
  Medal,
  RotateCcw,
  Shield,
  SkipForward,
  Wrench,
} from 'lucide-react';
import { SplashScreen, FullScreenLogin } from './components/EntryScreens.tsx';
import { GameHud } from './components/GameHud.tsx';
import { LobbyHud } from './components/LobbyHud.tsx';
import { ModeSelectModal } from './components/ModeSelectModal.tsx';
import { SquadSearchModal } from './components/SquadSearchModal.tsx';
import { BgmiSettingsModal } from './components/BgmiSettingsModal.tsx';
import { BgmiCustomHudModal } from './components/BgmiCustomHudModal.tsx';
import { CommunityHubModal } from './components/CommunityHubModal.tsx';
import {
  ArmoryModal,
  type ArmoryTabId,
  AuthModal,
  InGame3DMapModal,
  LeaderboardModal,
  TacticalMapModal,
} from './components/HubModals.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAUpdateBanner } from './components/PWAInstallButton.tsx';
import { ShopAndPassModal, type ShopTab } from './components/ShopAndPassModal.tsx';
import { CrewModal, SeasonModal } from './components/CrewAndSeasonModals.tsx';
import { LobbyInvitePopup } from './components/LobbyInvitePopup.tsx';
import { MatchLoadingScreen } from './components/MatchLoadingScreen.tsx';
import { BgmiXSuitShowcaseModal } from './components/BgmiXSuitShowcaseModal.tsx';
import { gameAudio } from './game/audio.ts';
import { GameEngine, type HudSnapshot, type LobbyCameraFocus } from './game/GameEngine.ts';
import type { GlbAvatarState } from './game/glbCharacter.ts';
import { VoiceChatManager, type VoiceMicStatus } from './game/voiceChat.ts';
import {
  auth,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeFirebaseAuth,
  syncPlayerProfileToCloud,
} from './firebase.ts';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import { requestAppFullscreen } from './utils/fullscreen.ts';
import {
  ALL_SKIN_CATALOG,
  DEFAULT_EQUIPPED_ATTACHMENTS,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_VEHICLE_SKIN,
  LOBBY_THEMES,
  VEHICLE_SKIN_CATALOG,
  getCompatibleCreatureForGender,
  getMatchTierForLevel,
  isFemaleCreature,
  normalizeEquippedSkins,
  normalizeGameSettings,
  xpForLevel,
  type CreatureId,
  type DoorSyncState,
  type EmoteId,
  type EquippedSkins,
  type GameModeVariant,
  type GameSettings,
  type HimachalDistrict,
  type KillFeedItem,
  type LeaderboardEntry,
  type LobbyPartyState,
  type LobbyThemeId,
  type LootNodeState,
  type MatchEndResult,
  type MatchModeId,
  type MatchPhase,
  type MissionItem,
  type PetId,
  type PetVariantId,
  type PlayerProfile,
  type PlayerSearchEntry,
  type RoomSnapshot,
  type SkinCategory,
  type SquadInviteItem,
  type VehicleKind,
  type VehicleState,
  type VoiceChatMessage,
  type VoiceSignalMessage,
  type WeaponId,
} from './shared/types.ts';
import {
  buildFallbackWeather,
  refreshWeatherClock,
  type LiveWeatherState,
} from './shared/weather.ts';

const DEFAULT_UNLOCKED_SKINS = [
  ...ALL_SKIN_CATALOG.filter((s) => s.unlockSource === 'starter').map((s) => s.id),
  ...VEHICLE_SKIN_CATALOG.filter((v) => v.unlockSource === 'starter').map((v) => v.id),
];
const LOBBY_THEME_CACHE_KEY = 'himachal_royale_lobby_theme_v1';

const INITIAL_HUD: HudSnapshot = {
  mapName: 'Himachal Pradesh',
  modeVariant: 'classic',
  fps: 60,
  perspective: 'tpp',
  activeScope: 'red_dot',
  cantedActive: false,
  tdmBlueScore: 0,
  tdmRedScore: 0,
  tdmRespawnSec: 0,
  lastTrainingHitDmg: null,
  markers: [],
  sliding: false,
  autoSprinting: false,
  matchPhase: 'warmup',
  phaseCountdownSec: 45,
  planeProgress: 0,
  planeDistanceM: 0,
  planeJumpUnlockSec: 10,
  playersInPlane: 0,
  inPlane: false,
  freefalling: false,
  canOpenParachute: false,
  skydivingSpeedKmh: 0,
  skydivingPitchMode: 'glide',
  canVaultWindow: false,
  canClimbWall: false,
  posture: 'stand',
  planeX: -220,
  planeZ: 220,
  planeYaw: 0,
  planeStartX: -220,
  planeStartZ: 220,
  planeEndX: 220,
  planeEndZ: -220,
  hp: 100,
  armor: 0,
  aliveCount: 100,
  totalCount: 100,
  kills: 0,
  damageDealt: 0,
  weapon: 'm416lite',
  weaponSlots: { slot1: null, slot2: null, slot3: null },
  activeSlot: 0,
  armedWeapon: null,
  ammoInMag: 0,
  reserveAmmo: 0,
  medkits: 0,
  firstAids: 0,
  bandages: 0,
  coolDrinks: 0,
  painkillers: 0,
  boost: 0,
  vestLevel: 0,
  helmetLevel: 0,
  helmetHp: 0,
  bagLevel: 0,
  hasScope4x: false,
  hasComp: false,
  hasExtMag: false,
  fragCount: 0,
  smokeCount: 0,
  molotovCount: 0,
  activeEmote: null,
  reloading: false,
  fireMode: 'auto',
  canSwitchFireMode: true,
  scoped: false,
  peekLean: 0,
  knocked: false,
  bleedHp: 100,
  reviveProgress: 0,
  nearbyKnockedTeammate: null,
  parachuting: false,
  parachuteAltM: 0,
  inVehicle: null,
  nearbyVehicle: null,
  nearbyDoor: null,
  vehicleSpeedKmh: 0,
  vehicleGear: 'N',
  vehicleSeatIndex: 0,
  nearFuelStation: false,
  isSwimming: false,
  jerryCans: 0,
  repairKits: 0,
  attachments: { ...DEFAULT_EQUIPPED_ATTACHMENTS },
  availableAttachments: [],
  district: 'Hamirpur',
  matchMode: 'squad',
  playerLevel: 1,
  matchTierName: getMatchTierForLevel(1).name,
  zoneStage: 1,
  remainingSec: 840,
  outsideZoneWarning: false,
  playerX: 0,
  playerZ: -12,
  playerYaw: 0,
  zoneX: 0,
  zoneZ: 0,
  zoneRadius: 265,
  nextZoneX: 0,
  nextZoneZ: 0,
  nextZoneRadius: 175,
  airdrops: [],
  redZone: { active: false, x: 0, z: 0, radius: 46, countdownSec: 32, timerSec: 0 },
  nearbyAirDrop: null,
  nearbyFootprints: [],
  lastKillEvent: null,
  damageFlashSec: 0,
  damageIndicatorAngleRad: 0,
  hitmarker: 'none',
  nearbyLoot: null,
  pointerLocked: false,
  squadmates: [],
  actorsForMinimap: [],
  weather: buildFallbackWeather('Shimla'),
};

const PROFILE_CACHE_KEY = 'himachal_profile_cache_v2';
const AUTH_TOKEN_CACHE_KEY = 'himachal_auth_token_v1';
const FACE_CACHE_KEY = 'himachal_player_face_v1';
const SETTINGS_CACHE_KEY = 'himachal_game_settings_v2';
const MISSIONS_CACHE_KEY = 'himachal_missions_v1';
const OFFLINE_QUEUE_KEY = 'himachal_offline_queue_v1';
const LEADERBOARD_CACHE_KEY = 'himachal_lb_cache_v1';
const VEHICLE_SKINS_CACHE_KEY = 'himachal_vehicle_skins_v1';

const DEFAULT_MISSIONS: MissionItem[] = [
  { id: 'ms_play_1', title: 'Complete 1 Match in Himachal Pradesh', cadence: 'Daily', target: 1, progress: 0, rewardCoins: 120, rewardXp: 260, claimed: false },
  { id: 'ms_kills_5', title: 'Eliminate 5 Enemies (BR or TDM)', cadence: 'Daily', target: 5, progress: 0, rewardCoins: 180, rewardXp: 380, claimed: false },
  { id: 'ms_win_1', title: 'Achieve 1 Victory (Classic or TDM)', cadence: 'Weekly', target: 1, progress: 0, rewardCoins: 400, rewardXp: 850, claimed: false },
];

interface QueuedMatchResult {
  playerId: string;
  name: string;
  district: HimachalDistrict;
  kills: number;
  won: boolean;
  placement: number;
  isRanked?: boolean;
  earlyExit?: boolean;
  inPlaneOrLater?: boolean;
  eliminated?: boolean;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const lobbyWsRef = useRef<WebSocket | null>(null);
  const matchLoadTimerRef = useRef<number | null>(null);
  const matchingIntervalRef = useRef<number | null>(null);
  const wsJoinedActorIdRef = useRef<string>('');
  const oauthPopupPollRef = useRef<number | null>(null);
  const voiceChatRef = useRef<VoiceChatManager | null>(null);
  const [voiceMicStatus, setVoiceMicStatus] = useState<VoiceMicStatus>('idle');
  const [speakingPeerIds, setSpeakingPeerIds] = useState<string[]>([]);

  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(AUTH_TOKEN_CACHE_KEY);
    } catch {
      return null;
    }
  });
  const [sessionCheckDone, setSessionCheckDone] = useState(false);
  const [user, setUser] = useState<PlayerProfile | null>(() => {
    try {
      const raw = localStorage.getItem(PROFILE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PlayerProfile;
      const legacyDistrict = (parsed.district as string) === 'Dharamshala'
        ? 'Kangra'
        : (parsed.district as string) === 'Sujanpur'
        ? 'Hamirpur'
        : parsed.district;
      return {
        ...parsed,
        district: legacyDistrict,
        unlockedSkins: Array.from(
          new Set([...DEFAULT_UNLOCKED_SKINS, ...(parsed.unlockedSkins ?? [])])
        ),
      };
    } catch {
      return null;
    }
  });

  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
      if (!raw) return DEFAULT_GAME_SETTINGS;
      return normalizeGameSettings(JSON.parse(raw) as Partial<GameSettings>);
    } catch {
      return DEFAULT_GAME_SETTINGS;
    }
  });

  const [missions, setMissions] = useState<MissionItem[]>(() => {
    try {
      const raw = localStorage.getItem(MISSIONS_CACHE_KEY);
      return raw ? (JSON.parse(raw) as MissionItem[]) : DEFAULT_MISSIONS;
    } catch {
      return DEFAULT_MISSIONS;
    }
  });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [selectedCreature, setSelectedCreature] = useState<CreatureId>(
    () => user?.creatureId ?? 'commando'
  );
  const [selectedSkin, setSelectedSkin] = useState<string>(
    () => user?.equippedSkin ?? 'default'
  );
  const [equippedSkins, setEquippedSkins] = useState<EquippedSkins>(() =>
    normalizeEquippedSkins(user?.equippedSkins)
  );
  const [equippedVehicleSkins, setEquippedVehicleSkins] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = { coupe_rb: 'veh_silver_spyder' };
    if (user?.equippedVehicleSkins && Object.keys(user.equippedVehicleSkins).length > 0) {
      return { ...base, ...user.equippedVehicleSkins };
    }
    try {
      const raw = localStorage.getItem(VEHICLE_SKINS_CACHE_KEY);
      return raw ? { ...base, ...(JSON.parse(raw) as Record<string, string>) } : base;
    } catch {
      return base;
    }
  });
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(
    () => user?.preferredWeapon ?? 'm416lite'
  );
  const [selectedPet, setSelectedPet] = useState<PetId>(
    () => user?.equippedPet ?? 'bastet_cat'
  );
  const [selectedPetVariant, setSelectedPetVariant] = useState<PetVariantId>(
    () => user?.equippedPetVariant ?? 'default'
  );
  const [lobbyTheme, setLobbyTheme] = useState<LobbyThemeId>(() => {
    try {
      const raw = localStorage.getItem(LOBBY_THEME_CACHE_KEY) as LobbyThemeId | null;
      if (raw && LOBBY_THEMES.some((t) => t.id === raw)) return raw;
    } catch {
      // ignore
    }
    return 'golden_waterfall';
  });
  const [xsuitShowcaseOpen, setXsuitShowcaseOpen] = useState(false);
  const [xsuitShowcaseInitialId, setXsuitShowcaseInitialId] = useState<string | undefined>(undefined);
  const [lobbyCarLightsOn, setLobbyCarLightsOn] = useState(false);
  const [faceDataUrl, setFaceDataUrl] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem(FACE_CACHE_KEY) ?? undefined;
    } catch {
      return undefined;
    }
  });

  const isOnline = useOnlineStatus();
  const [entryStage, setEntryStage] = useState<'splash' | 'login' | 'lobby'>('splash');
  const [screenMode, setScreenMode] = useState<'title' | 'playing' | 'paused' | 'ended'>('title');
  const [lobbyFocus, setLobbyFocus] = useState<LobbyCameraFocus>('hero');
  const [glbAvatarState, setGlbAvatarState] = useState<GlbAvatarState>({
    enabled: false,
    sourceType: 'builtin',
    sourceLabel: 'Sculpted Operator',
    status: 'idle',
    clipNames: [],
    flip180: false,
  });
  const [renderError, setRenderError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [killFeed, setKillFeed] = useState<KillFeedItem[]>([]);
  const [voiceMessages, setVoiceMessages] = useState<VoiceChatMessage[]>([]);
  const [matchResult, setMatchResult] = useState<
    | (MatchEndResult & {
        xpEarned?: number;
        coinsEarned?: number;
        leveledUp?: boolean;
        newLevel?: number;
      })
    | null
  >(null);
  const [endCountdownSec, setEndCountdownSec] = useState(30);

  const [selectedZone, setSelectedZone] = useState<HimachalDistrict>('Shimla');
  const [liveWeather, setLiveWeather] = useState<LiveWeatherState>(() =>
    buildFallbackWeather('Shimla')
  );
  const [mapPreviewUrls, setMapPreviewUrls] = useState<Partial<Record<GameModeVariant, string>>>({});
  const [selectedMode, setSelectedMode] = useState<MatchModeId>('squad');
  const [selectedModeVariant, setSelectedModeVariant] = useState<GameModeVariant>('classic');
  const [isRankedMatch, setIsRankedMatch] = useState(true);
  const [roomCode, setRoomCode] = useState('HIMACHAL-1');
  const [offlineMode, setOfflineMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1280, h: 720 }
  );

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [shopTab, setShopTab] = useState<ShopTab>('level_path');
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [squadSearchOpen, setSquadSearchOpen] = useState(false);
  const [inGameMapOpen, setInGameMapOpen] = useState(false);
  const [lbModalOpen, setLbModalOpen] = useState(false);
  const [seasonModalOpen, setSeasonModalOpen] = useState(false);
  const [crewModalOpen, setCrewModalOpen] = useState(false);
  const [armoryModalOpen, setArmoryModalOpen] = useState(false);
  const [armoryTab, setArmoryTab] = useState<ArmoryTabId>('skins');
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [customHudModalOpen, setCustomHudModalOpen] = useState(false);
  const [communityModalOpen, setCommunityModalOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [rankNotice, setRankNotice] = useState<string | null>(null);
  const [lobbyParty, setLobbyParty] = useState<LobbyPartyState | null>(null);
  const [incomingInvites, setIncomingInvites] = useState<SquadInviteItem[]>([]);
  const [matchLoadingConfig, setMatchLoadingConfig] = useState<{
    mode: MatchModeId;
    modeVariant: GameModeVariant;
    dropZone: HimachalDistrict;
    roomCode: string;
  } | null>(null);
  const [matchingCountdownSec, setMatchingCountdownSec] = useState<number | null>(null);

  const [providers, setProviders] = useState<{
    googleConfigured: boolean;
    firebaseGoogleEnabled?: boolean;
    facebookConfigured: boolean;
    googleCallbackUrl: string;
    googleCallbackUrls?: string[];
    facebookCallbackUrl: string;
  } | null>(null);
  const [firebaseAuthState, setFirebaseAuthState] = useState<{
    ready: boolean;
    uid: string | null;
  }>({ ready: false, uid: null });
  const [authError, setAuthError] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => {
    try {
      const raw = localStorage.getItem(LEADERBOARD_CACHE_KEY);
      return raw ? (JSON.parse(raw) as LeaderboardEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [lbFilter, setLbFilter] = useState('All');
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  useEffect(() => {
    return subscribeFirebaseAuth((next) => setFirebaseAuthState(next));
  }, []);

  useEffect(() => {
    try {
      if (authToken) localStorage.setItem(AUTH_TOKEN_CACHE_KEY, authToken);
      else localStorage.removeItem(AUTH_TOKEN_CACHE_KEY);
    } catch {
      // ignore
    }
  }, [authToken]);

  useEffect(() => {
    const safetyTimer = window.setTimeout(() => {
      setSessionCheckDone(true);
    }, 1800);
    return () => window.clearTimeout(safetyTimer);
  }, []);

  const bootSessionVerifiedRef = useRef(false);
  useEffect(() => {
    if (!firebaseAuthState.ready || bootSessionVerifiedRef.current) return;
    bootSessionVerifiedRef.current = true;
    let cancelled = false;

    const verifyExistingSession = async () => {
      const storedToken = (() => {
        try {
          return localStorage.getItem(AUTH_TOKEN_CACHE_KEY);
        } catch {
          return authToken;
        }
      })();

      if (!navigator.onLine) {
        if (!cancelled) setSessionCheckDone(true);
        return;
      }

      if (storedToken) {
        try {
          const res = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${storedToken}` },
          });
          if (res.ok) {
            const data = (await res.json()) as { user?: PlayerProfile };
            if (!cancelled && data.user) {
              setAuthToken(storedToken);
              setUser(data.user);
              setSelectedZone(data.user.district);
              setSessionCheckDone(true);
              return;
            }
          }
        } catch {
          // try Firebase fallback below
        }
      }

      const fbUser = auth.currentUser;
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const res = await fetch('/api/auth/firebase', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken, district: selectedZone }),
          });
          if (res.ok) {
            const data = (await res.json()) as { token?: string; user?: PlayerProfile };
            if (!cancelled && data.token && data.user) {
              setAuthToken(data.token);
              setUser(data.user);
              setSelectedZone(data.user.district);
              setSessionCheckDone(true);
              return;
            }
          }
        } catch {
          // fall through to login screen
        }
      }

      if (!cancelled) {
        if (storedToken) {
          setAuthToken(null);
          setUser(null);
          try {
            localStorage.removeItem(PROFILE_CACHE_KEY);
          } catch {
            // ignore
          }
        }
        setSessionCheckDone(true);
      }
    };

    void verifyExistingSession();
    return () => {
      cancelled = true;
    };
  }, [authToken, firebaseAuthState.ready, selectedZone]);

  useEffect(() => {
    if (user) {
      setEquippedSkins(normalizeEquippedSkins(user.equippedSkins));
      if (user.equippedVehicleSkins) {
        setEquippedVehicleSkins((prev) => ({ ...prev, ...user.equippedVehicleSkins }));
      }
      if (user.equippedPet) setSelectedPet(user.equippedPet);
      if (user.equippedPetVariant) setSelectedPetVariant(user.equippedPetVariant);
      try {
        localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(user));
      } catch {
        // ignore
      }
    }
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(VEHICLE_SKINS_CACHE_KEY, JSON.stringify(equippedVehicleSkins));
    } catch {
      // ignore
    }
  }, [equippedVehicleSkins]);

  useEffect(() => {
    if (
      !firebaseAuthState.ready ||
      !firebaseAuthState.uid ||
      !user ||
      user.provider !== 'google'
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncPlayerProfileToCloud(user).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    firebaseAuthState.ready,
    firebaseAuthState.uid,
    user?.id,
    user?.name,
    user?.district,
    user?.level,
    user?.xp,
    user?.coins,
    user?.wins,
    user?.kills,
    user?.equippedSkin,
    user?.creatureId,
    user?.preferredWeapon,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    engineRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(MISSIONS_CACHE_KEY, JSON.stringify(missions));
    } catch {
      // ignore
    }
  }, [missions]);

  useEffect(() => {
    engineRef.current?.setLocalAppearance(
      selectedSkin,
      selectedCreature,
      faceDataUrl,
      equippedSkins,
      selectedPet,
      selectedPetVariant,
      selectedWeapon,
      undefined,
      equippedVehicleSkins,
      user?.xSuitLevels
    );
  }, [
    selectedSkin,
    selectedCreature,
    faceDataUrl,
    equippedSkins,
    selectedPet,
    selectedPetVariant,
    selectedWeapon,
    equippedVehicleSkins,
    user?.xSuitLevels,
  ]);

  useEffect(() => {
    engineRef.current?.setPausedForOverlay(shopModalOpen);
    return () => {
      engineRef.current?.setPausedForOverlay(false);
    };
  }, [shopModalOpen]);

  useEffect(() => {
    engineRef.current?.setLobbyTheme(lobbyTheme);
    try {
      localStorage.setItem(LOBBY_THEME_CACHE_KEY, lobbyTheme);
    } catch {
      // ignore
    }
  }, [lobbyTheme]);

  const handleCycleLobbyTheme = useCallback(() => {
    setLobbyTheme((cur) => {
      const idx = LOBBY_THEMES.findIndex((t) => t.id === cur);
      return LOBBY_THEMES[(idx + 1) % LOBBY_THEMES.length].id;
    });
  }, []);

  const handleToggleLobbyCarLights = useCallback(() => {
    setLobbyCarLightsOn((prev) => {
      const next = !prev;
      engineRef.current?.setLobbyCarHeadlights(next);
      return next;
    });
  }, []);

  const handleCycleGraphicsTier = useCallback(() => {
    const order = ['balanced', 'hd', 'hdr', 'uhd'] as const;
    setSettings((prev) => {
      const curTier = prev.graphics?.tier ?? (prev.quality === 'hd' ? 'hd' : 'balanced');
      const idx = order.indexOf(curTier as (typeof order)[number]);
      const nextTier = order[(idx + 1) % order.length];
      const nextQuality = nextTier === 'balanced' ? 'balanced' : 'hd';
      engineRef.current?.setQuality(nextQuality);
      return {
        ...prev,
        quality: nextQuality,
        graphics: {
          ...prev.graphics,
          tier: nextTier,
        },
      };
    });
  }, []);

  const resetLobbyShowcaseView = useCallback(() => {
    engineRef.current?.previewGarageVehicle(null);
    engineRef.current?.setLobbyPreviewOverrides(null);
    engineRef.current?.setLobbyStageMode('lobby');
    engineRef.current?.setLobbyDrawerOffset(0);
    engineRef.current?.setLobbyZoomFactor(1);
    engineRef.current?.setLobbyCameraFocus('hero');
    setLobbyFocus('hero');
  }, []);

  useEffect(() => {
    engineRef.current?.setLobbyStage(screenMode === 'title' ? entryStage : 'lobby');
    if (screenMode === 'title' && entryStage === 'lobby') {
      engineRef.current?.setLobbyTheme(lobbyTheme);
      setLobbyFocus('hero');
    }
  }, [entryStage, screenMode, lobbyTheme]);

  useEffect(() => {
    if (screenMode !== 'title' || entryStage !== 'lobby') return;
    const rafId = window.requestAnimationFrame(() => {
      const engine = engineRef.current;
      if (!engine) return;
      const variantsToCapture = modeModalOpen ? undefined : [selectedModeVariant];
      const urls = engine.getMapPreviewUrls(selectedZone, variantsToCapture);
      if (Object.keys(urls).length > 0) {
        setMapPreviewUrls((prev) => ({ ...prev, ...urls }));
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    screenMode,
    entryStage,
    selectedZone,
    selectedModeVariant,
    liveWeather.isNight,
    liveWeather.condition,
    modeModalOpen,
  ]);

  useEffect(() => {
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(touch);
    let orientTimer: number | null = null;
    const updateViewport = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      setViewportSize((prev) => (prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }));
    };
    const handleOrientation = () => {
      updateViewport();
      window.requestAnimationFrame(updateViewport);
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      orientTimer = window.setTimeout(() => {
        orientTimer = null;
        updateViewport();
      }, 150);
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', handleOrientation);
    window.visualViewport?.addEventListener('resize', updateViewport);
    return () => {
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', handleOrientation);
      window.visualViewport?.removeEventListener('resize', updateViewport);
    };
  }, []);

  const isRotatedPortrait = isTouchDevice && viewportSize.h > viewportSize.w;
  const logicalW = isRotatedPortrait ? viewportSize.h : viewportSize.w;
  const logicalH = isRotatedPortrait ? viewportSize.w : viewportSize.h;
  const isCompactLandscape = logicalH <= 520;
  const isWideLogical = logicalW >= 640;
  const isDesktopLogical = logicalW >= 960;
  const isNarrowLogical = logicalW < 640;

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isRotatedPortrait, viewportSize.w, viewportSize.h]);

  // Real-time WebRTC Voice Chat (works in BOTH Lobby party and In-Match TEAM/ALL including dead spectating)
  const stopMicCapture = useCallback(() => {
    voiceChatRef.current?.setMicEnabled(false);
  }, []);

  useEffect(() => {
    const mgr = new VoiceChatManager({
      sendSignal: (payload) => {
        const ws = payload.scope === 'lobby' ? lobbyWsRef.current : wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
        }
      },
      onStatusChange: (status, message) => {
        setVoiceMicStatus(status);
        if (status === 'denied' || status === 'unavailable') {
          setSettings((prev) => (prev.micEnabled ? { ...prev, micEnabled: false } : prev));
          if (message) {
            setRankNotice(message);
            window.setTimeout(() => setRankNotice(null), 3500);
          }
        }
      },
      onSpeakingChange: (ids) => {
        setSpeakingPeerIds(ids);
      },
    });
    voiceChatRef.current = mgr;

    const unlock = () => mgr.unlockAudio();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      mgr.dispose();
      voiceChatRef.current = null;
    };
  }, []);

  useEffect(() => {
    const mgr = voiceChatRef.current;
    if (!mgr) return;
    const localId = screenMode === 'playing' && wsJoinedActorIdRef.current
      ? wsJoinedActorIdRef.current
      : user?.id ?? '';
    mgr.setLocalId(localId);
    const desiredScope =
      screenMode === 'playing'
        ? 'match'
        : screenMode === 'title' && entryStage === 'lobby' && lobbyParty && lobbyParty.members.length > 1
        ? 'lobby'
        : 'none';
    const desiredChannel = desiredScope === 'lobby' ? 'team' : settings.voiceChannel;
    mgr.setScopeAndChannel(desiredScope, desiredChannel);
    if (desiredScope === 'lobby' && lobbyParty) {
      mgr.syncPeers(lobbyParty.members.map((m) => m.id));
    }
    mgr.setSpeaker(settings.voiceMuted, Math.round((settings.masterVolume ?? 0.85) * 100));
    mgr.setMicEnabled(desiredScope !== 'none' && settings.micEnabled);
  }, [
    screenMode,
    entryStage,
    lobbyParty,
    settings.voiceChannel,
    settings.voiceMuted,
    settings.masterVolume,
    settings.micEnabled,
    user?.id,
  ]);

  const fetchLeaderboard = useCallback(async (district: string) => {
    if (!navigator.onLine) return;
    try {
      const res = await fetch(`/api/leaderboard?district=${encodeURIComponent(district)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { entries: LeaderboardEntry[] };
      setLeaderboard(data.entries);
      if (district === 'All') {
        localStorage.setItem(LEADERBOARD_CACHE_KEY, JSON.stringify(data.entries));
      }
    } catch {
      // keep cached
    }
  }, []);

  const syncOfflineQueue = useCallback(async (token: string | null) => {
    if (!navigator.onLine) return;
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (!raw) return;
      const queue = JSON.parse(raw) as QueuedMatchResult[];
      if (!queue.length) return;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/leaderboard/sync', {
        method: 'POST',
        headers,
        body: JSON.stringify({ results: queue }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          user?: PlayerProfile | null;
          entries?: LeaderboardEntry[];
        };
        localStorage.removeItem(OFFLINE_QUEUE_KEY);
        setPendingSyncCount(queue.length);
        setTimeout(() => setPendingSyncCount(0), 4000);
        if (data.user) setUser(data.user);
        if (data.entries) setLeaderboard(data.entries);
      }
    } catch {
      // retry next time
    }
  }, []);

  useEffect(() => {
    if (isOnline) {
      fetch('/api/auth/providers')
        .then((r) => r.json())
        .then((d) => setProviders(d))
        .catch(() => {});
      fetchLeaderboard(lbFilter);
      syncOfflineQueue(authToken);
    }
  }, [isOnline, authToken, lbFilter, fetchLeaderboard, syncOfflineQueue]);

  useEffect(() => {
    let cancelled = false;
    const syncWeather = async () => {
      const localFallback = buildFallbackWeather(selectedZone);
      if (!navigator.onLine) {
        if (!cancelled) {
          setLiveWeather(localFallback);
          engineRef.current?.setWeather(localFallback);
        }
        return;
      }
      try {
        const res = await fetch(`/api/weather?district=${encodeURIComponent(selectedZone)}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('weather fetch failed');
        const data = (await res.json()) as { weather?: LiveWeatherState };
        if (data?.weather && !cancelled) {
          const next = refreshWeatherClock(data.weather);
          setLiveWeather(next);
          engineRef.current?.setWeather(next);
        }
      } catch {
        if (!cancelled) {
          setLiveWeather((prev) => refreshWeatherClock({ ...prev, district: selectedZone }));
        }
      }
    };
    void syncWeather();
    const fetchTimer = window.setInterval(() => {
      void syncWeather();
    }, 60_000);
    const clockTimer = window.setInterval(() => {
      setLiveWeather((prev) => {
        const refreshed = refreshWeatherClock(prev);
        engineRef.current?.setWeather(refreshed);
        return refreshed;
      });
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(fetchTimer);
      window.clearInterval(clockTimer);
    };
  }, [selectedZone, isOnline]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }
      if (oauthPopupPollRef.current !== null) {
        window.clearInterval(oauthPopupPollRef.current);
        oauthPopupPollRef.current = null;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setAuthToken(event.data.token);
        setUser(event.data.user);
        setAuthError(null);
        setAuthModalOpen(false);
        setEntryStage('lobby');
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setAuthError(String(event.data.error ?? 'OAuth sign-in failed.'));
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (oauthPopupPollRef.current !== null) {
        window.clearInterval(oauthPopupPollRef.current);
        oauthPopupPollRef.current = null;
      }
    };
  }, []);

  const matchEndedSubmittedRef = useRef(false);

  const handleMatchCompleted = useCallback(
    async (res: MatchEndResult) => {
      if (matchEndedSubmittedRef.current) return;
      matchEndedSubmittedRef.current = true;
      setMatchLoadingConfig(null);
      setInGameMapOpen(false);
      setModeModalOpen(false);
      setMapModalOpen(false);
      setMatchResult(res);
      setEndCountdownSec(30);
      setScreenMode('ended');
      setMissions((prev) =>
        prev.map((m) => {
          if (m.id === 'ms_play_1') return { ...m, progress: m.progress + 1 };
          if (m.id === 'ms_kills_5') return { ...m, progress: m.progress + res.kills };
          if (m.id === 'ms_win_1' && res.won) return { ...m, progress: m.progress + 1 };
          return m;
        })
      );

      const activeUser: PlayerProfile = user ?? {
        id: 'guest_offline_local',
        name: 'PahadiScout',
        provider: 'guest',
        registered: false,
        district: selectedZone,
        level: 1,
        xp: 0,
        xpIntoLevel: 0,
        xpForNextLevel: xpForLevel(1),
        coins: 0,
        royalPassUnlocked: false,
        unlockedSkins: DEFAULT_UNLOCKED_SKINS,
        equippedSkins,
        ownedSkins: ['default'],
        equippedSkin: selectedSkin,
        creatureId: selectedCreature,
        preferredWeapon: selectedWeapon,
        equippedPet: selectedPet,
        equippedPetVariant: selectedPetVariant,
        wins: 0,
        kills: 0,
        matches: 0,
      };
      const prevLevel = activeUser.level ?? 1;

      setUser({
        ...activeUser,
        kills: activeUser.kills + res.kills,
        wins: activeUser.wins + (res.won ? 1 : 0),
        matches: activeUser.matches + 1,
      });

      const isClassicRanked = selectedModeVariant === 'classic' && isRankedMatch && !res.isTdm;
      const payload: QueuedMatchResult = {
        playerId: activeUser.id,
        name: activeUser.name,
        district: activeUser.district,
        kills: res.kills,
        won: res.won,
        placement: res.placement,
        isRanked: isClassicRanked,
      };

      if (navigator.onLine) {
        try {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (authToken) headers.Authorization = `Bearer ${authToken}`;
          const resp = await fetch('/api/leaderboard/sync', {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              user?: PlayerProfile | null;
              entries?: LeaderboardEntry[];
              progress?: {
                xpEarned: number;
                coinsEarned: number;
                leveledUp: boolean;
                rankDelta?: number;
                newRankPoints?: number;
              };
            };
            if (data.user) {
              setUser(data.user);
              setMatchResult({
                ...res,
                isRanked: isClassicRanked,
                rankDelta: data.progress?.rankDelta,
                xpEarned: data.progress?.xpEarned,
                coinsEarned: data.progress?.coinsEarned,
                leveledUp: data.progress?.leveledUp ?? data.user.level > prevLevel,
                newLevel: data.user.level,
              });
            }
            if (data.entries) setLeaderboard(data.entries);
            return;
          }
        } catch {
          // fallback queue
        }
      }

      try {
        const existing = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) ?? '[]') as QueuedMatchResult[];
        existing.push(payload);
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existing));
      } catch {
        // ignore
      }
    },
    [
      authToken,
      equippedSkins,
      isRankedMatch,
      selectedCreature,
      selectedModeVariant,
      selectedSkin,
      selectedWeapon,
      selectedZone,
      user,
    ]
  );

  const matchEndRef = useRef(handleMatchCompleted);
  matchEndRef.current = handleMatchCompleted;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, settingsRef.current, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onKillFeed: (item) => setKillFeed((prev) => [item, ...prev].slice(0, 4)),
      onMatchEnd: (res) => matchEndRef.current(res),
      onPauseRequest: () => {
        setInGameMapOpen(false);
        setScreenMode((curr) => {
          if (curr === 'playing') {
            engine.setMode('paused');
            return 'paused';
          }
          if (curr === 'paused') {
            engine.setMode('playing');
            return 'playing';
          }
          return curr;
        });
      },
      onMapToggle: () => {
        setInGameMapOpen((open) => !open);
      },
      onRenderError: (message) => {
        setRenderError(message);
      },
      onGlbAvatarChange: (state) => {
        setGlbAvatarState(state);
      },
      sendWsMessage: (msg) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify(msg));
        }
      },
    });
    engineRef.current = engine;
    engine.setLocalAppearance(
      selectedSkin,
      selectedCreature,
      faceDataUrl,
      equippedSkins,
      selectedPet,
      selectedPetVariant,
      selectedWeapon,
      undefined,
      equippedVehicleSkins,
      user?.xSuitLevels
    );
    engine.setLobbyStage('splash');
    engine.setWeather(refreshWeatherClock(liveWeather));

    return () => {
      wsRef.current?.close();
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ensureGuestSession = async (
    customName?: string,
    customDistrict?: HimachalDistrict
  ): Promise<{ token: string | null; profile: PlayerProfile }> => {
    const fallbackProfile: PlayerProfile = user ?? {
      id: `guest_${Date.now()}`,
      name: customName || 'PahadiScout',
      provider: 'guest',
      registered: false,
      district: customDistrict || selectedZone,
      level: 1,
      xp: 0,
      xpIntoLevel: 0,
      xpForNextLevel: xpForLevel(1),
      coins: 1200,
      royalPassUnlocked: false,
      classicCrateCoupons: 2,
      premiumCrateCoupons: 1,
      rpPointCards: 2,
      xpCards: 1,
      unlockedSkins: DEFAULT_UNLOCKED_SKINS,
      equippedSkins,
      equippedVehicleSkins,
      ownedSkins: ['default', 'kullu_topi', 'snow_leopard', 'shimla_crimson', 'kangra_obsidian'],
      equippedSkin: selectedSkin,
      creatureId: selectedCreature,
      preferredWeapon: selectedWeapon,
      equippedPet: selectedPet,
      equippedPetVariant: selectedPetVariant,
      wins: 0,
      kills: 0,
      matches: 0,
    };

    if (!navigator.onLine) {
      setUser(fallbackProfile);
      return { token: null, profile: fallbackProfile };
    }

    try {
      const res = await fetch('/api/auth/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: customName ?? user?.name ?? 'PahadiScout',
          district: customDistrict ?? user?.district ?? selectedZone,
          existingId: user?.id,
        }),
      });
      if (!res.ok) throw new Error('Guest auth failed');
      const data = (await res.json()) as { token: string; user: PlayerProfile };
      setAuthToken(data.token);
      setUser(data.user);
      return { token: data.token, profile: data.user };
    } catch {
      setUser(fallbackProfile);
      return { token: null, profile: fallbackProfile };
    }
  };

  const handleRegister = async (name: string, password: string, district: HimachalDistrict) => {
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, password, district }),
      });
      const data = (await res.json()) as { token?: string; user?: PlayerProfile; error?: string };
      if (!res.ok || !data.user || !data.token) {
        setAuthError(data.error ?? 'Registration failed.');
        return;
      }
      setAuthToken(data.token);
      setUser(data.user);
      setSelectedZone(data.user.district);
      setAuthPromptReason(null);
      setAuthModalOpen(false);
      setEntryStage('lobby');
    } catch {
      setAuthError('Network error while creating warrior account.');
    }
  };

  const handlePasswordLogin = async (name: string, password: string) => {
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, password }),
      });
      const data = (await res.json()) as { token?: string; user?: PlayerProfile; error?: string };
      if (!res.ok || !data.user || !data.token) {
        setAuthError(data.error ?? 'Invalid warrior name or password.');
        return;
      }
      setAuthToken(data.token);
      setUser(data.user);
      setSelectedZone(data.user.district);
      setAuthPromptReason(null);
      setAuthModalOpen(false);
      setEntryStage('lobby');
    } catch {
      setAuthError('Network error while signing in.');
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setEntryStage('login');
    void signOutFirebase();
    try {
      localStorage.removeItem(PROFILE_CACHE_KEY);
      localStorage.removeItem(AUTH_TOKEN_CACHE_KEY);
    } catch {
      // ignore
    }
  };

  const syncCustomization = async (updates: {
    name?: string;
    skinId?: string;
    equippedSkins?: Partial<EquippedSkins>;
    equippedVehicleSkins?: Record<string, string>;
    equippedEmotes?: EmoteId[];
    creatureId?: CreatureId;
    preferredWeapon?: WeaponId;
    equippedPet?: PetId;
    equippedPetVariant?: PetVariantId;
  }) => {
    if (authToken && navigator.onLine) {
      fetch('/api/profile/customize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(updates),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.user) setUser(d.user);
        })
        .catch(() => {});
    }
  };

  const handleEquipSlotSkin = (category: SkinCategory, skinId: string) => {
    const clearXsuit = category === 'outfit' && Boolean(equippedSkins.xsuit && equippedSkins.xsuit !== 'xsuit_none');
    const skinPatch: Partial<EquippedSkins> = {
      [category]: skinId,
      ...(clearXsuit ? { xsuit: 'xsuit_none' } : {}),
    };
    const next: EquippedSkins = { ...equippedSkins, ...skinPatch };
    setEquippedSkins(next);

    const skinSpec = ALL_SKIN_CATALOG.find((s) => s.id === skinId);
    const shouldSwitchGender =
      (category === 'outfit' || (category === 'xsuit' && Boolean(skinSpec?.linkedCreatureId))) &&
      (skinSpec?.gender === 'female' || skinSpec?.gender === 'male' || Boolean(skinSpec?.linkedCreatureId));
    let nextCreature = selectedCreature;
    let nextLastMale = user?.lastMaleCreatureId;
    let nextLastFemale = user?.lastFemaleCreatureId;

    if (shouldSwitchGender) {
      if (isFemaleCreature(selectedCreature)) nextLastFemale = selectedCreature;
      else nextLastMale = selectedCreature;
      if (category === 'xsuit' && skinSpec?.linkedCreatureId) {
        nextCreature = skinSpec.linkedCreatureId;
      } else {
        nextCreature = getCompatibleCreatureForGender(
          selectedCreature,
          skinSpec?.gender,
          skinSpec?.linkedCreatureId,
          nextLastMale,
          nextLastFemale
        );
      }
      if (nextCreature !== selectedCreature) {
        setSelectedCreature(nextCreature);
      }
    }

    if (user) {
      setUser({
        ...user,
        equippedSkins: next,
        creatureId: nextCreature,
        lastMaleCreatureId: nextLastMale,
        lastFemaleCreatureId: nextLastFemale,
      });
    }
    syncCustomization({
      equippedSkins: skinPatch,
      ...(nextCreature !== selectedCreature ? { creatureId: nextCreature } : {}),
    });
  };

  const handleEquipVehicleSkin = (kind: VehicleKind, skinId: string) => {
    const patch: Record<string, string> = { [kind]: skinId };
    if (kind === 'uaz_closed' || kind === 'uaz') {
      patch.uaz_closed = skinId;
      patch.uaz = skinId;
    }
    const next = { ...equippedVehicleSkins, ...patch };
    setEquippedVehicleSkins(next);
    if (user) {
      setUser({ ...user, equippedVehicleSkins: next });
    }
    engineRef.current?.previewGarageVehicle(kind, skinId);
    syncCustomization({ equippedVehicleSkins: patch });
  };

  const handleEquipEmoteWheel = (emotes: EmoteId[]) => {
    if (user) {
      setUser({ ...user, equippedEmotes: emotes });
    }
    syncCustomization({ equippedEmotes: emotes });
  };

  const handlePreviewGarageVehicle = useCallback((kind: VehicleKind | null, skinId?: string) => {
    engineRef.current?.previewGarageVehicle(kind, skinId);
  }, []);

  const handleRenamePlayer = async (newName: string) => {
    if (!user) return;
    if (authToken && navigator.onLine) {
      try {
        const r = await fetch('/api/profile/customize', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ name: newName }),
        });
        const d = await r.json();
        if (d.user) {
          setUser(d.user);
          return;
        }
      } catch {
        // fallback local
      }
    }
    setUser({ ...user, name: newName });
  };

  const pushVoiceCaption = useCallback((msg: VoiceChatMessage) => {
    setVoiceMessages((prev) => [msg, ...prev].slice(0, 4));
  }, []);

  const executeMatchConnection = useCallback(
    async (opts?: {
      overrideVariant?: GameModeVariant;
      overrideMode?: MatchModeId;
      overrideZone?: HimachalDistrict;
      overrideRoomCode?: string;
      partyId?: string;
      leaderId?: string;
      followingLeader?: boolean;
    }) => {
      const engine = engineRef.current;
      if (!engine || !user) return;

      const activeVariant = opts?.overrideVariant ?? selectedModeVariant;
      const activeMode = opts?.overrideMode ?? selectedMode;
      const activeZone = opts?.overrideZone ?? selectedZone;
      const activeRoom = opts?.overrideRoomCode ?? roomCode;

      let activeToken = authToken;
      let activeUser = user;
      const isTrainingOnly = activeVariant === 'training';
      if (!activeToken && navigator.onLine && !offlineMode && !isTrainingOnly) {
        const session = await ensureGuestSession();
        activeToken = session.token;
        activeUser = session.profile;
      }

      const activeEquipped = normalizeEquippedSkins(activeUser.equippedSkins ?? equippedSkins);
      const activeLevel = activeUser.level ?? 1;
      const activeVehicleSkins = activeUser.equippedVehicleSkins ?? equippedVehicleSkins;
      const useOffline = isTrainingOnly || offlineMode || !navigator.onLine;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      if (useOffline) {
        engine.startMatch({
          offline: true,
          matchMode: activeMode,
          modeVariant: activeVariant,
          playerId: activeUser.id,
          playerName: activeUser.name,
          playerLevel: activeLevel,
          skinId: selectedSkin,
          equippedSkins: activeEquipped,
          creatureId: selectedCreature,
          startingWeapon: selectedWeapon,
          petId: selectedPet,
          petVariant: selectedPetVariant,
          faceDataUrl,
          dropZone: activeZone,
          vehicleSkins: activeVehicleSkins,
          xSuitLevels: activeUser.xSuitLevels,
        });
        engine.resetMovementInputs(true);
        setScreenMode('playing');
        setMatchLoadingConfig(null);
        return;
      }

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProto}//${window.location.host}/ws`);
      wsRef.current = ws;
      let joinedOrFallenBack = false;
      const wsFallbackTimer = window.setTimeout(() => {
        if (joinedOrFallenBack) return;
        joinedOrFallenBack = true;
        try {
          ws.close();
        } catch {
          // ignore
        }
        engine.startMatch({
          offline: true,
          matchMode: activeMode,
          modeVariant: activeVariant,
          playerId: activeUser?.id ?? 'local_player',
          playerName: activeUser?.name ?? 'PahadiScout',
          playerLevel: activeLevel,
          skinId: selectedSkin,
          equippedSkins: activeEquipped,
          creatureId: selectedCreature,
          startingWeapon: selectedWeapon,
          petId: selectedPet,
          petVariant: selectedPetVariant,
          faceDataUrl,
          dropZone: activeZone,
          vehicleSkins: activeVehicleSkins,
          xSuitLevels: activeUser?.xSuitLevels,
        });
        engine.resetMovementInputs(true);
        setScreenMode('playing');
        setMatchLoadingConfig(null);
      }, 2800);

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'join',
            token: activeToken ?? '',
            roomId: activeRoom || 'HIMACHAL-1',
            mode: activeMode,
            modeVariant: activeVariant,
            dropZone: activeZone,
            name: activeUser?.name ?? 'PahadiScout',
            level: activeLevel,
            skinId: selectedSkin,
            equippedSkins: activeEquipped,
            creatureId: selectedCreature,
            equippedPet: selectedPet,
            equippedPetVariant: selectedPetVariant,
            weapon: selectedWeapon,
            partyId: opts?.partyId,
            leaderId: opts?.leaderId,
            followingLeader: opts?.followingLeader,
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
          if (msg.type === 'joined') {
            if (joinedOrFallenBack) return;
            joinedOrFallenBack = true;
            window.clearTimeout(wsFallbackTimer);
            if (typeof msg.actorId === 'string') {
              wsJoinedActorIdRef.current = msg.actorId;
            }
            engine.startMatch({
              offline: false,
              matchMode: (msg.mode as MatchModeId) ?? activeMode,
              modeVariant: (msg.modeVariant as GameModeVariant) ?? activeVariant,
              playerId: String(msg.actorId),
              teamId: String(msg.teamId ?? 'team_player'),
              playerName: activeUser?.name ?? 'PahadiScout',
              playerLevel: Number(msg.targetLevel ?? activeLevel),
              skinId: selectedSkin,
              equippedSkins: activeEquipped,
              creatureId: selectedCreature,
              startingWeapon: selectedWeapon,
              petId: selectedPet,
              petVariant: selectedPetVariant,
              faceDataUrl,
              dropZone: activeZone,
              matchPhase: (msg.matchPhase as MatchPhase) ?? 'warmup',
              phaseCountdownSec: Number(msg.phaseCountdownSec ?? 45),
              planeRoute: msg.planeRoute as {
                startX: number;
                startZ: number;
                endX: number;
                endZ: number;
                yaw: number;
              },
              spawnOverride: msg.spawn as { x: number; y: number; z: number },
              initialLoot: msg.loot as LootNodeState[],
              initialVehicles: msg.vehicles as VehicleState[],
              initialDoors: msg.doors as DoorSyncState[],
              vehicleSkins: activeVehicleSkins,
              xSuitLevels: activeUser.xSuitLevels,
              leaderId:
                typeof msg.jumpLeaderId === 'string'
                  ? msg.jumpLeaderId
                  : opts?.leaderId,
              followingLeader: opts?.followingLeader,
              planeProgress:
                typeof msg.planeProgress === 'number' ? msg.planeProgress : undefined,
            });
            if (voiceChatRef.current && typeof msg.actorId === 'string') {
              voiceChatRef.current.setLocalId(msg.actorId);
              voiceChatRef.current.setScopeAndChannel('match', settingsRef.current.voiceChannel);
              const myTeamId = String(msg.teamId ?? 'team_player');
              const peers = Array.isArray(msg.voicePeers)
                ? (msg.voicePeers as Array<{ id: string; teamId: string }>)
                : [];
              const targetPeerIds = peers
                .filter(
                  (p) => settingsRef.current.voiceChannel === 'all' || p.teamId === myTeamId
                )
                .map((p) => p.id);
              voiceChatRef.current.syncPeers(targetPeerIds);
            }
            engine.resetMovementInputs(true);
            setScreenMode('playing');
            setMatchLoadingConfig(null);
          } else if (msg.type === 'team:leader_jumped') {
            engine.syncLeaderJump(Number(msg.x), Number(msg.y), Number(msg.z));
          } else if (msg.type === 'snapshot') {
            const snap = msg.snapshot as RoomSnapshot;
            engine.applyServerSnapshot(snap);
            if (voiceChatRef.current && wsJoinedActorIdRef.current) {
              const myActor = snap.actors.find((a) => a.id === wsJoinedActorIdRef.current);
              const myTeamId = myActor?.teamId ?? (opts?.partyId ? `team_p_${opts.partyId}` : 'team_player');
              const targetPeers = snap.actors
                .filter(
                  (a) =>
                    !a.isBot &&
                    a.id !== wsJoinedActorIdRef.current &&
                    (settingsRef.current.voiceChannel === 'all' || a.teamId === myTeamId)
                )
                .map((a) => a.id);
              const deadMates = Array.isArray(snap.deadTeammates)
                ? snap.deadTeammates
                    .filter((d) => d.teamId === myTeamId && d.id !== wsJoinedActorIdRef.current)
                    .map((d) => d.id)
                : [];
              voiceChatRef.current.syncPeers([...targetPeers, ...deadMates]);
            }
          } else if (msg.type === 'eliminated') {
            engine.applyServerEliminated({
              canBeRecalled: Boolean(msg.canBeRecalled),
              aliveTeammates: Array.isArray(msg.aliveTeammates)
                ? (msg.aliveTeammates as Array<{ id: string; name: string }>)
                : [],
            });
            setRankNotice(
              msg.canBeRecalled
                ? 'Eliminated! Spectating squad — teammate can Recall you!'
                : 'Eliminated! Spectating squad (Exit anytime · 0 RP Penalty).'
            );
            window.setTimeout(() => setRankNotice(null), 4500);
          } else if (msg.type === 'recalled') {
            engine.applyServerRecalled(
              Number(msg.x ?? 0),
              Number(msg.y ?? 70),
              Number(msg.z ?? 0),
              String(msg.byName ?? 'Squadmate'),
              typeof msg.towerName === 'string' ? msg.towerName : undefined
            );
            setRankNotice(`Recalled by ${String(msg.byName ?? 'Squadmate')}! Parachuting in!`);
            window.setTimeout(() => setRankNotice(null), 4000);
          } else if (msg.type === 'recall:completed') {
            setRankNotice(`${String(msg.byName ?? 'Teammate')} recalled squad at ${String(msg.towerName ?? 'Tower')}!`);
            window.setTimeout(() => setRankNotice(null), 3500);
          } else if (msg.type === 'tracer') {
            const ox = Number(msg.ox);
            const oy = Number(msg.oy);
            const oz = Number(msg.oz);
            engine.spawnTracer(
              ox,
              oy,
              oz,
              Number(msg.dx),
              Number(msg.dy),
              Number(msg.dz)
            );
            engine.registerGunfirePing(
              typeof msg.fromId === 'string' ? msg.fromId : `tr_${Date.now()}`,
              ox,
              oz,
              true
            );
          } else if (msg.type === 'damaged') {
            engine.applyServerDamage(
              Number(msg.hp),
              Number(msg.armor),
              Boolean(msg.knocked),
              Number(msg.bleedHp ?? 100),
              typeof msg.fromId === 'string' ? msg.fromId : undefined
            );
          } else if (msg.type === 'artillery') {
            engine.spawnArtilleryVisual(Number(msg.x), Number(msg.y), Number(msg.z));
          } else if (msg.type === 'revived') {
            engine.applyServerRevive(Number(msg.hp ?? 35));
            pushVoiceCaption({
              id: `rev_${Date.now()}`,
              senderId: 'system',
              senderName: String(msg.byName ?? 'Squadmate'),
              teamId: 'team_player',
              channel: 'team',
              text: 'Revived you! Get back in cover!',
              timestamp: Date.now(),
            });
          } else if (msg.type === 'door:updated') {
            engine.syncDoorFromServer(String(msg.doorId), Boolean(msg.open));
          } else if (msg.type === 'loot:claimed') {
            engine.markLootClaimed(String(msg.lootId));
          } else if (msg.type === 'loot:spawned' && msg.node) {
            engine.spawnLootFromServer(msg.node as LootNodeState);
          } else if (msg.type === 'voice:pack') {
            const text = String(msg.text ?? '');
            if (text) {
              pushVoiceCaption({
                id: String(msg.id),
                senderId: String(msg.senderId),
                senderName: String(msg.senderName),
                teamId: String(msg.teamId),
                channel: msg.channel === 'all' ? 'all' : 'team',
                text,
                timestamp: Number(msg.timestamp ?? Date.now()),
              });
              if (!settingsRef.current.voiceMuted) {
                gameAudio.playVoicePack(text);
              }
            }
          } else if (msg.type === 'voice:signal') {
            void voiceChatRef.current?.handleSignal(msg as unknown as VoiceSignalMessage);
          } else if (msg.type === 'voice:audio') {
            if (!settingsRef.current.voiceMuted && typeof msg.audioB64 === 'string') {
              voiceChatRef.current?.playFallbackAudio(
                String(msg.senderId ?? ''),
                typeof msg.mimeType === 'string' ? msg.mimeType : 'audio/webm',
                msg.audioB64
              );
            }
          } else if (msg.type === 'knock') {
            engine.triggerOnlineKnockEffect(
              String(msg.victim ?? 'Enemy'),
              String(msg.weapon ?? ''),
              Boolean(msg.headshot)
            );
          } else if (msg.type === 'kill') {
            const killerName = String(msg.killer);
            const victimName = String(msg.victim);
            const weaponName = String(msg.weapon);
            const isLocalKiller =
              (typeof msg.attackerId === 'string' && msg.attackerId === wsJoinedActorIdRef.current) ||
              killerName === (activeUser?.name ?? 'PahadiScout');
            if (isLocalKiller) {
              engine.triggerOnlineKillEffect(
                victimName,
                weaponName,
                typeof msg.victimId === 'string' ? msg.victimId : undefined,
                Boolean(msg.headshot)
              );
            }
            setKillFeed((prev) => [
              {
                id: String(msg.id),
                killer: killerName,
                victim: victimName,
                weapon: weaponName,
                timestamp: Date.now(),
              },
              ...prev.slice(0, 3),
            ]);
          }
        } catch {
          // ignore
        }
      };

      ws.onerror = () => {
        if (joinedOrFallenBack) return;
        joinedOrFallenBack = true;
        window.clearTimeout(wsFallbackTimer);
        engine.startMatch({
          offline: true,
          matchMode: activeMode,
          modeVariant: activeVariant,
          playerId: activeUser?.id ?? 'local_player',
          playerName: activeUser?.name ?? 'PahadiScout',
          playerLevel: activeLevel,
          skinId: selectedSkin,
          equippedSkins: activeEquipped,
          creatureId: selectedCreature,
          startingWeapon: selectedWeapon,
          petId: selectedPet,
          petVariant: selectedPetVariant,
          faceDataUrl,
          dropZone: activeZone,
          vehicleSkins: activeVehicleSkins,
          xSuitLevels: activeUser?.xSuitLevels,
        });
        engine.resetMovementInputs(true);
        setScreenMode('playing');
        setMatchLoadingConfig(null);
      };
    },
    [
      authToken,
      equippedSkins,
      equippedVehicleSkins,
      faceDataUrl,
      offlineMode,
      pushVoiceCaption,
      roomCode,
      selectedCreature,
      selectedMode,
      selectedModeVariant,
      selectedPet,
      selectedPetVariant,
      selectedSkin,
      selectedWeapon,
      selectedZone,
      user,
    ]
  );

  const beginMatchDeployment = useCallback(
    (opts?: {
      overrideVariant?: GameModeVariant;
      overrideMode?: MatchModeId;
      overrideZone?: HimachalDistrict;
      overrideRoomCode?: string;
      partyId?: string;
      leaderId?: string;
      followingLeader?: boolean;
      startedAtMs?: number;
    }) => {
      if (!engineRef.current) return;

      if (isTouchDevice || settingsRef.current.controlMode === 'mobile') {
        void requestAppFullscreen(isTouchDevice);
      }

      if (!user) {
        setMapModalOpen(false);
        setAuthError(null);
        setAuthPromptReason(
          'Register your warrior name first so your Level (1–100), Coins & Skins save permanently!'
        );
        setAuthModalOpen(true);
        return;
      }

      setMapModalOpen(false);
      setModeModalOpen(false);
      setSquadSearchOpen(false);
      setCrewModalOpen(false);
      setInGameMapOpen(false);
      setKillFeed([]);
      setVoiceMessages([]);
      matchEndedSubmittedRef.current = false;
      setMatchResult(null);

      const loadVariant = opts?.overrideVariant ?? selectedModeVariant;
      const loadMode = opts?.overrideMode ?? selectedMode;
      const loadZone = opts?.overrideZone ?? selectedZone;
      const loadRoom = opts?.overrideRoomCode ?? roomCode;

      if (matchLoadTimerRef.current !== null) {
        window.clearTimeout(matchLoadTimerRef.current);
        matchLoadTimerRef.current = null;
      }

      setMatchLoadingConfig({
        mode: loadMode,
        modeVariant: loadVariant,
        dropZone: loadZone,
        roomCode: loadRoom,
      });

      // Synchronize Duo/Squad loading finish so slower devices join immediately instead of drifting behind
      const syncDelayMs =
        typeof opts?.startedAtMs === 'number'
          ? Math.max(0, Math.min(1200, opts.startedAtMs + 1200 - Date.now()))
          : 1200;
      matchLoadTimerRef.current = window.setTimeout(() => {
        matchLoadTimerRef.current = null;
        void executeMatchConnection(opts);
      }, syncDelayMs);
    },
    [
      executeMatchConnection,
      isTouchDevice,
      roomCode,
      selectedMode,
      selectedModeVariant,
      selectedZone,
      user,
    ]
  );

  const cancelMatchingCountdown = useCallback(() => {
    if (matchingIntervalRef.current !== null) {
      window.clearInterval(matchingIntervalRef.current);
      matchingIntervalRef.current = null;
    }
    setMatchingCountdownSec(null);
  }, []);

  const launchMatchDeploymentNow = useCallback(
    (overrideVariant?: GameModeVariant) => {
      const activeVariant = overrideVariant ?? selectedModeVariant;
      if (
        !overrideVariant &&
        lobbyParty &&
        lobbyParty.members.length > 1 &&
        isOnline &&
        !offlineMode &&
        lobbyWsRef.current?.readyState === WebSocket.OPEN
      ) {
        if (lobbyParty.leaderId !== user?.id) {
          setRankNotice('Only the Squad Leader can start the match.');
          window.setTimeout(() => setRankNotice(null), 2600);
          return;
        }
        lobbyWsRef.current.send(
          JSON.stringify({
            type: 'lobby:start_match',
            mode: selectedMode,
            modeVariant: activeVariant,
            dropZone: selectedZone,
            roomCode,
          })
        );
        return;
      }
      const myMember = lobbyParty?.members.find((m) => m.id === user?.id);
      beginMatchDeployment({
        overrideVariant: activeVariant,
        partyId: lobbyParty && lobbyParty.members.length > 1 ? lobbyParty.partyId : undefined,
        leaderId: lobbyParty?.leaderId,
        followingLeader: myMember?.followingLeader,
      });
    },
    [
      beginMatchDeployment,
      isOnline,
      lobbyParty,
      offlineMode,
      roomCode,
      selectedMode,
      selectedModeVariant,
      selectedZone,
      user?.id,
    ]
  );

  const launchMatchDeploymentNowRef = useRef(launchMatchDeploymentNow);
  launchMatchDeploymentNowRef.current = launchMatchDeploymentNow;

  const deployMatch = useCallback(
    (overrideVariant?: GameModeVariant) => {
      if (!user) {
        setMapModalOpen(false);
        setAuthError(null);
        setAuthPromptReason(
          'Register your warrior name first so your Level (1–100), Coins & Skins save permanently!'
        );
        setAuthModalOpen(true);
        return;
      }
      if (
        !overrideVariant &&
        lobbyParty &&
        lobbyParty.members.length > 1 &&
        lobbyParty.leaderId !== user.id
      ) {
        setRankNotice('Only the Squad Leader can start the match.');
        window.setTimeout(() => setRankNotice(null), 2600);
        return;
      }
      if (matchingIntervalRef.current !== null && !overrideVariant) {
        cancelMatchingCountdown();
        return;
      }
      if (overrideVariant) {
        cancelMatchingCountdown();
        launchMatchDeploymentNowRef.current(overrideVariant);
        return;
      }

      setMatchingCountdownSec(3);
      let rem = 3;
      if (matchingIntervalRef.current !== null) {
        window.clearInterval(matchingIntervalRef.current);
      }
      matchingIntervalRef.current = window.setInterval(() => {
        rem -= 1;
        if (rem <= 0) {
          if (matchingIntervalRef.current !== null) {
            window.clearInterval(matchingIntervalRef.current);
            matchingIntervalRef.current = null;
          }
          setMatchingCountdownSec(null);
          launchMatchDeploymentNowRef.current();
        } else {
          setMatchingCountdownSec(rem);
        }
      }, 1000);
    },
    [cancelMatchingCountdown, lobbyParty, user]
  );

  const beginMatchDeploymentRef = useRef(beginMatchDeployment);
  beginMatchDeploymentRef.current = beginMatchDeployment;

  // Persistent Lobby WebSocket (live 10s invites, 4-player lobby party, leader transfer, follow-leader sync)
  useEffect(() => {
    if (!user || !isOnline || offlineMode) {
      lobbyWsRef.current?.close();
      lobbyWsRef.current = null;
      return;
    }

    let closedByCleanup = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closedByCleanup) return;
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProto}//${window.location.host}/ws`);
      lobbyWsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'lobby:hello',
            token: authToken ?? '',
            userId: user.id,
            name: user.name,
            level: user.level ?? 1,
            district: selectedZone,
            creatureId: selectedCreature,
            skinId: selectedSkin,
            equippedSkins,
            equippedPet: selectedPet,
            equippedPetVariant: selectedPetVariant,
            weaponId: selectedWeapon,
            mode: selectedMode,
            modeVariant: selectedModeVariant,
            roomCode,
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
          if (msg.type === 'lobby:party_state' && msg.party) {
            const nextParty = msg.party as LobbyPartyState;
            setLobbyParty(nextParty);
            engineRef.current?.setLobbySquadMembers(nextParty.members, user.id);
            if (nextParty.roomCode && nextParty.members.length > 1) {
              setRoomCode(nextParty.roomCode);
              if (nextParty.leaderId !== user.id) {
                setSelectedMode(nextParty.mode);
                setSelectedModeVariant(nextParty.modeVariant);
                setSelectedZone(nextParty.dropZone);
              }
            }
          } else if (msg.type === 'lobby:invite_received' && msg.invite) {
            const inv = msg.invite as SquadInviteItem;
            setIncomingInvites((prev) => [
              inv,
              ...prev.filter((i) => i.id !== inv.id),
            ]);
          } else if (msg.type === 'lobby:invite_sent') {
            setRankNotice('Squad invite sent! Waiting for player to accept (10s).');
            window.setTimeout(() => setRankNotice(null), 2600);
          } else if (msg.type === 'lobby:error') {
            setRankNotice(String(msg.message ?? 'Could not complete squad action.'));
            window.setTimeout(() => setRankNotice(null), 3000);
          } else if (msg.type === 'lobby:invite_declined') {
            setRankNotice(`${String(msg.fromName ?? 'Player')} declined your squad invite.`);
            window.setTimeout(() => setRankNotice(null), 3000);
          } else if (msg.type === 'lobby:member_emote') {
            engineRef.current?.triggerLobbyMemberEmote(
              String(msg.userId ?? ''),
              msg.emoteId as EmoteId
            );
          } else if (msg.type === 'lobby:kicked') {
            setRankNotice('You were removed from the squad lobby.');
            window.setTimeout(() => setRankNotice(null), 3200);
          } else if (msg.type === 'voice:signal') {
            void voiceChatRef.current?.handleSignal(msg as unknown as VoiceSignalMessage);
          } else if (msg.type === 'voice:audio') {
            if (!settingsRef.current.voiceMuted && typeof msg.audioB64 === 'string') {
              voiceChatRef.current?.playFallbackAudio(
                String(msg.senderId ?? ''),
                typeof msg.mimeType === 'string' ? msg.mimeType : 'audio/webm',
                msg.audioB64
              );
            }
          } else if (msg.type === 'lobby:match_starting') {
            const nextRoom = typeof msg.roomCode === 'string' ? msg.roomCode : roomCode;
            const nextMode = (msg.mode as MatchModeId) ?? selectedMode;
            const nextVariant = (msg.modeVariant as GameModeVariant) ?? selectedModeVariant;
            const nextZone = (msg.dropZone as HimachalDistrict) ?? selectedZone;
            const nextLeaderId = typeof msg.leaderId === 'string' ? msg.leaderId : undefined;
            const partyObj = msg.party as LobbyPartyState | undefined;
            const myMember = partyObj?.members?.find((m) => m.id === user.id);

            setRoomCode(nextRoom);
            setSelectedMode(nextMode);
            setSelectedModeVariant(nextVariant);
            setSelectedZone(nextZone);
            if (partyObj) {
              setLobbyParty(partyObj);
            }
            beginMatchDeploymentRef.current({
              overrideRoomCode: nextRoom,
              overrideMode: nextMode,
              overrideVariant: nextVariant,
              overrideZone: nextZone,
              partyId: typeof msg.partyId === 'string' ? msg.partyId : partyObj?.partyId,
              leaderId: nextLeaderId,
              followingLeader: myMember?.followingLeader,
              startedAtMs: typeof msg.startedAtMs === 'number' ? msg.startedAtMs : undefined,
            });
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      lobbyWsRef.current?.close();
      lobbyWsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isOnline, offlineMode]);

  // Keep server lobby party synced when local skins/mode/zone/room changes
  useEffect(() => {
    const ws = lobbyWsRef.current;
    if (!user || !ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(
      JSON.stringify({
        type: 'lobby:update_profile',
        name: user.name,
        level: user.level ?? 1,
        district: selectedZone,
        creatureId: selectedCreature,
        skinId: selectedSkin,
        equippedSkins,
        equippedPet: selectedPet,
        equippedPetVariant: selectedPetVariant,
        weaponId: selectedWeapon,
        mode: selectedMode,
        modeVariant: selectedModeVariant,
        roomCode,
      })
    );
  }, [
    user,
    selectedZone,
    selectedCreature,
    selectedSkin,
    equippedSkins,
    selectedPet,
    selectedPetVariant,
    selectedWeapon,
    selectedMode,
    selectedModeVariant,
    roomCode,
  ]);

  // Auto-prune expired 10s lobby invites and poll fallback invites if user is in lobby
  useEffect(() => {
    if (incomingInvites.length === 0) return;
    const t = window.setInterval(() => {
      const now = Date.now();
      setIncomingInvites((prev) =>
        prev.filter((inv) => !inv.expiresAtMs || inv.expiresAtMs > now)
      );
    }, 500);
    return () => window.clearInterval(t);
  }, [incomingInvites.length]);

  useEffect(() => {
    if (screenMode !== 'title' || entryStage !== 'lobby' || !user || !authToken || !isOnline || offlineMode) {
      return;
    }
    let active = true;
    const pollInvites = async () => {
      try {
        const res = await fetch('/api/squad/invites', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { invites?: SquadInviteItem[] };
        if (Array.isArray(data.invites) && data.invites.length > 0) {
          const now = Date.now();
          const fresh = data.invites.filter((i) => !i.expiresAtMs || i.expiresAtMs > now);
          if (fresh.length > 0) {
            setIncomingInvites((prev) => {
              const map = new Map(prev.map((i) => [i.id, i]));
              for (const inv of fresh) map.set(inv.id, inv);
              return Array.from(map.values());
            });
          }
        }
      } catch {
        // ignore network hiccup
      }
    };
    void pollInvites();
    const pollTimer = window.setInterval(() => void pollInvites(), 2500);
    return () => {
      active = false;
      window.clearInterval(pollTimer);
    };
  }, [authToken, entryStage, isOnline, offlineMode, screenMode, user]);

  useEffect(() => {
    return () => {
      if (matchLoadTimerRef.current !== null) {
        window.clearTimeout(matchLoadTimerRef.current);
      }
      if (matchingIntervalRef.current !== null) {
        window.clearInterval(matchingIntervalRef.current);
      }
    };
  }, []);

  const handleSendLiveLobbyInvite = useCallback(
    async (target: PlayerSearchEntry): Promise<boolean> => {
      if (!user) return false;
      const ws = lobbyWsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'lobby:invite',
            toUserId: target.id,
            roomCode: roomCode || 'HIMACHAL-1',
            matchMode: selectedMode,
            modeVariant: selectedModeVariant,
          })
        );
        return true;
      }
      if (!authToken) return false;
      try {
        const res = await fetch('/api/squad/invite', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            toUserId: target.id,
            roomCode: roomCode || 'HIMACHAL-1',
            matchMode: selectedMode,
            modeVariant: selectedModeVariant,
            partyId: lobbyParty?.partyId,
          }),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    [authToken, lobbyParty?.partyId, roomCode, selectedMode, selectedModeVariant, user]
  );

  const handleRespondToLobbyInvite = useCallback(
    (invite: SquadInviteItem, accept: boolean) => {
      setIncomingInvites((prev) => prev.filter((i) => i.id !== invite.id));
      const ws = lobbyWsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'lobby:invite_respond',
            inviteId: invite.id,
            accept,
          })
        );
      } else if (authToken) {
        void fetch('/api/squad/respond', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ inviteId: invite.id, accept }),
        }).catch(() => {});
      }
      if (accept) {
        setRoomCode(invite.roomCode);
        setSelectedMode(invite.matchMode);
        if (invite.modeVariant) setSelectedModeVariant(invite.modeVariant);
        setOfflineMode(false);
        setSquadSearchOpen(false);
        setRankNotice(`Joined ${invite.fromName}'s Squad Lobby!`);
        window.setTimeout(() => setRankNotice(null), 2800);
      }
    },
    [authToken]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        screenMode === 'title' &&
        entryStage === 'lobby' &&
        !authModalOpen &&
        !shopModalOpen &&
        !mapModalOpen &&
        !modeModalOpen &&
        !squadSearchOpen &&
        !lbModalOpen &&
        !seasonModalOpen &&
        !crewModalOpen &&
        !armoryModalOpen &&
        !settingsModalOpen &&
        !customHudModalOpen &&
        !communityModalOpen &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        deployMatch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    screenMode,
    entryStage,
    authModalOpen,
    shopModalOpen,
    mapModalOpen,
    modeModalOpen,
    squadSearchOpen,
    lbModalOpen,
    seasonModalOpen,
    crewModalOpen,
    armoryModalOpen,
    settingsModalOpen,
    customHudModalOpen,
    communityModalOpen,
    deployMatch,
  ]);

  const handleOAuthLogin = async (provider: 'google' | 'facebook', district: HimachalDistrict) => {
    setAuthError(null);
    if (oauthPopupPollRef.current !== null) {
      window.clearInterval(oauthPopupPollRef.current);
      oauthPopupPollRef.current = null;
    }

    if (provider === 'google' && providers?.firebaseGoogleEnabled !== false) {
      try {
        const fbCred = await signInWithGooglePopup();
        const res = await fetch('/api/auth/firebase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: fbCred.idToken, district }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: PlayerProfile;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          setAuthError(data.error ?? 'Could not complete Google Sign-In.');
          return;
        }
        setAuthToken(data.token);
        setUser(data.user);
        setAuthError(null);
        setAuthModalOpen(false);
        setEntryStage('lobby');
        void syncPlayerProfileToCloud(data.user).catch(() => {});
        return;
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          setAuthError('Google Sign-In popup was closed. Please try again.');
          return;
        }
        if (code === 'auth/popup-blocked') {
          setAuthError('Popup blocked. Please allow popups in your browser and try again.');
          return;
        }
        const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
        setAuthError(msg);
        return;
      }
    }

    try {
      const res = await fetch(`/api/auth/${provider}/url?district=${encodeURIComponent(district)}`);
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        redirectUri?: string;
        candidateRedirectUris?: string[];
      };
      if (data.candidateRedirectUris?.length) {
        setProviders((prev) =>
          prev
            ? {
                ...prev,
                googleCallbackUrl: data.redirectUri ?? prev.googleCallbackUrl,
                googleCallbackUrls: data.candidateRedirectUris,
              }
            : prev
        );
      }
      if (!res.ok || !data.url) {
        setAuthError(data.error ?? 'OAuth client keys not configured yet.');
        return;
      }
      const popup = window.open(data.url, `${provider}_oauth`, 'width=560,height=660');
      if (!popup) {
        setAuthError('Popup blocked. Please allow popups to sign in.');
        return;
      }
      oauthPopupPollRef.current = window.setInterval(() => {
        if (popup.closed) {
          if (oauthPopupPollRef.current !== null) {
            window.clearInterval(oauthPopupPollRef.current);
            oauthPopupPollRef.current = null;
          }
        }
      }, 500);
    } catch {
      setAuthError('Network error connecting to authentication service.');
    }
  };

  const handleUpdateFace = (nextUrl?: string) => {
    setFaceDataUrl(nextUrl);
    try {
      if (nextUrl) localStorage.setItem(FACE_CACHE_KEY, nextUrl);
      else localStorage.removeItem(FACE_CACHE_KEY);
    } catch {
      // ignore
    }
  };

  const handleSendVoicePack = (_lineId: string, text: string) => {
    const senderName = user?.name ?? 'You';
    pushVoiceCaption({
      id: `local_vp_${Date.now()}`,
      senderId: 'self',
      senderName,
      teamId: 'team_player',
      channel: settings.voiceChannel,
      text,
      timestamp: Date.now(),
    });
    gameAudio.playVoicePack(text);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'voice:pack',
          channel: settings.voiceChannel,
          text,
        })
      );
    }
  };

  const toggleMute = () => {
    gameAudio.muted = !muted;
    setMuted(!muted);
  };

  const returnToTitle = useCallback(() => {
    stopMicCapture();
    cancelMatchingCountdown();
    if (matchLoadTimerRef.current !== null) {
      window.clearTimeout(matchLoadTimerRef.current);
      matchLoadTimerRef.current = null;
    }
    setMatchLoadingConfig(null);
    wsRef.current?.close();
    wsRef.current = null;
    setInGameMapOpen(false);
    setExitConfirmOpen(false);
    engineRef.current?.setMode('title');
    setScreenMode('title');
  }, [cancelMatchingCountdown, stopMicCapture]);

  const handleConfirmEarlyExit = useCallback(async () => {
    const isClassicRanked =
      selectedModeVariant === 'classic' &&
      isRankedMatch &&
      !hud.modeVariant.startsWith('tdm_') &&
      hud.modeVariant !== 'training';
    const isEliminatedSpectating = Boolean(hud.eliminated || hud.spectating || engineRef.current?.isEliminated());
    const inPlaneOrLater = hud.matchPhase !== 'warmup';
    const expectedPenalty = isClassicRanked && inPlaneOrLater && !isEliminatedSpectating ? -25 : 0;

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'player:leave' }));
      } catch {
        // ignore
      }
    }

    returnToTitle();

    if (!user) {
      setRankNotice(
        expectedPenalty < 0 ? `${expectedPenalty} RP (Ranked Match Left)` : 'Safe Exit · 0 RP Loss'
      );
      window.setTimeout(() => setRankNotice(null), 4000);
      return;
    }

    const payload: QueuedMatchResult = {
      playerId: user.id,
      name: user.name,
      district: user.district,
      kills: hud.kills,
      won: false,
      placement: Math.max(2, hud.aliveCount + (isEliminatedSpectating ? 1 : 0)),
      isRanked: isClassicRanked,
      earlyExit: !isEliminatedSpectating,
      inPlaneOrLater,
      eliminated: isEliminatedSpectating,
    };

    if (expectedPenalty < 0) {
      setUser({
        ...user,
        rankPoints: Math.max(0, (user.rankPoints ?? 1200) + expectedPenalty),
        matches: (user.matches ?? 0) + 1,
      });
    }

    setRankNotice(
      expectedPenalty < 0
        ? `${expectedPenalty} RP (Exited Ranked After Plane)`
        : isEliminatedSpectating
        ? 'Safe Exit · Placement Saved (0 RP Penalty)'
        : 'Safe Exit · 0 RP Minus'
    );
    window.setTimeout(() => setRankNotice(null), 4200);

    if (navigator.onLine) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const resp = await fetch('/api/leaderboard/sync', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            user?: PlayerProfile | null;
            entries?: LeaderboardEntry[];
            progress?: { rankDelta?: number };
          };
          if (data.user) setUser(data.user);
          if (data.entries) setLeaderboard(data.entries);
          return;
        }
      } catch {
        // fallback queue
      }
    }

    try {
      const existing = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) ?? '[]') as QueuedMatchResult[];
      existing.push(payload);
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existing));
    } catch {
      // ignore
    }
  }, [authToken, hud.aliveCount, hud.kills, hud.matchPhase, hud.modeVariant, isRankedMatch, returnToTitle, selectedModeVariant, user]);

  useEffect(() => {
    if (screenMode !== 'ended' || !matchResult) return;
    setEndCountdownSec(30);
    const timer = window.setInterval(() => {
      setEndCountdownSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          returnToTitle();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screenMode, matchResult, returnToTitle]);

  const handleClaimMission = (missionId: string) => {
    const target = missions.find((m) => m.id === missionId);
    if (!target || target.claimed || target.progress < target.target) return;
    setMissions((prev) =>
      prev.map((m) => (m.id === missionId ? { ...m, claimed: true } : m))
    );
    if (user) {
      setUser({
        ...user,
        coins: (user.coins ?? 0) + target.rewardCoins,
        xp: (user.xp ?? 0) + target.rewardXp,
      });
    }
  };

  const gpuPostActive = engineRef.current ? engineRef.current.usesGpuPostProcessing() : false;
  const canvasBrightness = settings.graphics.brightness / 100;
  const styleFilter =
    settings.graphics.style === 'colorful'
      ? 'saturate(1.22) contrast(1.04)'
      : settings.graphics.style === 'movie'
      ? 'contrast(1.12) sepia(0.08)'
      : settings.graphics.style === 'soft'
      ? 'saturate(0.92) contrast(0.95)'
      : settings.graphics.style === 'realistic'
      ? 'contrast(1.06)'
      : '';
  const colorblindFilter =
    settings.graphics.colorblindMode === 'deuteranopia'
      ? 'hue-rotate(-14deg)'
      : settings.graphics.colorblindMode === 'protanopia'
      ? 'hue-rotate(16deg)'
      : settings.graphics.colorblindMode === 'tritanopia'
      ? 'hue-rotate(36deg)'
      : '';
  const fallbackCanvasFilter = gpuPostActive
    ? undefined
    : `brightness(${canvasBrightness}) ${styleFilter} ${colorblindFilter}`.trim();

  return (
    <div
      data-rotated={isRotatedPortrait ? 'true' : undefined}
      data-compact={isCompactLandscape ? 'true' : undefined}
      data-wide={isWideLogical ? 'true' : undefined}
      data-desktop={isDesktopLogical ? 'true' : undefined}
      data-narrow={isNarrowLogical ? 'true' : undefined}
      className={`overflow-hidden bg-[#0f1722] font-sans text-slate-100 ${
        isRotatedPortrait ? 'fixed top-0 left-full' : 'relative h-full w-full'
      }`}
      style={
        isRotatedPortrait
          ? {
              width: '100dvh',
              height: '100dvw',
              transform: 'rotate(90deg)',
              transformOrigin: 'top left',
            }
          : undefined
      }
    >
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        style={fallbackCanvasFilter ? { filter: fallbackCanvasFilter } : undefined}
      />

      <OfflineIndicator pendingSyncCount={pendingSyncCount} />
      <PWAUpdateBanner />

      {rankNotice && (
        <div className="hr-safe-px pointer-events-none fixed inset-x-0 top-[calc(var(--hr-safe-top)+2.75rem)] z-[70] flex justify-center compact:top-[calc(var(--hr-safe-top)+0.5rem)]">
          <div className="pointer-events-auto flex max-w-md items-center justify-center gap-2 rounded-lg border border-amber-400/70 bg-slate-950/95 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-amber-200 shadow-2xl wide:px-4 wide:py-2 wide:text-xs">
            <Shield className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="truncate">{rankNotice}</span>
          </div>
        </div>
      )}

      {renderError && (
        <div className="hr-safe-px hr-safe-top pointer-events-none fixed inset-x-0 z-[75] flex justify-center">
          <div className="pointer-events-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/80 bg-slate-950/95 px-3 py-2 text-[11px] text-rose-200 shadow-2xl wide:px-4 wide:py-3 wide:text-xs">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span className="break-words">3D Graphics Notice: {renderError}</span>
            </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSettings((prev) => ({
                  ...prev,
                  quality: 'lite',
                  shadowsEnabled: false,
                  snowEnabled: false,
                }));
                setRenderError(null);
              }}
              className="rounded bg-amber-500 px-2.5 py-1 font-black uppercase text-slate-950"
            >
              Graphics Lite
            </button>
            <button
              type="button"
              onClick={() => {
                const fn = (window as unknown as { __himachalRepairApp?: () => Promise<void> })
                  .__himachalRepairApp;
                if (fn) fn();
                else window.location.reload();
              }}
              className="flex items-center gap-1 rounded border border-slate-600 bg-slate-800 px-2.5 py-1 font-bold uppercase text-white"
            >
              <Wrench className="h-3 w-3" />
              Repair
            </button>
            </div>
          </div>
        </div>
      )}

      {screenMode === 'title' && entryStage === 'splash' && (
        <SplashScreen
          sessionChecked={sessionCheckDone}
          hasSavedSession={Boolean(authToken && user)}
          onComplete={() => setEntryStage(authToken && user ? 'lobby' : 'login')}
        />
      )}

      {screenMode === 'title' && entryStage === 'login' && (
        <FullScreenLogin
          isOnline={isOnline}
          selectedZone={selectedZone}
          language={settings.language.uiLanguage}
          providers={providers}
          authError={authError}
          onChangeLanguage={(lang) =>
            setSettings((prev) => ({
              ...prev,
              language: { ...prev.language, uiLanguage: lang },
            }))
          }
          onGuestContinue={async () => {
            await ensureGuestSession(user?.name, user?.district ?? selectedZone);
            setEntryStage('lobby');
          }}
          onLogin={handlePasswordLogin}
          onRegister={handleRegister}
          onOAuthLogin={handleOAuthLogin}
          onClearAuthError={() => setAuthError(null)}
          onOpenAuthModal={() => {
            setAuthPromptReason(null);
            setAuthError(null);
            setAuthModalOpen(true);
          }}
        />
      )}

      {screenMode === 'title' && entryStage === 'lobby' && !armoryModalOpen && !xsuitShowcaseOpen && (
        <LobbyHud
          user={user}
          settings={settings}
          selectedModeVariant={selectedModeVariant}
          selectedMode={selectedMode}
          selectedZone={selectedZone}
          isRankedMatch={selectedModeVariant === 'classic' && isRankedMatch}
          mapPreviewUrls={mapPreviewUrls}
          selectedPet={selectedPet}
          liveWeather={liveWeather}
          offlineMode={offlineMode}
          roomCode={roomCode}
          isOnline={isOnline}
          activeLobbyFocus={lobbyFocus}
          activeLobbyTheme={lobbyTheme}
          isRotatedPortrait={isRotatedPortrait}
          onSelectLobbyFocus={(focus) => {
            setLobbyFocus(focus);
            engineRef.current?.setLobbyCameraFocus(focus);
          }}
          onCycleLobbyTheme={handleCycleLobbyTheme}
          onRotateLobby={(dx) => engineRef.current?.rotateLobbyYaw(dx)}
          onLobbyTap={(x, y) => {
            const res = engineRef.current?.handleLobbyTap(x, y);
            if (res && res.focus !== lobbyFocus) {
              setLobbyFocus(res.focus);
            }
          }}
          onLobbyHover={(x, y) =>
            engineRef.current?.handleLobbyPointerMove(x, y) ?? 'none'
          }
          onLobbyParallax={(nx, ny) => engineRef.current?.setLobbyParallax(nx, ny)}
          matchingCountdownSec={matchingCountdownSec}
          onCancelMatching={cancelMatchingCountdown}
          onDeploy={() => deployMatch()}
          onOpenAuth={() => {
            setAuthPromptReason(null);
            setAuthModalOpen(true);
          }}
          onOpenModeSelect={() => setModeModalOpen(true)}
          onOpenSquadSearch={() => setSquadSearchOpen(true)}
          onOpenArmory={() => {
            setLobbyFocus('hero');
            engineRef.current?.setLobbyCameraFocus('hero');
            setArmoryTab('skins');
            setArmoryModalOpen(true);
          }}
          onOpenXSuits={() => {
            setXsuitShowcaseInitialId(undefined);
            setXsuitShowcaseOpen(true);
          }}
          onOpenGarage={() => {
            setArmoryTab('garage');
            setArmoryModalOpen(true);
          }}
          onOpenShop={() => {
            if (!user) {
              void ensureGuestSession(undefined, selectedZone);
            }
            setShopTab('royal_pass');
            setShopModalOpen(true);
          }}
          onOpenWorkshop={() => {
            if (!user) {
              void ensureGuestSession(undefined, selectedZone);
            }
            setShopTab('workshop');
            setShopModalOpen(true);
          }}
          onOpenCrates={() => {
            if (!user) {
              void ensureGuestSession(undefined, selectedZone);
            }
            setShopTab('crates');
            setShopModalOpen(true);
          }}
          onOpenSpin={() => {
            if (!user) {
              void ensureGuestSession(undefined, selectedZone);
            }
            setShopTab('spin');
            setShopModalOpen(true);
          }}
          onOpenLeaderboard={() => {
            fetchLeaderboard(lbFilter);
            setLbModalOpen(true);
          }}
          onOpenSeason={() => {
            fetchLeaderboard(lbFilter);
            setSeasonModalOpen(true);
          }}
          onOpenCommunity={() => setCommunityModalOpen(true)}
          onOpenCrew={() => setCrewModalOpen(true)}
          onOpenCustomizeHud={() => setCustomHudModalOpen(true)}
          onOpenSettings={() => setSettingsModalOpen(true)}
          glbAvatarState={glbAvatarState}
          onUploadGlbFile={(file) => {
            void engineRef.current?.uploadCustomGlbFile(file);
          }}
          onUseSampleSoldierGlb={() => {
            void engineRef.current?.loadSampleSoldierGlb();
          }}
          onUseBuiltinHero={() => {
            engineRef.current?.useBuiltinOperatorAvatar();
          }}
          onToggleGlbFlip={() => {
            engineRef.current?.toggleGlbFlip();
          }}
          onPlayEmote={(emoteId) => {
            engineRef.current?.playEmote(emoteId);
            if (lobbyWsRef.current?.readyState === WebSocket.OPEN) {
              lobbyWsRef.current.send(JSON.stringify({ type: 'lobby:emote', emoteId }));
            }
          }}
          activeEmote={hud.activeEmote}
          equippedEmotes={user?.equippedEmotes}
          lobbyParty={lobbyParty}
          localUserId={user?.id}
          onTransferLeader={(targetUserId) => {
            lobbyWsRef.current?.send(
              JSON.stringify({ type: 'lobby:transfer_leader', targetUserId })
            );
          }}
          onToggleFollowLeader={(following) => {
            lobbyWsRef.current?.send(
              JSON.stringify({ type: 'lobby:toggle_follow', following })
            );
          }}
          onToggleReady={(ready) => {
            lobbyWsRef.current?.send(
              JSON.stringify({ type: 'lobby:toggle_ready', ready })
            );
          }}
          onLeaveParty={() => {
            lobbyWsRef.current?.send(JSON.stringify({ type: 'lobby:leave_party' }));
          }}
          onKickMember={(targetUserId) => {
            lobbyWsRef.current?.send(
              JSON.stringify({ type: 'lobby:kick_member', targetUserId })
            );
          }}
          onToggleLobbyMic={() => {
            voiceChatRef.current?.unlockAudio();
            setSettings((prev) => ({ ...prev, micEnabled: !prev.micEnabled }));
          }}
          onToggleLobbySpeaker={() => {
            voiceChatRef.current?.unlockAudio();
            setSettings((prev) => ({ ...prev, voiceMuted: !prev.voiceMuted }));
          }}
          voiceMicStatus={voiceMicStatus}
          speakingPeerIds={speakingPeerIds}
          lobbyCarLightsOn={lobbyCarLightsOn}
          onToggleLobbyCarLights={handleToggleLobbyCarLights}
          onCycleGraphicsTier={handleCycleGraphicsTier}
        />
      )}

      {screenMode === 'title' && entryStage === 'lobby' && !matchLoadingConfig && (
        <LobbyInvitePopup
          invite={incomingInvites[0] ?? null}
          onRespond={handleRespondToLobbyInvite}
        />
      )}

      <MatchLoadingScreen
        open={Boolean(matchLoadingConfig)}
        mode={matchLoadingConfig?.mode ?? selectedMode}
        modeVariant={matchLoadingConfig?.modeVariant ?? selectedModeVariant}
        dropZone={matchLoadingConfig?.dropZone ?? selectedZone}
        roomCode={matchLoadingConfig?.roomCode ?? roomCode}
        durationMs={1500}
      />

      {screenMode === 'playing' && (
        <>
          <GameHud
            hud={hud}
            settings={settings}
            killFeed={killFeed}
            voiceMessages={voiceMessages}
            muted={muted}
            isTouchDevice={isTouchDevice}
            isRotatedPortrait={isRotatedPortrait}
            onToggleMute={toggleMute}
            onPause={() => {
              setInGameMapOpen(false);
              engineRef.current?.setMode('paused');
              setScreenMode('paused');
            }}
            onRequestExit={() => setExitConfirmOpen(true)}
            onOpenSettings={() => {
              setInGameMapOpen(false);
              engineRef.current?.setMode('paused');
              setScreenMode('paused');
              setSettingsModalOpen(true);
            }}
            onOpenMap={() => setInGameMapOpen(true)}
            onToggleMic={() =>
              setSettings((prev) => ({ ...prev, micEnabled: !prev.micEnabled }))
            }
            onChangeVoiceChannel={(channel) =>
              setSettings((prev) => ({ ...prev, voiceChannel: channel }))
            }
            onSendVoicePack={handleSendVoicePack}
            onMobileMove={(x, z) => engineRef.current?.setMobileMove(x, z)}
            onMobileAim={(dx, dy) => engineRef.current?.addMobileAim(dx, dy)}
            onMobileFire={(firing) => engineRef.current?.setMobileFiring(firing)}
            onPeek={(dir, active) => engineRef.current?.setPeekInput(dir, active)}
            onScope={() => engineRef.current?.toggleScope()}
            onJump={() => engineRef.current?.triggerJump()}
            onPlaneJump={() => engineRef.current?.jumpFromPlane()}
            onOpenParachute={() => engineRef.current?.openParachute()}
            onToggleCrouch={() => engineRef.current?.toggleCrouch()}
            onToggleProne={() => engineRef.current?.toggleProne()}
            onReload={() => engineRef.current?.triggerReload()}
            onCycleFireMode={() => engineRef.current?.cycleFireMode()}
            onMedkit={() => engineRef.current?.triggerMedkit()}
            onUseConsumable={(kind) => engineRef.current?.useConsumable(kind)}
            onThrowGrenade={(kind) => engineRef.current?.throwGrenade(kind)}
            onPlayEmote={(emoteId) => engineRef.current?.playEmote(emoteId)}
            onReviveHold={(holding) => engineRef.current?.setReviveHeld(holding)}
            onInteract={() => engineRef.current?.triggerInteract()}
            onToggleDoor={() => engineRef.current?.toggleNearbyDoor()}
            onToggleVehicle={() => engineRef.current?.toggleVehicle()}
            onSwitchWeapon={(w) => engineRef.current?.switchWeaponById(w)}
            onSelectSlot={(slot) => engineRef.current?.selectWeaponSlot(slot)}
            onTogglePerspective={() => engineRef.current?.togglePerspective()}
            onSelectScope={(sc) => engineRef.current?.setActiveScope(sc)}
            onToggleCanted={() => engineRef.current?.toggleCanted()}
            onPlaceMarker={(kind) => engineRef.current?.placeMarker(kind)}
            onTriggerHorn={() => engineRef.current?.triggerHorn()}
            onVehicleBoost={(active) => engineRef.current?.setVehicleBoost(active)}
            onTriggerSlide={() => engineRef.current?.triggerSlide()}
            onToggleAutoSprint={() => engineRef.current?.toggleAutoSprint()}
            onToggleFollowLeader={(following) => engineRef.current?.setFollowJumpLeader(following)}
            onToggleVoiceSpeaker={() => {
              voiceChatRef.current?.unlockAudio();
              setSettings((prev) => ({ ...prev, voiceMuted: !prev.voiceMuted }));
            }}
            voiceMicStatus={voiceMicStatus}
            onCycleSpectate={(dir) => engineRef.current?.cycleSpectateTarget(dir)}
            onRecallSquad={() => engineRef.current?.triggerRecallTower()}
          />
          <InGame3DMapModal
            open={inGameMapOpen}
            hud={hud}
            onClose={() => setInGameMapOpen(false)}
          />
        </>
      )}

      {screenMode === 'paused' && !settingsModalOpen && !customHudModalOpen && (
        <div className="hr-modal-backdrop z-40 bg-slate-950/80">
          <div className="hr-modal-panel hr-scroll-thin max-h-full max-w-sm overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 text-center shadow-2xl desktop:p-6">
            <h2 className="text-base font-black uppercase tracking-wider text-amber-400 wide:text-lg">
              Match Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Sector: {hud.district} · Zone {hud.zoneStage}/4 · Alive: {hud.aliveCount}/{hud.totalCount}
            </p>
            <div className="mt-4 space-y-2 desktop:mt-5 desktop:space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.setMode('playing');
                  setScreenMode('playing');
                }}
                className="w-full rounded-lg bg-amber-500 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-400"
              >
                Resume Battle
              </button>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:border-amber-400"
              >
                Settings & Controls
              </button>
              <button
                type="button"
                onClick={() => setExitConfirmOpen(true)}
                className="w-full rounded-lg border border-rose-500/50 bg-rose-950/40 py-2.5 text-xs font-bold uppercase tracking-wider text-rose-300 hover:bg-rose-950"
              >
                Leave Match
              </button>
            </div>
          </div>
        </div>
      )}

      {exitConfirmOpen && (screenMode === 'playing' || screenMode === 'paused') && (() => {
        const isClassicRanked =
          selectedModeVariant === 'classic' &&
          isRankedMatch &&
          !hud.modeVariant.startsWith('tdm_') &&
          hud.modeVariant !== 'training';
        const inPlaneOrLater = hud.matchPhase !== 'warmup';
        const isEliminatedSpectating = Boolean(hud.eliminated || hud.spectating);
        const willLoseRank = isClassicRanked && inPlaneOrLater && !isEliminatedSpectating;
        return (
          <div className="hr-modal-backdrop z-[60] bg-slate-950/90">
            <div className="hr-modal-panel hr-scroll-thin max-h-full max-w-sm overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 text-center shadow-2xl desktop:p-5">
              <div
                className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full border ${
                  willLoseRank
                    ? 'border-rose-500/70 bg-rose-950/60 text-rose-400'
                    : 'border-emerald-500/70 bg-emerald-950/60 text-emerald-400'
                }`}
              >
                <LogOut className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-base font-black uppercase tracking-wider text-white">
                Exit Match?
              </h3>
              <p
                className={`mt-2 rounded-lg border px-3 py-2 text-xs font-bold ${
                  willLoseRank
                    ? 'border-rose-500/50 bg-rose-950/40 text-rose-200'
                    : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                }`}
              >
                {willLoseRank
                  ? 'Ranked Match Active (Plane / Combat): Exiting now deducts -25 RP!'
                  : isEliminatedSpectating
                  ? 'Eliminated (Spectating Squad): Safe Exit — Placement saved, 0 RP penalty.'
                  : isClassicRanked
                  ? 'Warmup Island (Before Boarding Plane): Safe Exit — 0 RP minus.'
                  : 'Unranked / Arena Mode: Safe Exit — 0 RP minus.'}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExitConfirmOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-800 py-2.5 text-xs font-black uppercase text-slate-200 hover:bg-slate-700"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmEarlyExit()}
                  className={`rounded-lg py-2.5 text-xs font-black uppercase ${
                    willLoseRank
                      ? 'bg-rose-600 text-white hover:bg-rose-500'
                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  }`}
                >
                  Exit Match
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {screenMode === 'ended' && matchResult && (
        <div
          className={`hr-safe-pad hr-scroll-thin fixed inset-0 z-40 flex flex-col justify-between gap-2 overflow-y-auto overflow-x-hidden desktop:p-5 ${
            matchResult.won
              ? 'bg-gradient-to-b from-slate-950/80 via-slate-950/5 to-slate-950/92'
              : 'items-center bg-slate-950/85'
          }`}
        >
          {matchResult.won ? (
            <>
              {/* Top Victory Banner + Winner Medals + MVP Callout (Center stays open for 3D Golden Statue & Squad Podium) */}
              <div className="mx-auto flex w-full max-w-4xl shrink-0 flex-col items-center gap-1.5 text-center">
                <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-amber-400/65 bg-slate-950/95 px-3 py-1.5 shadow-[0_0_28px_rgba(245,158,11,0.35)] desktop:gap-2 desktop:px-4 desktop:py-2">
                  <Crown className="h-4 w-4 shrink-0 text-amber-300 desktop:h-5 desktop:w-5" />
                  <h2 className="font-display text-sm font-black uppercase tracking-[0.16em] text-amber-300 wide:text-lg desktop:text-2xl">
                    {matchResult.isTdm
                      ? '4v4 Arena Champions · Winner Statue'
                      : 'Winner Winner Pahadi Dinner!'}
                  </h2>
                  <span className="rounded bg-amber-500 px-2 py-0.5 font-mono text-[11px] font-black text-slate-950">
                    #1
                  </span>
                </div>

                {(matchResult.mvpName || (matchResult.medals && matchResult.medals.length > 0)) && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {matchResult.mvpName && (
                      <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/75 bg-slate-950/95 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-200">
                        <Award className="h-3.5 w-3.5 text-amber-300" />
                        <span>
                          MVP: {matchResult.mvpName} · {matchResult.mvpKills ?? 0} Kills ·{' '}
                          {matchResult.mvpDamage ?? 0} DMG
                        </span>
                      </div>
                    )}
                    {matchResult.medals?.map((medal) => (
                      <span
                        key={medal}
                        className="flex items-center gap-1 rounded-lg border border-sky-400/45 bg-slate-950/85 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-sky-200"
                      >
                        <Medal className="h-3 w-3 text-amber-300" />
                        {medal}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Squad Podium Roster, Stats & 30s Auto-Return Bar */}
              <div className="mx-auto w-full max-w-4xl shrink-0 rounded-xl border border-amber-500/55 bg-slate-950/95 p-2.5 shadow-2xl desktop:p-4 compact:p-2">
                {matchResult.winningTeam && matchResult.winningTeam.length > 0 && (
                  <div className="mb-2 grid grid-cols-2 gap-1.5 wide:grid-cols-4 desktop:mb-3">
                    {matchResult.winningTeam.slice(0, 4).map((member, idx) => (
                      <div
                        key={member.id}
                        className={`rounded-lg border px-2.5 py-1.5 text-left ${
                          member.isMvp
                            ? 'border-amber-400 bg-amber-500/15'
                            : member.isLocal
                              ? 'border-sky-400/70 bg-sky-500/10'
                              : 'border-slate-700/80 bg-slate-900/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px] font-black text-white">
                          <span className="truncate">
                            #{idx + 1} {member.name}
                          </span>
                          {member.isMvp && (
                            <span className="flex items-center gap-0.5 rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black text-slate-950">
                              <Crown className="h-2.5 w-2.5" />
                              MVP
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] text-slate-300">
                          <span>{member.kills} Kills</span>
                          <span>{member.damageDealt} DMG</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400">Kills </span>
                      <span className="font-mono font-black text-emerald-400">
                        {matchResult.kills}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400">Damage </span>
                      <span className="font-mono font-black text-amber-300">
                        {matchResult.damageDealt ?? 0}
                      </span>
                    </div>
                    {matchResult.xpEarned !== undefined && (
                      <span className="font-mono font-black text-sky-300">
                        +{matchResult.xpEarned} XP
                      </span>
                    )}
                    {matchResult.coinsEarned !== undefined && (
                      <span className="font-mono font-black text-amber-300">
                        +{matchResult.coinsEarned} Coins
                      </span>
                    )}
                    {matchResult.rankDelta !== undefined && matchResult.rankDelta !== 0 && (
                      <span
                        className={`font-mono font-black ${
                          matchResult.rankDelta > 0 ? 'text-emerald-300' : 'text-rose-400'
                        }`}
                      >
                        {matchResult.rankDelta > 0 ? `+${matchResult.rankDelta}` : matchResult.rankDelta} RP
                      </span>
                    )}
                    {matchResult.leveledUp && (
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black uppercase text-emerald-300">
                        Level {matchResult.newLevel ?? user?.level}!
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-amber-200">
                      Lobby in {endCountdownSec}s
                    </span>
                    <button
                      type="button"
                      onClick={() => deployMatch()}
                      className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-[11px] font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Play Again
                    </button>
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          returnToTitle();
                          setShopModalOpen(true);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-amber-400/60 bg-slate-900 px-3 py-2 text-[11px] font-black uppercase text-amber-300 hover:bg-slate-800"
                      >
                        <Crown className="h-3.5 w-3.5" />
                        Pass &amp; Spin
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={returnToTitle}
                      className="flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-slate-700"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Skip to Lobby
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="hr-modal-panel hr-scroll-thin my-auto max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-amber-500/60 bg-slate-900 p-4 text-center shadow-2xl desktop:p-6 compact:p-3">
              <Shield className="mx-auto h-8 w-8 text-amber-400 desktop:h-10 desktop:w-10" />
              <h2 className="mt-1.5 text-lg font-black uppercase tracking-wider text-amber-400 desktop:mt-2 desktop:text-2xl">
                {matchResult.isTdm ? 'Arena Match Complete' : 'Squad Eliminated'}
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                Eliminated by {matchResult.winnerName} · Rank #{matchResult.placement}
                {matchResult.isTdm ? ' / 2' : ' / 100'}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Rank</div>
                  <div className="font-mono text-lg font-extrabold text-white">
                    #{matchResult.placement}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Kills</div>
                  <div className="font-mono text-lg font-extrabold text-emerald-400">
                    {matchResult.kills}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Damage</div>
                  <div className="font-mono text-lg font-extrabold text-amber-300">
                    {matchResult.damageDealt ?? 0}
                  </div>
                </div>
                    {(matchResult.xpEarned !== undefined ||
                      matchResult.coinsEarned !== undefined ||
                      (matchResult.rankDelta !== undefined && matchResult.rankDelta !== 0)) && (
                      <>
                        <div className="col-span-1 border-t border-slate-800 pt-2">
                          <div className="text-[10px] font-bold uppercase text-slate-400">XP</div>
                          <div className="font-mono text-sm font-extrabold text-sky-300">
                            +{matchResult.xpEarned ?? 0}
                          </div>
                        </div>
                        <div className="col-span-1 border-t border-slate-800 pt-2">
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            Coins
                          </div>
                          <div className="font-mono text-sm font-extrabold text-amber-300">
                            +{matchResult.coinsEarned ?? 0}
                          </div>
                        </div>
                        <div className="col-span-1 border-t border-slate-800 pt-2">
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            Rank RP
                          </div>
                          <div
                            className={`font-mono text-sm font-extrabold ${
                              (matchResult.rankDelta ?? 0) > 0
                                ? 'text-emerald-300'
                                : (matchResult.rankDelta ?? 0) < 0
                                ? 'text-rose-400'
                                : 'text-slate-300'
                            }`}
                          >
                            {(matchResult.rankDelta ?? 0) > 0
                              ? `+${matchResult.rankDelta}`
                              : matchResult.rankDelta ?? 0}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

              {matchResult.mvpName && (
                <div className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-[11px] font-bold text-amber-200">
                  <Crown className="h-3.5 w-3.5 text-amber-300" />
                  <span>
                    Match MVP: {matchResult.mvpName} ({matchResult.mvpKills ?? 0} Kills ·{' '}
                    {matchResult.mvpDamage ?? 0} DMG)
                  </span>
                </div>
              )}

              {matchResult.leveledUp && (
                <div className="mt-3 rounded-lg border border-emerald-400/60 bg-emerald-950/50 px-3 py-2 text-xs font-black uppercase text-emerald-300">
                  LEVEL UP! Reached Level {matchResult.newLevel ?? user?.level}
                </div>
              )}

              <div className="mt-2 font-mono text-[11px] font-bold text-slate-400">
                Returning to Lobby in {endCountdownSec}s
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => deployMatch()}
                  className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400 desktop:py-3"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0 desktop:h-4 desktop:w-4" />
                  Play Again
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      returnToTitle();
                      setShopModalOpen(true);
                    }}
                    className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/60 bg-slate-950 px-3 py-2.5 text-xs font-black uppercase text-amber-300 hover:bg-slate-800 desktop:px-4 desktop:py-3"
                  >
                    <Crown className="h-3.5 w-3.5 shrink-0 desktop:h-4 desktop:w-4" />
                    Pass &amp; Spin
                  </button>
                )}
                <button
                  type="button"
                  onClick={returnToTitle}
                  className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-700 desktop:py-3"
                >
                  <SkipForward className="h-3.5 w-3.5 shrink-0 desktop:h-4 desktop:w-4" />
                  Skip to Lobby
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        providers={providers}
        promptReason={authPromptReason}
        onClose={() => {
          setAuthPromptReason(null);
          setAuthModalOpen(false);
        }}
        onRegister={handleRegister}
        onLogin={handlePasswordLogin}
        onGuestLogin={async (name, district) => {
          await ensureGuestSession(name, district);
          setSelectedZone(district);
          setAuthPromptReason(null);
          setAuthModalOpen(false);
          setEntryStage('lobby');
        }}
        onOAuthLogin={handleOAuthLogin}
        authError={authError}
        onClearAuthError={() => setAuthError(null)}
      />

      {shopModalOpen && (
        <ShopAndPassModal
          user={
            user ?? {
              id: 'guest_offline_local',
              name: 'PahadiScout',
              provider: 'guest',
              registered: false,
              district: selectedZone,
              level: 1,
              xp: 0,
              xpIntoLevel: 0,
              xpForNextLevel: xpForLevel(1),
              coins: 1200,
              royalPassUnlocked: false,
              rpPoints: 0,
              claimedFreeRpLevels: [],
              claimedEliteRpLevels: [],
              claimedRpMissions: [],
              classicCrateCoupons: 1,
              premiumCrateCoupons: 0,
              rpPointCards: 1,
              xpCards: 0,
              cratesOpened: 0,
              unlockedSkins: DEFAULT_UNLOCKED_SKINS,
              equippedSkins,
              equippedVehicleSkins: { thar: DEFAULT_VEHICLE_SKIN, ...equippedVehicleSkins },
              ownedSkins: ['default'],
              equippedSkin: selectedSkin,
              creatureId: selectedCreature,
              preferredWeapon: selectedWeapon,
              equippedPet: selectedPet,
              equippedPetVariant: selectedPetVariant,
              wins: 0,
              kills: 0,
              matches: 0,
            }
          }
          authToken={authToken}
          initialTab={shopTab}
          isRotatedPortrait={isRotatedPortrait}
          onUpdateUser={(next) => {
            setUser(next);
            if (next.equippedSkins) {
              setEquippedSkins(normalizeEquippedSkins(next.equippedSkins));
            }
          }}
          onEquipSlotSkin={handleEquipSlotSkin}
          onEquipVehicleSkin={handleEquipVehicleSkin}
          onOpenInventory={() => {
            setShopModalOpen(false);
            setArmoryTab('skins');
            setArmoryModalOpen(true);
          }}
          onOpenGarage={() => {
            setShopModalOpen(false);
            setArmoryTab('garage');
            setArmoryModalOpen(true);
          }}
          onClose={() => setShopModalOpen(false)}
        />
      )}

      <ModeSelectModal
        open={modeModalOpen}
        selectedModeVariant={selectedModeVariant}
        selectedMode={selectedMode}
        selectedZone={selectedZone}
        isRanked={isRankedMatch}
        mapPreviewUrls={mapPreviewUrls}
        perspective={settings.hudExtras.viewPerspective}
        offlineMode={offlineMode}
        roomCode={roomCode}
        isOnline={isOnline}
        onSelectVariant={setSelectedModeVariant}
        onSelectMode={setSelectedMode}
        onSelectZone={setSelectedZone}
        onChangeRanked={setIsRankedMatch}
        onChangePerspective={(p) =>
          setSettings((prev) => ({
            ...prev,
            hudExtras: { ...prev.hudExtras, viewPerspective: p },
          }))
        }
        onToggleOfflineMode={setOfflineMode}
        onRoomCodeChange={setRoomCode}
        onClose={() => setModeModalOpen(false)}
      />

      <SquadSearchModal
        open={squadSearchOpen}
        user={user}
        authToken={authToken}
        isOnline={isOnline}
        roomCode={roomCode}
        matchMode={selectedMode}
        liveInvites={incomingInvites}
        onSendLiveInvite={handleSendLiveLobbyInvite}
        onRespondLiveInvite={handleRespondToLobbyInvite}
        onChangeRoomCode={(nextRoom) => {
          setRoomCode(nextRoom);
          setOfflineMode(false);
        }}
        onJoinRoom={(nextRoom, nextMode, nextVariant) => {
          setRoomCode(nextRoom);
          if (nextMode) setSelectedMode(nextMode);
          if (nextVariant) setSelectedModeVariant(nextVariant);
          setOfflineMode(false);
          setSquadSearchOpen(false);
        }}
        onAcceptInvite={(nextRoom, nextMode) => {
          setRoomCode(nextRoom);
          setSelectedMode(nextMode);
          setSelectedModeVariant('classic');
          setOfflineMode(false);
          setSquadSearchOpen(false);
        }}
        onClose={() => setSquadSearchOpen(false)}
      />

      <TacticalMapModal
        open={mapModalOpen}
        selectedZone={selectedZone}
        selectedMode={selectedMode}
        roomCode={roomCode}
        offlineMode={offlineMode}
        quality={settings.quality}
        isOnline={isOnline}
        onSelectZone={setSelectedZone}
        onSelectMode={setSelectedMode}
        onRoomCodeChange={setRoomCode}
        onToggleOfflineMode={setOfflineMode}
        onQualityChange={(q) => setSettings((prev) => ({ ...prev, quality: q }))}
        onClose={() => setMapModalOpen(false)}
        onDeploy={deployMatch}
      />

      <LeaderboardModal
        open={lbModalOpen}
        entries={leaderboard}
        activeFilter={lbFilter}
        onFilterChange={(f) => {
          setLbFilter(f);
          fetchLeaderboard(f);
        }}
        onClose={() => setLbModalOpen(false)}
      />

      <SeasonModal
        open={seasonModalOpen}
        user={user}
        entries={leaderboard}
        activeFilter={lbFilter}
        onFilterChange={(f) => {
          setLbFilter(f);
          fetchLeaderboard(f);
        }}
        onClose={() => setSeasonModalOpen(false)}
      />

      <CrewModal
        open={crewModalOpen}
        user={user}
        authToken={authToken}
        isOnline={isOnline}
        roomCode={roomCode}
        matchMode={selectedMode}
        onUpdateUser={(next) => setUser(next)}
        onChangeRoomCode={(nextRoom) => {
          setRoomCode(nextRoom);
          setOfflineMode(false);
        }}
        onJoinRoom={(nextRoom, nextMode, nextVariant) => {
          setRoomCode(nextRoom);
          if (nextMode) setSelectedMode(nextMode);
          if (nextVariant) setSelectedModeVariant(nextVariant);
          setOfflineMode(false);
          setCrewModalOpen(false);
        }}
        onAcceptInvite={(nextRoom, nextMode) => {
          setRoomCode(nextRoom);
          setSelectedMode(nextMode);
          setSelectedModeVariant('classic');
          setOfflineMode(false);
          setCrewModalOpen(false);
        }}
        onClose={() => setCrewModalOpen(false)}
      />

      <ArmoryModal
        open={armoryModalOpen}
        initialTab={armoryTab}
        user={user}
        selectedCreature={selectedCreature}
        selectedSkin={selectedSkin}
        equippedSkins={equippedSkins}
        equippedVehicleSkins={equippedVehicleSkins}
        xSuitLevels={user?.xSuitLevels}
        selectedWeapon={selectedWeapon}
        selectedPet={selectedPet}
        selectedPetVariant={selectedPetVariant}
        selectedZone={selectedZone}
        faceDataUrl={faceDataUrl}
        isRotatedPortrait={isRotatedPortrait}
        lobbyTheme={lobbyTheme}
        glbAvatarState={glbAvatarState}
        onRotateHero={(dx) => engineRef.current?.rotateLobbyYaw(dx)}
        onPreviewVehicle={handlePreviewGarageVehicle}
        onEquipVehicleSkin={handleEquipVehicleSkin}
        onSetLobbyParkedVehicle={(kind, skinId) =>
          engineRef.current?.setLobbyParkedVehicle(kind, skinId)
        }
        onPlayEmote={(emoteId) => engineRef.current?.playEmote(emoteId)}
        onEquipEmoteWheel={handleEquipEmoteWheel}
        onCycleLobbyTheme={handleCycleLobbyTheme}
        onSetLobbyStageMode={(m) => engineRef.current?.setLobbyStageMode(m)}
        onSetLobbyDrawerOffset={(o) => engineRef.current?.setLobbyDrawerOffset(o)}
        onSetLobbyZoomFactor={(z) => engineRef.current?.setLobbyZoomFactor(z)}
        onSetLobbyCameraFocus={(f) => {
          setLobbyFocus(f);
          engineRef.current?.setLobbyCameraFocus(f);
        }}
        onSetLobbyDisplayFlags={(fl) => engineRef.current?.setLobbyDisplayFlags(fl)}
        onSetLobbyPreviewOverrides={(pv) => engineRef.current?.setLobbyPreviewOverrides(pv)}
        onTriggerXSuitBurst={(k) => engineRef.current?.triggerXSuitVfxBurst(k)}
        onSetPetAction={(act) => engineRef.current?.setLobbyPetAction(act)}
        onOpenXSuitShowcase={(xsId) => {
          handlePreviewGarageVehicle(null);
          setArmoryModalOpen(false);
          setXsuitShowcaseInitialId(xsId);
          setXsuitShowcaseOpen(true);
        }}
        onOpenShopTab={(tab) => {
          resetLobbyShowcaseView();
          setArmoryModalOpen(false);
          setShopTab(tab);
          setShopModalOpen(true);
        }}
        onUploadGlbFile={(file) => {
          void engineRef.current?.uploadCustomGlbFile(file);
        }}
        onUseSampleSoldierGlb={() => {
          void engineRef.current?.loadSampleSoldierGlb();
        }}
        onUseBuiltinHero={() => {
          engineRef.current?.useBuiltinOperatorAvatar();
        }}
        onToggleGlbFlip={() => {
          engineRef.current?.toggleGlbFlip();
        }}
        onClose={() => {
          resetLobbyShowcaseView();
          setArmoryModalOpen(false);
        }}
        onSelectZone={setSelectedZone}
        onSelectCreature={(c) => {
          setLobbyFocus('hero');
          engineRef.current?.setLobbyCameraFocus('hero');
          setSelectedCreature(c);
          const signatureGuns = new Set(['gun_factory', 'gun_m416_glacier', 'gun_arcane_gold']);
          const signatureHelms = new Set(['helm_ranger', 'helm_lv3_spetsnaz']);
          const nextEq: Partial<EquippedSkins> = {};
          if (c === 'woman_solar_valkyrie' && signatureGuns.has(equippedSkins.gun)) {
            nextEq.gun = 'gun_m416_glacier';
          } else if (c === 'woman_neon_idol' && signatureGuns.has(equippedSkins.gun)) {
            nextEq.gun = 'gun_arcane_gold';
          }
          if (c === 'survivor_classic' && signatureHelms.has(equippedSkins.helmet)) {
            nextEq.helmet = 'helm_lv3_spetsnaz';
          } else if (c !== 'survivor_classic' && equippedSkins.helmet === 'helm_lv3_spetsnaz') {
            nextEq.helmet = 'helm_ranger';
          }
          if (Object.keys(nextEq).length > 0) {
            const merged = { ...equippedSkins, ...nextEq };
            setEquippedSkins(merged);
            if (user) {
              setUser({ ...user, creatureId: c, equippedSkins: merged });
            }
            syncCustomization({ creatureId: c, equippedSkins: nextEq });
          } else {
            if (user) {
              setUser({ ...user, creatureId: c });
            }
            syncCustomization({ creatureId: c });
          }
        }}
        onSelectSkin={(s) => {
          setSelectedSkin(s);
          syncCustomization({ skinId: s });
        }}
        onEquipSlotSkin={handleEquipSlotSkin}
        onSelectWeapon={(w) => {
          setSelectedWeapon(w);
          syncCustomization({ preferredWeapon: w });
        }}
        onSelectPet={(pet, variant) => {
          setSelectedPet(pet);
          const nextVariant = variant ?? selectedPetVariant;
          if (variant) setSelectedPetVariant(variant);
          if (user) {
            setUser({
              ...user,
              equippedPet: pet,
              equippedPetVariant: nextVariant,
            });
          }
          syncCustomization({ equippedPet: pet, equippedPetVariant: nextVariant });
        }}
        onUpdateFace={handleUpdateFace}
        onRenamePlayer={handleRenamePlayer}
      />

      <BgmiXSuitShowcaseModal
        open={xsuitShowcaseOpen}
        initialXSuitId={xsuitShowcaseInitialId}
        user={user}
        authToken={authToken}
        equippedSkins={equippedSkins}
        isRotatedPortrait={isRotatedPortrait}
        onUpdateUser={(next) => setUser(next)}
        onEquipSlotSkin={handleEquipSlotSkin}
        onPlayEmote={(emoteId) => engineRef.current?.playEmote(emoteId)}
        onRotateHero={(dx) => engineRef.current?.rotateLobbyYaw(dx)}
        onSetLobbyStageMode={(m) => engineRef.current?.setLobbyStageMode(m)}
        onSetLobbyDrawerOffset={(o) => engineRef.current?.setLobbyDrawerOffset(o)}
        onSetLobbyZoomFactor={(z) => engineRef.current?.setLobbyZoomFactor(z)}
        onSetLobbyPreviewOverrides={(pv) => engineRef.current?.setLobbyPreviewOverrides(pv)}
        onTriggerXSuitBurst={(k) => engineRef.current?.triggerXSuitVfxBurst(k)}
        onClose={() => {
          resetLobbyShowcaseView();
          setXsuitShowcaseOpen(false);
        }}
      />

      <BgmiSettingsModal
        open={settingsModalOpen}
        settings={settings}
        user={user}
        onUpdateSettings={setSettings}
        onOpenAuth={() => {
          setAuthPromptReason(null);
          setAuthModalOpen(true);
        }}
        onOpenCustomizeHud={() => setCustomHudModalOpen(true)}
        onLogout={handleLogout}
        onClose={() => setSettingsModalOpen(false)}
      />

      <BgmiCustomHudModal
        open={customHudModalOpen}
        fingerPreset={settings.fingerPreset}
        activeSlot={settings.activeLayoutSlot}
        layoutSlots={settings.layoutSlots}
        isRotatedPortrait={isRotatedPortrait}
        onSave={(preset, slotIndex, layout) =>
          setSettings((prev) => {
            const nextSlots = [...prev.layoutSlots] as GameSettings['layoutSlots'];
            nextSlots[slotIndex] = layout;
            return {
              ...prev,
              fingerPreset: preset,
              activeLayoutSlot: slotIndex,
              mobileLayout: layout,
              layoutSlots: nextSlots,
            };
          })
        }
        onClose={() => setCustomHudModalOpen(false)}
      />

      <CommunityHubModal
        open={communityModalOpen}
        user={user}
        missions={missions}
        onClaimMission={handleClaimMission}
        onStartCustomRoom={(preset) => {
          if (preset === 'tdm_40') {
            setSelectedModeVariant('tdm_warehouse');
            deployMatch('tdm_warehouse');
          } else if (preset === 'sniper_only') {
            setSelectedModeVariant('training');
            deployMatch('training');
          } else {
            setSelectedModeVariant('classic');
            deployMatch('classic');
          }
        }}
        onClose={() => setCommunityModalOpen(false)}
      />
    </div>
  );
}
