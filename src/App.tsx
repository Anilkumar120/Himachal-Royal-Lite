import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Crown,
  LogIn,
  Map as MapIcon,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { GameHud } from './components/GameHud.tsx';
import { BgmiSettingsModal } from './components/BgmiSettingsModal.tsx';
import { BgmiCustomHudModal } from './components/BgmiCustomHudModal.tsx';
import { CommunityHubModal } from './components/CommunityHubModal.tsx';
import {
  ArmoryModal,
  AuthModal,
  InGame3DMapModal,
  LeaderboardModal,
  TacticalMapModal,
} from './components/HubModals.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton, PWAUpdateBanner } from './components/PWAInstallButton.tsx';
import { ShopAndPassModal } from './components/ShopAndPassModal.tsx';
import { gameAudio } from './game/audio.ts';
import { GameEngine, type HudSnapshot } from './game/GameEngine.ts';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import {
  ALL_SKIN_CATALOG,
  DEFAULT_GAME_SETTINGS,
  GAME_MODE_VARIANTS,
  getMatchTierForLevel,
  MATCH_MODES,
  normalizeEquippedSkins,
  normalizeGameSettings,
  WEAPON_SPECS,
  xpForLevel,
  type CreatureId,
  type DoorSyncState,
  type EquippedSkins,
  type GameModeVariant,
  type GameSettings,
  type HimachalDistrict,
  type KillFeedItem,
  type LeaderboardEntry,
  type LootNodeState,
  type MatchModeId,
  type MatchPhase,
  type MissionItem,
  type PlayerProfile,
  type RoomSnapshot,
  type SkinCategory,
  type VehicleState,
  type VoiceChatMessage,
  type WeaponId,
} from './shared/types.ts';

const DEFAULT_UNLOCKED_SKINS = ALL_SKIN_CATALOG.filter((s) => s.unlockSource === 'starter').map(
  (s) => s.id
);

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
  playersInPlane: 0,
  inPlane: false,
  freefalling: false,
  canOpenParachute: false,
  posture: 'stand',
  planeX: -220,
  planeZ: 220,
  planeYaw: 0,
  planeStartX: -220,
  planeStartZ: 220,
  planeEndX: 220,
  planeEndZ: -220,
  hp: 100,
  armor: 25,
  aliveCount: 100,
  totalCount: 100,
  kills: 0,
  weapon: 'm416lite',
  ammoInMag: 36,
  reserveAmmo: 120,
  medkits: 2,
  bagLevel: 0,
  hasScope4x: false,
  hasComp: false,
  hasExtMag: false,
  fragCount: 1,
  smokeCount: 1,
  reloading: false,
  scoped: false,
  peekLean: 0,
  knocked: false,
  bleedHp: 100,
  reviveProgress: 0,
  nearbyKnockedTeammate: null,
  parachuting: false,
  inVehicle: null,
  nearbyVehicle: null,
  nearbyDoor: null,
  vehicleSpeedKmh: 0,
  district: 'Sujanpur',
  matchMode: 'squad',
  playerLevel: 1,
  matchTierName: getMatchTierForLevel(1).name,
  zoneStage: 1,
  remainingSec: 600,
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
};

const PROFILE_CACHE_KEY = 'himachal_profile_cache_v2';
const FACE_CACHE_KEY = 'himachal_player_face_v1';
const SETTINGS_CACHE_KEY = 'himachal_game_settings_v2';
const MISSIONS_CACHE_KEY = 'himachal_missions_v1';
const OFFLINE_QUEUE_KEY = 'himachal_offline_queue_v1';
const LEADERBOARD_CACHE_KEY = 'himachal_lb_cache_v1';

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
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<PlayerProfile | null>(() => {
    try {
      const raw = localStorage.getItem(PROFILE_CACHE_KEY);
      return raw ? (JSON.parse(raw) as PlayerProfile) : null;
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
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(
    () => user?.preferredWeapon ?? 'm416lite'
  );
  const [faceDataUrl, setFaceDataUrl] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem(FACE_CACHE_KEY) ?? undefined;
    } catch {
      return undefined;
    }
  });

  const isOnline = useOnlineStatus();
  const [screenMode, setScreenMode] = useState<'title' | 'playing' | 'paused' | 'ended'>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [killFeed, setKillFeed] = useState<KillFeedItem[]>([]);
  const [voiceMessages, setVoiceMessages] = useState<VoiceChatMessage[]>([]);
  const [matchResult, setMatchResult] = useState<{
    won: boolean;
    kills: number;
    placement: number;
    winnerName: string;
    xpEarned?: number;
    coinsEarned?: number;
    leveledUp?: boolean;
    newLevel?: number;
  } | null>(null);

  const [selectedZone, setSelectedZone] = useState<HimachalDistrict>('Shimla');
  const [selectedMode, setSelectedMode] = useState<MatchModeId>('squad');
  const [selectedModeVariant, setSelectedModeVariant] = useState<GameModeVariant>('classic');
  const [roomCode, setRoomCode] = useState('HIMACHAL-1');
  const [offlineMode, setOfflineMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [inGameMapOpen, setInGameMapOpen] = useState(false);
  const [lbModalOpen, setLbModalOpen] = useState(false);
  const [armoryModalOpen, setArmoryModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [customHudModalOpen, setCustomHudModalOpen] = useState(false);
  const [communityModalOpen, setCommunityModalOpen] = useState(false);

  const [providers, setProviders] = useState<{
    googleConfigured: boolean;
    facebookConfigured: boolean;
    googleCallbackUrl: string;
    facebookCallbackUrl: string;
  } | null>(null);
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
    if (user) {
      setEquippedSkins(normalizeEquippedSkins(user.equippedSkins));
      try {
        localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(user));
      } catch {
        // ignore
      }
    }
  }, [user]);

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
    engineRef.current?.setLocalAppearance(selectedSkin, selectedCreature, faceDataUrl, equippedSkins);
  }, [selectedSkin, selectedCreature, faceDataUrl, equippedSkins]);

  useEffect(() => {
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(touch);
  }, []);

  // Live Microphone Audio Streaming over /ws (ALL vs TEAM channel)
  const stopMicCapture = useCallback(() => {
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    recorderRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
  }, []);

  useEffect(() => {
    if (!settings.micEnabled || screenMode !== 'playing') {
      stopMicCapture();
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;
        if (typeof MediaRecorder === 'undefined') return;
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm';
        const recorder = new MediaRecorder(stream, { mimeType });
        recorderRef.current = recorder;

        recorder.ondataavailable = (evt) => {
          if (!evt.data || evt.data.size < 200) return;
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = String(reader.result ?? '');
            const b64 = res.split(',')[1];
            if (b64 && wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({
                  type: 'voice:audio',
                  channel: settingsRef.current.voiceChannel,
                  mimeType,
                  audioB64: b64,
                })
              );
            }
          };
          reader.readAsDataURL(evt.data);
        };
        recorder.start(750);
      } catch {
        setSettings((prev) => ({ ...prev, micEnabled: false }));
      }
    })();

    return () => {
      cancelled = true;
      stopMicCapture();
    };
  }, [settings.micEnabled, screenMode, stopMicCapture]);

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
    const onMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost') && origin !== window.location.origin) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setAuthToken(event.data.token);
        setUser(event.data.user);
        setAuthError(null);
        setAuthModalOpen(false);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setAuthError(String(event.data.error ?? 'OAuth sign-in failed.'));
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const handleMatchCompleted = useCallback(
    async (res: { won: boolean; kills: number; placement: number; winnerName: string }) => {
      setMatchResult(res);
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

      const payload: QueuedMatchResult = {
        playerId: activeUser.id,
        name: activeUser.name,
        district: activeUser.district,
        kills: res.kills,
        won: res.won,
        placement: res.placement,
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
              progress?: { xpEarned: number; coinsEarned: number; leveledUp: boolean };
            };
            if (data.user) {
              setUser(data.user);
              setMatchResult({
                ...res,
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
    [authToken, equippedSkins, selectedCreature, selectedSkin, selectedWeapon, selectedZone, user]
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
      sendWsMessage: (msg) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify(msg));
        }
      },
    });
    engineRef.current = engine;
    engine.setLocalAppearance(selectedSkin, selectedCreature, faceDataUrl, equippedSkins);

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
      coins: 0,
      royalPassUnlocked: false,
      unlockedSkins: DEFAULT_UNLOCKED_SKINS,
      equippedSkins,
      ownedSkins: ['default', 'kullu_topi', 'snow_leopard', 'shimla_crimson', 'kangra_obsidian'],
      equippedSkin: selectedSkin,
      creatureId: selectedCreature,
      preferredWeapon: selectedWeapon,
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
    } catch {
      setAuthError('Network error while signing in.');
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    try {
      localStorage.removeItem(PROFILE_CACHE_KEY);
    } catch {
      // ignore
    }
  };

  const syncCustomization = async (updates: {
    name?: string;
    skinId?: string;
    equippedSkins?: Partial<EquippedSkins>;
    creatureId?: CreatureId;
    preferredWeapon?: WeaponId;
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
    const next: EquippedSkins = { ...equippedSkins, [category]: skinId };
    setEquippedSkins(next);
    if (user) {
      setUser({ ...user, equippedSkins: next });
    }
    syncCustomization({ equippedSkins: { [category]: skinId } });
  };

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

  const deployMatch = useCallback(async (overrideVariant?: GameModeVariant) => {
    const engine = engineRef.current;
    if (!engine) return;

    const activeVariant = overrideVariant ?? selectedModeVariant;

    // Require registration/login first so player keeps custom name & Level 1-100 progress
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
    setInGameMapOpen(false);
    setKillFeed([]);
    setVoiceMessages([]);
    setMatchResult(null);

    let activeToken = authToken;
    let activeUser = user;
    const isArenaOrTraining = activeVariant !== 'classic';
    if (!activeToken && navigator.onLine && !offlineMode && !isArenaOrTraining) {
      const session = await ensureGuestSession();
      activeToken = session.token;
      activeUser = session.profile;
    }

    const activeEquipped = normalizeEquippedSkins(activeUser.equippedSkins ?? equippedSkins);
    const activeLevel = activeUser.level ?? 1;

    const useOffline = isArenaOrTraining || offlineMode || !navigator.onLine;
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    if (useOffline) {
      engine.startMatch({
        offline: true,
        matchMode: selectedMode,
        modeVariant: activeVariant,
        playerId: activeUser.id,
        playerName: activeUser.name,
        playerLevel: activeLevel,
        skinId: selectedSkin,
        equippedSkins: activeEquipped,
        creatureId: selectedCreature,
        startingWeapon: selectedWeapon,
        faceDataUrl,
        dropZone: selectedZone,
      });
      setScreenMode('playing');
      return;
    }

    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${wsProto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join',
          token: activeToken ?? '',
          roomId: roomCode || 'HIMACHAL-1',
          mode: selectedMode,
          dropZone: selectedZone,
          name: activeUser?.name ?? 'PahadiScout',
          level: activeLevel,
          skinId: selectedSkin,
          equippedSkins: activeEquipped,
          creatureId: selectedCreature,
          weapon: selectedWeapon,
        })
      );
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
        if (msg.type === 'joined') {
          engine.startMatch({
            offline: false,
            matchMode: (msg.mode as MatchModeId) ?? selectedMode,
            playerId: String(msg.actorId),
            teamId: String(msg.teamId ?? 'team_player'),
            playerName: activeUser?.name ?? 'PahadiScout',
            playerLevel: Number(msg.targetLevel ?? activeLevel),
            skinId: selectedSkin,
            equippedSkins: activeEquipped,
            creatureId: selectedCreature,
            startingWeapon: selectedWeapon,
            faceDataUrl,
            dropZone: selectedZone,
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
          });
          setScreenMode('playing');
        } else if (msg.type === 'snapshot') {
          engine.applyServerSnapshot(msg.snapshot as RoomSnapshot);
        } else if (msg.type === 'tracer') {
          engine.spawnTracer(
            Number(msg.ox),
            Number(msg.oy),
            Number(msg.oz),
            Number(msg.dx),
            Number(msg.dy),
            Number(msg.dz)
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
        } else if (msg.type === 'voice:audio') {
          if (!settingsRef.current.voiceMuted && typeof msg.audioB64 === 'string') {
            const mime = typeof msg.mimeType === 'string' ? msg.mimeType : 'audio/webm';
            const audio = new Audio(`data:${mime};base64,${msg.audioB64}`);
            audio.volume = Math.min(1, settingsRef.current.masterVolume);
            audio.play().catch(() => {});
          }
        } else if (msg.type === 'kill') {
          const killerName = String(msg.killer);
          const victimName = String(msg.victim);
          const weaponName = String(msg.weapon);
          if (killerName === (activeUser?.name ?? 'PahadiScout')) {
            engine.triggerOnlineKillEffect(
              victimName,
              weaponName,
              typeof msg.victimId === 'string' ? msg.victimId : undefined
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
      engine.startMatch({
        offline: true,
        matchMode: selectedMode,
        playerId: activeUser?.id ?? 'local_player',
        playerName: activeUser?.name ?? 'PahadiScout',
        playerLevel: activeLevel,
        skinId: selectedSkin,
        equippedSkins: activeEquipped,
        creatureId: selectedCreature,
        startingWeapon: selectedWeapon,
        faceDataUrl,
        dropZone: selectedZone,
      });
      setScreenMode('playing');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    authToken,
    equippedSkins,
    faceDataUrl,
    offlineMode,
    pushVoiceCaption,
    roomCode,
    selectedCreature,
    selectedMode,
    selectedModeVariant,
    selectedSkin,
    selectedWeapon,
    selectedZone,
    user,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        screenMode === 'title' &&
        !authModalOpen &&
        !shopModalOpen &&
        !mapModalOpen &&
        !lbModalOpen &&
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
    authModalOpen,
    shopModalOpen,
    mapModalOpen,
    lbModalOpen,
    armoryModalOpen,
    settingsModalOpen,
    customHudModalOpen,
    communityModalOpen,
    deployMatch,
  ]);

  const handleOAuthLogin = async (provider: 'google' | 'facebook', district: HimachalDistrict) => {
    setAuthError(null);
    try {
      const res = await fetch(`/api/auth/${provider}/url?district=${encodeURIComponent(district)}`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setAuthError(data.error ?? 'OAuth client keys not configured yet.');
        return;
      }
      const popup = window.open(data.url, `${provider}_oauth`, 'width=560,height=660');
      if (!popup) setAuthError('Popup blocked. Please allow popups to sign in.');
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

  const returnToTitle = () => {
    stopMicCapture();
    wsRef.current?.close();
    wsRef.current = null;
    setInGameMapOpen(false);
    engineRef.current?.setMode('title');
    setScreenMode('title');
  };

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

  const activeModeSpec = MATCH_MODES.find((m) => m.id === selectedMode) ?? MATCH_MODES[0];
  const activeVariantSpec =
    GAME_MODE_VARIANTS.find((v) => v.id === selectedModeVariant) ?? GAME_MODE_VARIANTS[0];
  const isMobileUi =
    settings.controlMode === 'mobile' || (settings.controlMode === 'auto' && isTouchDevice);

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

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0f1722] font-sans text-slate-100">
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        style={{
          filter: `brightness(${canvasBrightness}) ${styleFilter} ${colorblindFilter}`.trim(),
        }}
      />

      <OfflineIndicator pendingSyncCount={pendingSyncCount} />
      <PWAUpdateBanner />

      {screenMode === 'title' && (
        <div className="hr-safe-pad hr-lobby-wrap pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-6">
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthPromptReason(null);
                  setAuthModalOpen(true);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-700/90 bg-slate-950/90 px-2.5 py-1.5 text-xs font-bold text-slate-100 hover:border-amber-400 sm:px-3 sm:py-2"
              >
                <LogIn className="h-4 w-4 text-amber-400" />
                <span>
                  {user
                    ? `${user.name} · Lv.${user.level ?? 1} · ${user.coins ?? 0}c`
                    : 'Register / Sign In (Save Lv.1-100)'}
                </span>
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => setShopModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-500/15 px-2.5 py-1.5 text-xs font-black uppercase text-amber-300 hover:bg-amber-500/25 sm:px-3 sm:py-2"
                >
                  <Crown className="h-4 w-4 text-amber-400" />
                  <span>Pass &amp; Spin</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-950/90 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:border-amber-400 sm:px-3 sm:py-2"
                aria-label="Open Settings"
              >
                <Settings className="h-4 w-4 text-sky-400" />
                <span className="hidden sm:inline">Settings</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomHudModalOpen(true)}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-950/90 px-3 py-2 text-xs font-bold text-emerald-300 hover:border-emerald-400 sm:flex"
              >
                <span>{settings.fingerPreset.replace('finger', 'F')} HUD</span>
              </button>
            </div>

            <PWAInstallButton />
          </div>

          <div className="hr-lobby-card my-auto flex flex-col items-center text-center">
            <svg viewBox="0 0 560 132" className="hr-title-hero w-full max-w-lg drop-shadow-2xl">
              <defs>
                <linearGradient id="goldTitle" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="55%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
              </defs>
              <rect x="65" y="14" width="430" height="2" fill="#f59e0b" fillOpacity="0.6" />
              <text
                x="280"
                y="68"
                textAnchor="middle"
                fill="url(#goldTitle)"
                fontSize="43"
                fontWeight="900"
                letterSpacing="4"
              >
                HIMACHAL ROYALE
              </text>
              <text
                x="280"
                y="100"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="13.5"
                fontWeight="800"
                letterSpacing="3"
              >
                MAP: HIMACHAL PRADESH (13 STATES) · LV.1–100 TIER MATCHMAKING
              </text>
              <rect x="120" y="114" width="320" height="2" fill="#f59e0b" fillOpacity="0.45" />
            </svg>

            {/* Game Mode Variant Selector: Classic BR / TDM Warehouse / Hangar / Ruins / Training */}
            <div className="pointer-events-auto mt-1 flex flex-wrap justify-center gap-1.5">
              {GAME_MODE_VARIANTS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedModeVariant(v.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-wide transition sm:text-[11px] ${
                    selectedModeVariant === v.id
                      ? 'border-sky-400 bg-sky-500 text-slate-950'
                      : 'border-slate-700 bg-slate-950/85 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {v.shortLabel}
                </button>
              ))}
            </div>

            {/* Squad Size Selector on Title Screen */}
            {selectedModeVariant === 'classic' && (
              <div className="pointer-events-auto mt-1.5 flex flex-wrap justify-center gap-1.5">
                {MATCH_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide transition sm:px-3 sm:py-1.5 ${
                      selectedMode === m.id
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-slate-950/85 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {m.shortLabel}
                  </button>
                ))}
              </div>
            )}

            <div className="pointer-events-auto mt-3 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => deployMatch()}
                className="flex items-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-500 px-6 py-3 text-xs font-black uppercase tracking-widest text-slate-950 shadow-xl transition hover:bg-amber-400 active:scale-95 sm:px-8 sm:py-3.5 sm:text-sm"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                {user
                  ? `Play ${activeVariantSpec.shortLabel} (${selectedModeVariant === 'classic' ? activeModeSpec.shortLabel : activeVariantSpec.badge})`
                  : `Register & Play (${activeVariantSpec.shortLabel})`}
              </button>
              <button
                type="button"
                onClick={() => setArmoryModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-slate-950/90 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-amber-300 hover:bg-slate-900 sm:px-5 sm:py-3.5"
              >
                <Sparkles className="h-4 w-4" />
                7-Slot Skins &amp; Face
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setAuthPromptReason('Register or sign in first to open Crates, Spin (1x–10x) & Royal Pass!');
                    setAuthModalOpen(true);
                  } else {
                    setShopModalOpen(true);
                  }
                }}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-slate-950/90 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-emerald-300 hover:bg-slate-900 sm:px-5 sm:py-3.5"
              >
                <Crown className="h-4 w-4" />
                Crates &amp; Spin (1-10x)
              </button>
              <button
                type="button"
                onClick={() => setMapModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-950/90 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-100 hover:border-amber-400 sm:px-5 sm:py-3.5"
              >
                <MapIcon className="h-4 w-4 text-sky-400" />
                Himachal Map
              </button>
            </div>

            <p className="mt-2.5 rounded-md bg-slate-950/75 px-3 py-1 text-[10px] font-medium tracking-wider text-slate-300 sm:text-[11px]">
              {isMobileUi
                ? `Tier: ${getMatchTierForLevel(user?.level ?? 1).name} · Gun: ${WEAPON_SPECS[selectedWeapon].name} · Touch 360° Look`
                : `Tier: ${getMatchTierForLevel(user?.level ?? 1).name} · Gun: ${WEAPON_SPECS[selectedWeapon].name} · F Loot Death Crates & Doors · M 3D Map`}
            </p>
          </div>

          <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-slate-700/90 bg-slate-950/92 px-2.5 py-1.5 shadow-2xl sm:gap-2 sm:px-3 sm:py-2">
            <button
              type="button"
              onClick={() => setMapModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 sm:px-3"
            >
              <Users className="h-3.5 w-3.5 text-sky-400" />
              {offlineMode || !isOnline ? `Offline · ${activeModeSpec.shortLabel}` : `Room: ${roomCode}`}
            </button>
            <div className="h-4 w-px bg-slate-700" />
            <button
              type="button"
              onClick={() => {
                fetchLeaderboard(lbFilter);
                setLbModalOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 sm:px-3"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              Leaderboard
            </button>
            <div className="h-4 w-px bg-slate-700" />
            <button
              type="button"
              onClick={() => setArmoryModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-slate-800 sm:px-3"
            >
              <Crosshair className="h-3.5 w-3.5" />
              Guns &amp; Armory
            </button>
            <div className="h-4 w-px bg-slate-700" />
            <button
              type="button"
              onClick={() => setCommunityModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-sky-300 hover:bg-slate-800 sm:px-3"
            >
              <Shield className="h-3.5 w-3.5" />
              Rank &amp; Missions
            </button>
            <div className="h-4 w-px bg-slate-700" />
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold uppercase text-amber-300 hover:bg-slate-800 sm:px-3"
            >
              <Settings className="h-3.5 w-3.5" />
              {settings.graphics.tier} · {settings.graphics.fpsTier}FPS
            </button>
          </div>
        </div>
      )}

      {screenMode === 'playing' && (
        <>
          <GameHud
            hud={hud}
            settings={settings}
            killFeed={killFeed}
            voiceMessages={voiceMessages}
            muted={muted}
            isTouchDevice={isTouchDevice}
            onToggleMute={toggleMute}
            onPause={() => {
              setInGameMapOpen(false);
              engineRef.current?.setMode('paused');
              setScreenMode('paused');
            }}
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
            onSkipWarmup={() => engineRef.current?.skipWarmup()}
            onPlaneJump={() => engineRef.current?.jumpFromPlane()}
            onOpenParachute={() => engineRef.current?.openParachute()}
            onToggleCrouch={() => engineRef.current?.toggleCrouch()}
            onToggleProne={() => engineRef.current?.toggleProne()}
            onReload={() => engineRef.current?.triggerReload()}
            onMedkit={() => engineRef.current?.triggerMedkit()}
            onThrowGrenade={(kind) => engineRef.current?.throwGrenade(kind)}
            onReviveHold={(holding) => engineRef.current?.setReviveHeld(holding)}
            onInteract={() => engineRef.current?.triggerInteract()}
            onToggleDoor={() => engineRef.current?.toggleNearbyDoor()}
            onToggleVehicle={() => engineRef.current?.toggleVehicle()}
            onSwitchWeapon={(w) => engineRef.current?.switchWeaponById(w)}
            onTogglePerspective={() => engineRef.current?.togglePerspective()}
            onSelectScope={(sc) => engineRef.current?.setActiveScope(sc)}
            onToggleCanted={() => engineRef.current?.toggleCanted()}
            onPlaceMarker={(kind) => engineRef.current?.placeMarker(kind)}
            onTriggerHorn={() => engineRef.current?.triggerHorn()}
            onVehicleBoost={(active) => engineRef.current?.setVehicleBoost(active)}
            onTriggerSlide={() => engineRef.current?.triggerSlide()}
            onToggleAutoSprint={() => engineRef.current?.toggleAutoSprint()}
          />
          <InGame3DMapModal
            open={inGameMapOpen}
            hud={hud}
            onClose={() => setInGameMapOpen(false)}
          />
        </>
      )}

      {screenMode === 'paused' && !settingsModalOpen && !customHudModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="text-lg font-black uppercase tracking-wider text-amber-400">
              Match Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Sector: {hud.district} · Zone {hud.zoneStage}/4 · Alive: {hud.aliveCount}/{hud.totalCount}
            </p>
            <div className="mt-5 space-y-2.5">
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
                onClick={returnToTitle}
                className="w-full rounded-lg border border-rose-500/50 bg-rose-950/40 py-2.5 text-xs font-bold uppercase tracking-wider text-rose-300 hover:bg-rose-950"
              >
                Leave Match
              </button>
            </div>
          </div>
        </div>
      )}

      {screenMode === 'ended' && matchResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4">
          <div className="hr-modal-panel w-full max-w-md rounded-xl border border-amber-500/60 bg-slate-900 p-5 text-center shadow-2xl sm:p-6">
            <Shield className="mx-auto h-10 w-10 text-amber-400" />
            <h2 className="mt-2 text-xl font-black uppercase tracking-wider text-amber-400 sm:text-2xl">
              {matchResult.won ? 'Sher-e-Himachal Victory!' : 'Squad Eliminated'}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {matchResult.won
                ? 'Last team standing in Himachal Pradesh!'
                : `Eliminated by ${matchResult.winnerName} · Rank #${matchResult.placement} / 100`}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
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
              {(matchResult.xpEarned !== undefined || matchResult.coinsEarned !== undefined) && (
                <>
                  <div className="border-t border-slate-800 pt-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">XP Gained</div>
                    <div className="font-mono text-sm font-extrabold text-sky-300">
                      +{matchResult.xpEarned ?? 0} XP
                    </div>
                  </div>
                  <div className="border-t border-slate-800 pt-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Coins Earned</div>
                    <div className="font-mono text-sm font-extrabold text-amber-300">
                      +{matchResult.coinsEarned ?? 0} Coins
                    </div>
                  </div>
                </>
              )}
            </div>

            {matchResult.leveledUp && (
              <div className="mt-3 rounded-lg border border-emerald-400/60 bg-emerald-950/50 px-3 py-2 text-xs font-black uppercase text-emerald-300">
                LEVEL UP! Reached Level {matchResult.newLevel ?? user?.level} — Check Royal Pass &amp; Rewards!
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => deployMatch()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 py-3 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    returnToTitle();
                    setShopModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/60 bg-slate-950 px-4 py-3 text-xs font-black uppercase text-amber-300 hover:bg-slate-800"
                >
                  <Crown className="h-4 w-4" />
                  Pass &amp; Spin
                </button>
              )}
              <button
                type="button"
                onClick={returnToTitle}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-800 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-700"
              >
                Main Lobby
              </button>
            </div>
          </div>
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
        }}
        onOAuthLogin={handleOAuthLogin}
        authError={authError}
      />

      {shopModalOpen && user && (
        <ShopAndPassModal
          user={user}
          authToken={authToken}
          onUpdateUser={(next) => setUser(next)}
          onEquipSlotSkin={handleEquipSlotSkin}
          onClose={() => setShopModalOpen(false)}
        />
      )}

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

      <ArmoryModal
        open={armoryModalOpen}
        user={user}
        selectedCreature={selectedCreature}
        selectedSkin={selectedSkin}
        equippedSkins={equippedSkins}
        selectedWeapon={selectedWeapon}
        faceDataUrl={faceDataUrl}
        onClose={() => setArmoryModalOpen(false)}
        onSelectCreature={(c) => {
          setSelectedCreature(c);
          syncCustomization({ creatureId: c });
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
        onUpdateFace={handleUpdateFace}
        onRenamePlayer={handleRenamePlayer}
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
