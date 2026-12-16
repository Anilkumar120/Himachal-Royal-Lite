import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  DoorOpen,
  Radio,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  GameModeVariant,
  MatchModeId,
  MatchPhase,
  PlayerProfile,
  PlayerSearchEntry,
  SquadInviteItem,
} from '../shared/types.ts';

interface ActiveRoomEntry {
  id: string;
  mode: MatchModeId;
  modeVariant: GameModeVariant;
  matchPhase: MatchPhase;
  humanCount: number;
  aliveCount: number;
  hostName: string;
}

interface SquadSearchModalProps {
  open: boolean;
  user: PlayerProfile | null;
  authToken: string | null;
  isOnline: boolean;
  roomCode: string;
  matchMode: MatchModeId;
  liveInvites?: SquadInviteItem[];
  onSendLiveInvite?: (target: PlayerSearchEntry) => Promise<boolean> | boolean;
  onRespondLiveInvite?: (invite: SquadInviteItem, accept: boolean) => void;
  onChangeRoomCode?: (roomCode: string) => void;
  onJoinRoom?: (
    roomCode: string,
    matchMode?: MatchModeId,
    modeVariant?: GameModeVariant
  ) => void;
  onAcceptInvite: (roomCode: string, matchMode: MatchModeId) => void;
  onClose: () => void;
}

export const SquadSearchModal: React.FC<SquadSearchModalProps> = ({
  open,
  user,
  authToken,
  isOnline,
  roomCode,
  matchMode,
  liveInvites,
  onSendLiveInvite,
  onRespondLiveInvite,
  onChangeRoomCode,
  onJoinRoom,
  onAcceptInvite,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [roomInput, setRoomInput] = useState(roomCode || 'HIMACHAL-1');
  const [results, setResults] = useState<PlayerSearchEntry[]>([]);
  const [invites, setInvites] = useState<SquadInviteItem[]>([]);
  const [liveRooms, setLiveRooms] = useState<ActiveRoomEntry[]>([]);
  const [searching, setSearching] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [invitedExpiresAt, setInvitedExpiresAt] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setRoomInput(roomCode || 'HIMACHAL-1');
  }, [roomCode]);

  const loadPlayersAndInvites = useCallback(
    async (qText: string) => {
      if (!navigator.onLine) return;
      setSearching(true);
      try {
        const headers: Record<string, string> = {};
        if (authToken) headers.Authorization = `Bearer ${authToken}`;

        const [pRes, rRes, iRes] = await Promise.all([
          fetch(`/api/players/search?q=${encodeURIComponent(qText.trim())}`, { headers }),
          fetch('/api/rooms'),
          authToken
            ? fetch('/api/squad/invites', { headers })
            : Promise.resolve(null),
        ]);

        if (pRes.ok) {
          const pData = (await pRes.json()) as { players?: PlayerSearchEntry[] };
          setResults((pData.players ?? []).filter((p) => p.id !== user?.id));
        }
        if (rRes.ok) {
          const rData = (await rRes.json()) as { rooms?: ActiveRoomEntry[] };
          setLiveRooms(rData.rooms ?? []);
        }
        if (iRes && iRes.ok) {
          const iData = (await iRes.json()) as { invites?: SquadInviteItem[] };
          setInvites(iData.invites ?? []);
        }
      } catch {
        setNotice('Could not connect to squad matchmaking service.');
      } finally {
        setSearching(false);
      }
    },
    [authToken, user?.id]
  );

  useEffect(() => {
    if (open && isOnline) {
      loadPlayersAndInvites(query);
    }
  }, [open, isOnline, loadPlayersAndInvites, query]);

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [open]);

  if (!open) return null;

  const mergedInvites: SquadInviteItem[] = [];
  const seenInv = new Set<string>();
  for (const inv of [...(liveInvites ?? []), ...invites]) {
    if (inv.expiresAtMs && inv.expiresAtMs <= nowMs) continue;
    if (seenInv.has(inv.id)) continue;
    seenInv.add(inv.id);
    mergedInvites.push(inv);
  }

  const copyMyId = () => {
    if (!user?.id) return;
    navigator.clipboard?.writeText(user.id).catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const copyRoomCode = () => {
    const code = (roomInput || roomCode || 'HIMACHAL-1').trim().toUpperCase();
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedRoom(true);
    setTimeout(() => setCopiedRoom(false), 1800);
  };

  const applyRoomCode = () => {
    const cleaned = roomInput
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24);
    const finalCode = cleaned || 'HIMACHAL-1';
    setRoomInput(finalCode);
    onChangeRoomCode?.(finalCode);
    setNotice(`Room Code set to ${finalCode}. Share it or invite friends to deploy together!`);
  };

  const handleInvite = async (target: PlayerSearchEntry) => {
    if (!authToken && !onSendLiveInvite) {
      setNotice('Sign in or continue as Guest first to send live squad invites.');
      return;
    }
    const cleanRoom = (roomCode || 'HIMACHAL-1').trim().toUpperCase();
    try {
      if (onSendLiveInvite) {
        const okLive = await onSendLiveInvite(target);
        if (okLive) {
          setInvitedExpiresAt((prev) => ({ ...prev, [target.id]: Date.now() + 10_000 }));
          setNotice(
            `Live 10s invite sent to ${target.name} (Room ${cleanRoom}). Their lobby popup is active!`
          );
          return;
        }
      }
      if (!authToken) {
        setNotice('Sign in or continue as Guest first to send live squad invites.');
        return;
      }
      const res = await fetch('/api/squad/invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          toUserId: target.id,
          roomCode: cleanRoom,
          matchMode,
        }),
      });
      if (res.ok) {
        setInvitedExpiresAt((prev) => ({ ...prev, [target.id]: Date.now() + 10_000 }));
        setNotice(`Squad invite sent to ${target.name} (Room ${cleanRoom}) for 10s.`);
      } else {
        const err = (await res.json()) as { error?: string };
        setNotice(err.error ?? 'Failed to send invite.');
      }
    } catch {
      setNotice('Network error sending squad invite.');
    }
  };

  const handleRespond = async (invite: SquadInviteItem, accept: boolean) => {
    if (onRespondLiveInvite) {
      onRespondLiveInvite(invite, accept);
      setInvites((prev) => prev.filter((i) => i.id !== invite.id));
      if (accept) {
        setNotice(`Joined ${invite.fromName}'s squad lobby!`);
      }
      return;
    }
    if (!authToken) return;
    try {
      const res = await fetch('/api/squad/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ inviteId: invite.id, accept }),
      });
      if (res.ok) {
        setInvites((prev) => prev.filter((i) => i.id !== invite.id));
        if (accept) {
          onAcceptInvite(invite.roomCode, invite.matchMode);
          setNotice(`Joined ${invite.fromName}'s squad room ${invite.roomCode}!`);
        }
      }
    } catch {
      setNotice('Could not respond to squad invite.');
    }
  };

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/90">
      <div className="hr-modal-panel flex max-h-[min(100%,680px)] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 desktop:px-4 desktop:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-amber-400 desktop:h-5 desktop:w-5" />
            <div className="min-w-0">
              <h2 className="truncate text-xs font-black uppercase tracking-wider wide:text-sm">
                Squad Finder &amp; Live Friend Rooms
              </h2>
              <div className="truncate text-[10px] font-bold text-slate-400">
                Share a Room Code, join live lobbies, or invite friends directly
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Own Player ID & Shared Room Code Banner */}
        <div className="shrink-0 space-y-1.5 border-b border-slate-800 bg-slate-950 px-3 py-2 text-xs desktop:space-y-2 desktop:px-4 desktop:py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Your Warrior ID: </span>
              <span className="break-all font-mono font-bold text-amber-300">{user?.id ?? 'Sign in to get ID'}</span>
            </div>
            {user?.id && (
              <button
                type="button"
                onClick={copyMyId}
                className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[10px] font-extrabold uppercase text-sky-300 hover:border-sky-400"
              >
                {copiedId ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copiedId ? 'Copied!' : 'Copy ID'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-slate-400">Room Code:</span>
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              placeholder="HIMACHAL-1"
              className="min-w-[120px] flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold uppercase text-emerald-300 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={applyRoomCode}
              className="rounded bg-amber-500 px-2.5 py-1 text-[10px] font-black uppercase text-slate-950 hover:bg-amber-400"
            >
              Set Room
            </button>
            <button
              type="button"
              onClick={copyRoomCode}
              className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[10px] font-extrabold uppercase text-amber-200 hover:border-amber-400"
            >
              {copiedRoom ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              {copiedRoom ? 'Copied!' : 'Copy Room'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="hr-scroll-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-3 desktop:space-y-4 desktop:p-4">
          {!isOnline && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-950/60 p-3 text-xs font-bold text-amber-200">
              <WifiOff className="h-4 w-4 shrink-0" />
              You are offline. Reconnect to search players or join friend squad rooms.
            </div>
          )}

          {notice && (
            <div className="rounded-lg border border-sky-500/50 bg-sky-950/60 px-3 py-2 text-xs font-bold text-sky-200">
              {notice}
            </div>
          )}

          {/* Incoming Squad Invites */}
          {mergedInvites.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                Incoming Squad Invitations ({mergedInvites.length})
              </div>
              {mergedInvites.map((inv) => {
                const remSec = inv.expiresAtMs
                  ? Math.max(1, Math.ceil((inv.expiresAtMs - nowMs) / 1000))
                  : null;
                return (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/50 bg-emerald-950/35 p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-black text-white">
                        <span className="truncate">{inv.fromName}</span>
                        {remSec !== null && (
                          <span className="shrink-0 rounded bg-amber-500/25 px-1.5 py-0.2 font-mono text-[9px] text-amber-300">
                            {remSec}s
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[10px] font-bold uppercase text-emerald-300">
                        Room: {inv.roomCode} · Mode: {inv.matchMode}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRespond(inv, true)}
                        className="shrink-0 whitespace-nowrap rounded bg-emerald-500 px-3 py-1 text-[10px] font-black uppercase text-slate-950 hover:bg-emerald-400"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(inv, false)}
                        className="shrink-0 whitespace-nowrap rounded border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-300"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Live Active Friend Rooms */}
          {liveRooms.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
                <Radio className="h-3.5 w-3.5 text-emerald-400" />
                Live Online Rooms ({liveRooms.length})
              </div>
              <div className="space-y-1.5">
                {liveRooms.map((rm) => (
                  <div
                    key={rm.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-black text-amber-300">{rm.id}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-black uppercase text-sky-300">
                          {rm.modeVariant === 'classic' ? `BR · ${rm.mode}` : rm.modeVariant.replace('_', ' ')}
                        </span>
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase text-emerald-300">
                          {rm.humanCount} Online · {rm.matchPhase}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-slate-400">
                        Host: {rm.hostName} · {rm.aliveCount} Active Actors
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (onJoinRoom) {
                          onJoinRoom(rm.id, rm.mode, rm.modeVariant);
                        } else {
                          onAcceptInvite(rm.id, rm.mode);
                        }
                      }}
                      className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-[10px] font-black uppercase text-slate-950 hover:bg-emerald-400"
                    >
                      <DoorOpen className="h-3 w-3" />
                      Join Room
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Search Bar */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by Name or Player ID..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => loadPlayersAndInvites(query)}
              disabled={!isOnline || searching}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-extrabold uppercase text-amber-300 hover:border-amber-400 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${searching ? 'animate-spin' : ''}`} />
              Find
            </button>
          </div>

          {/* Search Results */}
          <div className="space-y-1.5">
            {results.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-center text-xs text-slate-400">
                {searching
                  ? 'Searching Himachal warriors...'
                  : 'No matching players found. Share your Room Code or try another name/ID.'}
              </div>
            ) : (
              results.map((p) => {
                const exp = invitedExpiresAt[p.id] ?? 0;
                const remSec = Math.max(0, Math.ceil((exp - nowMs) / 1000));
                const sent = remSec > 0;
                return (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-extrabold text-white">{p.name}</span>
                        <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                          Lv.{p.level}
                        </span>
                        <span className="shrink-0 text-[10px] font-bold text-sky-300">{p.district}</span>
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                        ID: {p.id} · {p.wins} Wins · {p.kills} Kills
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={sent || !isOnline}
                      onClick={() => handleInvite(p)}
                      className={`flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg px-3 py-1.5 text-[10px] font-black uppercase ${
                        sent
                          ? 'border border-emerald-500/50 bg-emerald-950/60 text-emerald-300'
                          : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      }`}
                    >
                      {sent ? <Check className="h-3 w-3" /> : <UserPlus className="h-3 w-3" />}
                      {sent ? `Invited (${remSec}s)` : 'Invite'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
