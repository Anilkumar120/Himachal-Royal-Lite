import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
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
import {
  ArmoryModal,
  AuthModal,
  LeaderboardModal,
  SettingsModal,
  TacticalMapModal,
} from './components/HubModals.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { gameAudio } from './game/audio.ts';
import { GameEngine, type HudSnapshot } from './game/GameEngine.ts';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import {
  DEFAULT_GAME_SETTINGS,
  MATCH_MODES,
  WEAPON_SPECS,
  type CreatureId,
  type DoorSyncState,
  type GameSettings,
  type HimachalDistrict,
  type KillFeedItem,
  type LeaderboardEntry,
  type LootNodeState,
  type MatchModeId,
  type PlayerProfile,
  type RoomSnapshot,
  type VehicleState,
  type VoiceChatMessage,
  type WeaponId,
} from './shared/types.ts';

const INITIAL_HUD: HudSnapshot = {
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
  parachuting: true,
  inVehicle: null,
  nearbyVehicle: null,
  nearbyDoor: null,
  vehicleSpeedKmh: 0,
  district: 'Shimla',
  matchMode: 'squad',
  zoneStage: 1,
  remainingSec: 600,
  outsideZoneWarning: false,
  playerX: 168,
  playerZ: -152,
  playerYaw: 0,
  zoneX: 0,
  zoneZ: 0,
  zoneRadius: 265,
  hitmarker: 'none',
  nearbyLoot: null,
  pointerLocked: false,
  squadmates: [],
  actorsForMinimap: [],
};

const PROFILE_CACHE_KEY = 'himachal_profile_cache_v2';
const FACE_CACHE_KEY = 'himachal_player_face_v1';
const SETTINGS_CACHE_KEY = 'himachal_game_settings_v1';
const OFFLINE_QUEUE_KEY = 'himachal_offline_queue_v1';
const LEADERBOARD_CACHE_KEY = 'himachal_lb_cache_v1';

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
      return raw ? { ...DEFAULT_GAME_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) } : DEFAULT_GAME_SETTINGS;
    } catch {
      return DEFAULT_GAME_SETTINGS;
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
  } | null>(null);

  const [selectedZone, setSelectedZone] = useState<HimachalDistrict>('Shimla');
  const [selectedMode, setSelectedMode] = useState<MatchModeId>('squad');
  const [roomCode, setRoomCode] = useState('HIMACHAL-1');
  const [offlineMode, setOfflineMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [lbModalOpen, setLbModalOpen] = useState(false);
  const [armoryModalOpen, setArmoryModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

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
    engineRef.current?.setLocalAppearance(selectedSkin, selectedCreature, faceDataUrl);
  }, [selectedSkin, selectedCreature, faceDataUrl]);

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

      const activeUser: PlayerProfile = user ?? {
        id: 'guest_offline_local',
        name: 'PahadiScout',
        provider: 'guest',
        district: selectedZone,
        coins: 0,
        ownedSkins: ['default'],
        equippedSkin: selectedSkin,
        creatureId: selectedCreature,
        preferredWeapon: selectedWeapon,
        wins: 0,
        kills: 0,
        matches: 0,
      };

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
    },
    [authToken, selectedCreature, selectedSkin, selectedWeapon, selectedZone, user]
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
      sendWsMessage: (msg) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify(msg));
        }
      },
    });
    engineRef.current = engine;
    engine.setLocalAppearance(selectedSkin, selectedCreature, faceDataUrl);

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
      district: customDistrict || selectedZone,
      coins: 0,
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
    skinId?: string;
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

  const pushVoiceCaption = useCallback((msg: VoiceChatMessage) => {
    setVoiceMessages((prev) => [msg, ...prev].slice(0, 4));
  }, []);

  const deployMatch = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;

    setMapModalOpen(false);
    setKillFeed([]);
    setVoiceMessages([]);
    setMatchResult(null);

    let activeToken = authToken;
    let activeUser = user;
    if (!activeUser || (!activeToken && navigator.onLine && !offlineMode)) {
      const session = await ensureGuestSession();
      activeToken = session.token;
      activeUser = session.profile;
    }

    const useOffline = offlineMode || !navigator.onLine;
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    if (useOffline) {
      engine.startMatch({
        offline: true,
        matchMode: selectedMode,
        playerId: activeUser.id,
        playerName: activeUser.name,
        skinId: selectedSkin,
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
          skinId: selectedSkin,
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
            skinId: selectedSkin,
            creatureId: selectedCreature,
            startingWeapon: selectedWeapon,
            faceDataUrl,
            dropZone: selectedZone,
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
            Number(msg.bleedHp ?? 100)
          );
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
          setKillFeed((prev) => [
            {
              id: String(msg.id),
              killer: String(msg.killer),
              victim: String(msg.victim),
              weapon: String(msg.weapon),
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
        skinId: selectedSkin,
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
    faceDataUrl,
    offlineMode,
    pushVoiceCaption,
    roomCode,
    selectedCreature,
    selectedMode,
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
        !mapModalOpen &&
        !lbModalOpen &&
        !armoryModalOpen &&
        !settingsModalOpen &&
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
    mapModalOpen,
    lbModalOpen,
    armoryModalOpen,
    settingsModalOpen,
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
    engineRef.current?.setMode('title');
    setScreenMode('title');
  };

  const activeModeSpec = MATCH_MODES.find((m) => m.id === selectedMode) ?? MATCH_MODES[0];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0f1722] font-sans text-slate-100">
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      <OfflineIndicator pendingSyncCount={pendingSyncCount} />

      {screenMode === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
          <div className="pointer-events-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-2 rounded-lg border border-slate-700/90 bg-slate-950/90 px-3 py-2 text-xs font-bold text-slate-100 hover:border-amber-400"
              >
                <LogIn className="h-4 w-4 text-amber-400" />
                <span>{user ? `${user.name} · ${user.district}` : 'Free Login (Google / FB / Guest)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-950/90 px-3 py-2 text-xs font-bold text-slate-200 hover:border-amber-400"
                aria-label="Open Settings"
              >
                <Settings className="h-4 w-4 text-sky-400" />
                <span className="hidden sm:inline">Settings</span>
              </button>
            </div>

            <PWAInstallButton />
          </div>

          <div className="my-auto flex flex-col items-center text-center">
            <svg viewBox="0 0 560 132" className="w-full max-w-lg drop-shadow-2xl">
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
                fontSize="14.5"
                fontWeight="800"
                letterSpacing="4"
              >
                100 PLAYERS · 10 MIN 4-ZONE · FREE · SHIMLA · MANALI
              </text>
              <rect x="120" y="114" width="320" height="2" fill="#f59e0b" fillOpacity="0.45" />
            </svg>

            {/* Quick Mode Selector on Title Screen */}
            <div className="pointer-events-auto mt-1 flex flex-wrap justify-center gap-1.5">
              {MATCH_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`rounded-lg border px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide transition ${
                    selectedMode === m.id
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-950/85 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {m.shortLabel}
                </button>
              ))}
            </div>

            <div className="pointer-events-auto mt-3 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={deployMatch}
                className="flex items-center gap-2.5 rounded-xl border-2 border-amber-300 bg-amber-500 px-8 py-3.5 text-sm font-black uppercase tracking-widest text-slate-950 shadow-xl transition hover:bg-amber-400 active:scale-95"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                Drop {activeModeSpec.shortLabel} ({selectedZone})
              </button>
              <button
                type="button"
                onClick={() => setArmoryModalOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-amber-400/60 bg-slate-950/90 px-5 py-3.5 text-xs font-extrabold uppercase tracking-wider text-amber-300 hover:bg-slate-900"
              >
                <Sparkles className="h-4 w-4" />
                Creature / Guns / Face
              </button>
              <button
                type="button"
                onClick={() => setMapModalOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-950/90 px-5 py-3.5 text-xs font-extrabold uppercase tracking-wider text-slate-100 hover:border-amber-400"
              >
                <MapIcon className="h-4 w-4 text-sky-400" />
                Map & Squad
              </button>
            </div>

            <p className="mt-3 rounded-md bg-slate-950/75 px-3 py-1 text-[11px] font-medium tracking-wider text-slate-300">
              Gun: {WEAPON_SPECS[selectedWeapon].name} · Q/E Peek · F Open House Door / Loot / Car · G/B Grenades
            </p>
          </div>

          <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-700/90 bg-slate-950/92 px-3 py-2 shadow-2xl">
            <button
              type="button"
              onClick={() => setMapModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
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
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              Leaderboard
            </button>
            <div className="h-4 w-px bg-slate-700" />
            <button
              type="button"
              onClick={() => setArmoryModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-slate-800"
            >
              <Crosshair className="h-3.5 w-3.5" />
              All Guns & Face
            </button>
            <div className="h-4 w-px bg-slate-700" />
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase text-amber-300 hover:bg-slate-800"
            >
              <Settings className="h-3.5 w-3.5" />
              {settings.quality}
            </button>
          </div>
        </div>
      )}

      {screenMode === 'playing' && (
        <GameHud
          hud={hud}
          settings={settings}
          killFeed={killFeed}
          voiceMessages={voiceMessages}
          muted={muted}
          isTouchDevice={isTouchDevice}
          onToggleMute={toggleMute}
          onPause={() => {
            engineRef.current?.setMode('paused');
            setScreenMode('paused');
          }}
          onOpenSettings={() => {
            engineRef.current?.setMode('paused');
            setScreenMode('paused');
            setSettingsModalOpen(true);
          }}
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
          onReload={() => engineRef.current?.triggerReload()}
          onMedkit={() => engineRef.current?.triggerMedkit()}
          onThrowGrenade={(kind) => engineRef.current?.throwGrenade(kind)}
          onReviveHold={(holding) => engineRef.current?.setReviveHeld(holding)}
          onInteract={() => engineRef.current?.triggerInteract()}
          onToggleDoor={() => engineRef.current?.toggleNearbyDoor()}
          onToggleVehicle={() => engineRef.current?.toggleVehicle()}
          onSwitchWeapon={(w) => engineRef.current?.switchWeaponById(w)}
        />
      )}

      {screenMode === 'paused' && !settingsModalOpen && (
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
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-md rounded-xl border border-amber-500/60 bg-slate-900 p-6 text-center shadow-2xl">
            <Shield className="mx-auto h-10 w-10 text-amber-400" />
            <h2 className="mt-2 text-2xl font-black uppercase tracking-wider text-amber-400">
              {matchResult.won ? 'Sher-e-Himachal Victory!' : 'Squad Eliminated'}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {matchResult.won
                ? 'Last team standing in Himachal Pradesh!'
                : `Eliminated by ${matchResult.winnerName} · Rank #${matchResult.placement} / 100`}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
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
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={deployMatch}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 py-3 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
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
        onClose={() => setAuthModalOpen(false)}
        onGuestLogin={async (name, district) => {
          await ensureGuestSession(name, district);
          setSelectedZone(district);
          setAuthModalOpen(false);
        }}
        onOAuthLogin={handleOAuthLogin}
        authError={authError}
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

      <ArmoryModal
        open={armoryModalOpen}
        user={user}
        selectedCreature={selectedCreature}
        selectedSkin={selectedSkin}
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
        onSelectWeapon={(w) => {
          setSelectedWeapon(w);
          syncCustomization({ preferredWeapon: w });
        }}
        onUpdateFace={handleUpdateFace}
      />

      <SettingsModal
        open={settingsModalOpen}
        settings={settings}
        user={user}
        onUpdateSettings={setSettings}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
        onClose={() => setSettingsModalOpen(false)}
      />
    </div>
  );
}
