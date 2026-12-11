import React, { useState } from 'react';
import {
  Award,
  Crown,
  LogOut,
  PlusCircle,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  HIMACHAL_DROP_ZONES,
  RANK_TIERS,
  computeRankTier,
  type CrewInfo,
  type GameModeVariant,
  type LeaderboardEntry,
  type MatchModeId,
  type PlayerProfile,
} from '../shared/types.ts';
import { SquadSearchModal } from './SquadSearchModal.tsx';

interface SeasonModalProps {
  open: boolean;
  user: PlayerProfile | null;
  entries: LeaderboardEntry[];
  activeFilter: string;
  onFilterChange: (district: string) => void;
  onClose: () => void;
}

export const SeasonModal: React.FC<SeasonModalProps> = ({
  open,
  user,
  entries,
  activeFilter,
  onFilterChange,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<'season' | 'leaderboard'>('season');
  if (!open) return null;

  const rankPts = user?.rankPoints ?? 1200;
  const rankTier = computeRankTier(rankPts);
  const filters = ['All', ...HIMACHAL_DROP_ZONES.map((d) => d.id)];
  const winRate =
    user && user.matches > 0 ? Math.round((user.wins / user.matches) * 100) : 0;
  const kd =
    user && user.matches > 0 ? (user.kills / Math.max(1, user.matches)).toFixed(2) : '0.00';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4">
      <div className="hr-modal-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-400/40 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-300 sm:text-base">
                Cycle 1 Season 1 · Himachal Conqueror
              </h2>
              <div className="text-[10px] text-slate-400">
                12 Districts Ranked Progression · Tiers Bronze to Conqueror
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setSubTab('season')}
            className={`rounded-lg px-4 py-1.5 text-xs font-black uppercase ${
              subTab === 'season'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Season Tier &amp; Stats
          </button>
          <button
            type="button"
            onClick={() => setSubTab('leaderboard')}
            className={`rounded-lg px-4 py-1.5 text-xs font-black uppercase ${
              subTab === 'leaderboard'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Himachal Leaderboard
          </button>
        </div>

        <div className="hr-scroll-thin flex-1 overflow-y-auto p-4 sm:p-5">
          {subTab === 'season' ? (
            <div className="space-y-4">
              {/* Current Tier Banner */}
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-400/50 bg-slate-950/85 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-xl border-2 bg-slate-900"
                    style={{ borderColor: rankTier.colorHex }}
                  >
                    <Crown className="h-7 w-7" style={{ color: rankTier.colorHex }} />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Current Ranked Tier
                    </div>
                    <div
                      className="text-2xl font-black uppercase tracking-wider"
                      style={{ color: rankTier.colorHex }}
                    >
                      {rankTier.name}
                    </div>
                    <div className="font-mono text-xs text-sky-300">
                      {rankPts.toLocaleString()} Rank Points · {user?.district ?? 'Shimla'} Sector
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                    <div className="text-[9px] font-bold uppercase text-slate-400">Matches</div>
                    <div className="font-mono text-sm font-black text-white">
                      {user?.matches ?? 0}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                    <div className="text-[9px] font-bold uppercase text-slate-400">Wins</div>
                    <div className="font-mono text-sm font-black text-emerald-400">
                      {user?.wins ?? 0}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                    <div className="text-[9px] font-bold uppercase text-slate-400">Kills</div>
                    <div className="font-mono text-sm font-black text-rose-400">
                      {user?.kills ?? 0}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                    <div className="text-[9px] font-bold uppercase text-slate-400">K/D · WR</div>
                    <div className="font-mono text-xs font-black text-amber-300">
                      {kd} / {winRate}%
                    </div>
                  </div>
                </div>
              </div>

              {/* All 8 Season Tiers Ladder */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                  <Award className="h-4 w-4" />
                  Season Reward Tier Ladder
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {RANK_TIERS.map((t) => {
                    const reached = rankPts >= t.minScore;
                    const isCur = rankTier.name === t.name;
                    return (
                      <div
                        key={t.name}
                        className={`rounded-xl border p-3 ${
                          isCur
                            ? 'border-amber-400 bg-amber-500/15 shadow'
                            : reached
                            ? 'border-emerald-500/40 bg-emerald-950/20'
                            : 'border-slate-800 bg-slate-950/70 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="text-xs font-black uppercase"
                            style={{ color: t.colorHex }}
                          >
                            {t.name}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {t.minScore}+
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] text-slate-300">
                          {isCur
                            ? 'Active Tier'
                            : reached
                            ? 'Completed'
                            : `${t.minScore - rankPts} pts needed`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {filters.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onFilterChange(f)}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                      activeFilter === f
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {f === 'All' ? 'All Himachal' : f}
                  </button>
                ))}
              </div>

              {entries.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  No matches recorded for this region yet. Drop into Himachal to claim Rank #1!
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2">Warrior</th>
                      <th className="py-2">District</th>
                      <th className="py-2 text-right">Wins</th>
                      <th className="py-2 text-right">Kills</th>
                      <th className="py-2 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((e, idx) => {
                      const rt = computeRankTier(e.score);
                      return (
                        <tr
                          key={e.id}
                          className="border-b border-slate-800/60 hover:bg-slate-800/40"
                        >
                          <td className="py-2.5 pr-2 font-mono font-bold text-amber-400">
                            #{idx + 1}
                          </td>
                          <td className="py-2.5 font-semibold text-white">
                            <span>{e.name}</span>
                            <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                              Lv.{e.level ?? 1}
                            </span>
                            <span
                              className="ml-1.5 rounded border border-white/10 bg-slate-950 px-1.5 py-0.5 text-[9px] font-black uppercase"
                              style={{ color: rt.colorHex }}
                            >
                              {rt.name}
                            </span>
                          </td>
                          <td className="py-2.5 text-sky-300">{e.district}</td>
                          <td className="py-2.5 text-right font-mono tabular-nums text-emerald-400">
                            {e.wins}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">{e.kills}</td>
                          <td className="py-2.5 text-right font-mono font-bold tabular-nums text-amber-300">
                            {e.score}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const FEATURED_CREWS: Array<{
  id: string;
  name: string;
  tag: string;
  emblemHex: string;
  motto: string;
  membersCount: number;
  points: number;
}> = [
  {
    id: 'crew_shimla',
    name: 'Shimla Snow Panthers',
    tag: 'SML',
    emblemHex: '#f59e0b',
    motto: 'Rule the Ridge, Hold Mall Road',
    membersCount: 18,
    points: 14200,
  },
  {
    id: 'crew_manali',
    name: 'Manali Solang Raiders',
    tag: 'MNL',
    emblemHex: '#38bdf8',
    motto: 'High-Altitude Precision Squads',
    membersCount: 15,
    points: 12650,
  },
  {
    id: 'crew_kangra',
    name: 'Kangra Dhauladhar Falcons',
    tag: 'KNG',
    emblemHex: '#10b981',
    motto: 'Fast Drop, Clean Finish',
    membersCount: 22,
    points: 15900,
  },
  {
    id: 'crew_spiti',
    name: 'Spiti Glacier Ghosts',
    tag: 'SPT',
    emblemHex: '#a855f7',
    motto: 'Silent Snipers of Keylong',
    membersCount: 12,
    points: 11100,
  },
];

interface CrewModalProps {
  open: boolean;
  user: PlayerProfile | null;
  authToken: string | null;
  isOnline: boolean;
  roomCode: string;
  matchMode: MatchModeId;
  onUpdateUser: (nextUser: PlayerProfile) => void;
  onChangeRoomCode?: (roomCode: string) => void;
  onJoinRoom?: (
    roomCode: string,
    matchMode?: MatchModeId,
    modeVariant?: GameModeVariant
  ) => void;
  onAcceptInvite: (roomCode: string, matchMode: MatchModeId) => void;
  onClose: () => void;
}

export const CrewModal: React.FC<CrewModalProps> = ({
  open,
  user,
  authToken,
  isOnline,
  roomCode,
  matchMode,
  onUpdateUser,
  onChangeRoomCode,
  onJoinRoom,
  onAcceptInvite,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<'crew' | 'squad'>('crew');
  const [crewName, setCrewName] = useState('Pahadi Legends');
  const [crewTag, setCrewTag] = useState('HPL');
  const [crewMotto, setCrewMotto] = useState('Winner Winner Pahadi Dinner!');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  if (subTab === 'squad') {
    return (
      <SquadSearchModal
        open={true}
        user={user}
        authToken={authToken}
        isOnline={isOnline}
        roomCode={roomCode}
        matchMode={matchMode}
        onChangeRoomCode={onChangeRoomCode}
        onJoinRoom={onJoinRoom}
        onAcceptInvite={onAcceptInvite}
        onClose={onClose}
      />
    );
  }

  const crew = user?.crew;

  const runCrewAction = async (
    action: 'create' | 'join' | 'leave',
    payload?: { name?: string; tag?: string; motto?: string; emblemColor?: string; crewId?: string; district?: PlayerProfile['district'] }
  ) => {
    setBusy(true);
    setErr(null);

    if (!authToken || !navigator.onLine || !user) {
      if (user) {
        if (action === 'leave') {
          onUpdateUser({ ...user, crew: null });
        } else {
          const nextCrew: CrewInfo = {
            id: payload?.crewId ?? `crew_${Date.now()}`,
            name: payload?.name ?? crewName,
            tag: (payload?.tag ?? crewTag).toUpperCase().slice(0, 4),
            district: payload?.district ?? user.district,
            emblemColor: payload?.emblemColor ?? '#f59e0b',
            motto: payload?.motto ?? crewMotto,
            level: 1,
            points: 1200,
            members: [
              {
                id: user.id,
                name: user.name,
                role: action === 'create' ? 'Leader' : 'Warrior',
                district: user.district,
                level: user.level,
                kills: user.kills,
              },
            ],
          };
          onUpdateUser({ ...user, crew: nextCrew });
        }
      }
      setBusy(false);
      return;
    }

    try {
      const resp = await fetch('/api/crew/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action, payload }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErr(data.error ?? 'Crew update failed.');
      } else if (data.user) {
        onUpdateUser(data.user);
      }
    } catch {
      setErr('Network unavailable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4">
      <div className="hr-modal-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-400/40 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-300 sm:text-base">
                Himachal Clan &amp; Crew Headquarters
              </h2>
              <div className="text-[10px] text-slate-400">
                Create or join a regional Crew, share Clan Tag &amp; organize Squad Rooms
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setSubTab('crew')}
            className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-black uppercase text-slate-950"
          >
            Crew / Clan
          </button>
          <button
            type="button"
            onClick={() => setSubTab('squad')}
            className="rounded-lg bg-slate-800 px-4 py-1.5 text-xs font-black uppercase text-slate-300 hover:text-white"
          >
            Squad Finder &amp; Live Rooms
          </button>
        </div>

        <div className="hr-scroll-thin flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {err && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {err}
            </div>
          )}

          {crew ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-slate-950/85 p-4">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-xl border-2 font-black text-white shadow-lg"
                    style={{ borderColor: crew.emblemColor, backgroundColor: '#0f172a' }}
                  >
                    [{crew.tag}]
                  </div>
                  <div>
                    <div className="text-lg font-black text-white">{crew.name}</div>
                    <div className="text-xs text-amber-300">
                      Crew Lv.{crew.level} · {crew.points.toLocaleString()} Clan Points
                    </div>
                    <div className="text-[11px] text-slate-400">{crew.motto}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runCrewAction('leave')}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-950/50 px-3 py-2 text-xs font-black uppercase text-rose-300 hover:bg-rose-900"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Leave Crew
                </button>
              </div>

              <div>
                <div className="mb-2 text-xs font-black uppercase tracking-wider text-amber-300">
                  Crew Members ({crew.members.length})
                </div>
                <div className="space-y-1.5">
                  {crew.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-amber-400" />
                        <span className="font-bold text-white">{m.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sky-300">
                          {m.role}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-300">
                        Lv.{m.level} · {m.kills} Kills
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-950/80 p-4">
                <div className="flex items-center gap-2 text-sm font-black uppercase text-amber-300">
                  <PlusCircle className="h-4 w-4" />
                  Create Your Crew
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400">
                    Crew Name
                  </label>
                  <input
                    type="text"
                    maxLength={22}
                    value={crewName}
                    onChange={(e) => setCrewName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400">
                      Tag (2–4)
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={crewTag}
                      onChange={(e) => setCrewTag(e.target.value.toUpperCase())}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-black uppercase text-amber-300 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-slate-400">
                      Crew Motto
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={crewMotto}
                      onChange={(e) => setCrewMotto(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || crewName.trim().length < 3 || crewTag.trim().length < 2}
                  onClick={() =>
                    runCrewAction('create', {
                      name: crewName.trim(),
                      tag: crewTag.trim(),
                      motto: crewMotto.trim(),
                    })
                  }
                  className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {busy ? 'Creating...' : 'Create Crew'}
                </button>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-700 bg-slate-950/80 p-4">
                <div className="text-sm font-black uppercase text-sky-300">
                  Featured Himachal Crews
                </div>
                {FEATURED_CREWS.map((fc) => (
                  <div
                    key={fc.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/90 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono text-[10px] font-black text-white"
                        style={{ borderColor: fc.emblemHex }}
                      >
                        {fc.tag}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-white">{fc.name}</div>
                        <div className="truncate text-[9.5px] text-slate-400">
                          {fc.membersCount} Members · {fc.points.toLocaleString()} Pts
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runCrewAction('join', {
                          crewId: fc.id,
                          name: fc.name,
                          tag: fc.tag,
                          emblemColor: fc.emblemHex,
                          motto: fc.motto,
                        })
                      }
                      className="shrink-0 rounded-lg bg-sky-500 px-3 py-1.5 text-[10px] font-black uppercase text-slate-950 hover:bg-sky-400"
                    >
                      Join
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
