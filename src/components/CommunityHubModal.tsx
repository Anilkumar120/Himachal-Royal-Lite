import React, { useState } from 'react';
import { Award, CheckCircle2, Shield, Swords, Users, X } from 'lucide-react';
import {
  computeRankTier,
  RANK_TIERS,
  type ClanInfo,
  type FriendEntry,
  type MissionItem,
  type PlayerProfile,
} from '../shared/types.ts';

interface CommunityHubModalProps {
  open: boolean;
  user: PlayerProfile | null;
  missions: MissionItem[];
  onClaimMission: (missionId: string) => void;
  onStartCustomRoom: (preset: 'turbo_zone' | 'sniper_only' | 'tdm_40') => void;
  onClose: () => void;
}

const SAMPLE_FRIENDS: FriendEntry[] = [
  { id: 'fr_1', name: 'ShimlaSniper', district: 'Shimla', level: 42, status: 'online' },
  { id: 'fr_2', name: 'ManaliYeti', district: 'Manali', level: 29, status: 'in_match' },
  { id: 'fr_3', name: 'KangraSher', district: 'Kangra', level: 55, status: 'online' },
  { id: 'fr_4', name: 'SpitiRider', district: 'LahaulSpiti', level: 18, status: 'offline' },
];

const HIMACHAL_CLANS: ClanInfo[] = [
  { id: 'cl_1', name: 'DevBhoomi Commandos', tag: 'DBC', district: 'Shimla', level: 7, membersCount: 38, motto: 'Zero retreat above 2,200m.' },
  { id: 'cl_2', name: 'Beas Valley Raiders', tag: 'BVR', district: 'Manali', level: 6, membersCount: 31, motto: 'Snowstorm precision & squad revives.' },
  { id: 'cl_3', name: 'Kangra Fort Guardians', tag: 'KFG', district: 'Kangra', level: 5, membersCount: 27, motto: 'Hold every stone rampart.' },
];

export const CommunityHubModal: React.FC<CommunityHubModalProps> = ({
  open,
  user,
  missions,
  onClaimMission,
  onStartCustomRoom,
  onClose,
}) => {
  const [tab, setTab] = useState<'rank' | 'missions' | 'clan' | 'friends' | 'wow'>('rank');
  const [joinedClanId, setJoinedClanId] = useState<string>('cl_1');
  const [invitedIds, setInvitedIds] = useState<string[]>([]);

  if (!open) return null;

  const score = (user?.wins ?? 0) * 180 + (user?.kills ?? 0) * 28 + (user?.matches ?? 0) * 25;
  const rank = computeRankTier(score);
  const kd = user && user.matches > 0 ? (user.kills / Math.max(1, user.matches)).toFixed(2) : '0.00';
  const winPct = user && user.matches > 0 ? Math.round((user.wins / user.matches) * 100) : 0;

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/88">
      <div className="hr-modal-panel flex max-h-[min(100%,680px)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#101720] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-[#0b1017] px-3 py-2 desktop:px-4 desktop:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Award className="h-4 w-4 shrink-0 text-[#e5a93c] desktop:h-5 desktop:w-5" />
            <h2 className="truncate text-xs font-black uppercase tracking-wider text-white wide:text-sm desktop:text-base">
              Himachal Community Hub · Rank, Missions &amp; Clan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close Community Hub"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Pills */}
        <div className="hr-no-scrollbar flex shrink-0 flex-nowrap gap-1.5 overflow-x-auto border-b border-slate-800 bg-[#141c26] px-3 py-1.5 desktop:px-4 desktop:py-2">
          {(
            [
              { id: 'rank', label: 'Career & Rank' },
              { id: 'missions', label: 'Daily Missions' },
              { id: 'clan', label: 'Clan / Crew' },
              { id: 'friends', label: 'Friends' },
              { id: 'wow', label: 'Custom Room / WOW' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-black uppercase desktop:px-3 desktop:py-1.5 desktop:text-xs ${
                tab === t.id ? 'bg-[#e5a93c] text-slate-950' : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="hr-scroll-thin min-h-0 flex-1 overflow-y-auto p-3 desktop:p-4">
          {tab === 'rank' && (
            <div className="space-y-3 desktop:space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#151e29] p-3 desktop:gap-4 desktop:p-4">
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase text-slate-400">Season Standing</div>
                  <div className="text-xl font-black uppercase desktop:text-2xl" style={{ color: rank.colorHex }}>
                    {rank.name} Tier
                  </div>
                  <div className="text-xs text-slate-300">
                    {user ? `${user.name} · District: ${user.district} · Level ${user.level}/100` : 'Register to track career rank'}
                  </div>
                </div>
                <div className="grid w-full grid-cols-3 gap-2 text-center wide:w-auto desktop:gap-4">
                  <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 desktop:px-4 desktop:py-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Rating</div>
                    <div className="font-mono text-base font-black text-amber-300 desktop:text-lg">{score}</div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 desktop:px-4 desktop:py-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">K/D Ratio</div>
                    <div className="font-mono text-base font-black text-emerald-400 desktop:text-lg">{kd}</div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 desktop:px-4 desktop:py-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Win Rate</div>
                    <div className="font-mono text-base font-black text-sky-300 desktop:text-lg">{winPct}%</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 wide:grid-cols-4">
                {RANK_TIERS.map((tier) => {
                  const unlocked = score >= tier.minScore;
                  return (
                    <div
                      key={tier.name}
                      className={`rounded-lg border p-3 ${
                        unlocked
                          ? 'border-amber-500/50 bg-[#151e29]'
                          : 'border-slate-800 bg-slate-950/60 opacity-60'
                      }`}
                    >
                      <div className="text-xs font-black uppercase" style={{ color: tier.colorHex }}>
                        {tier.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">{tier.minScore}+ pts</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'missions' && (
            <div className="space-y-2.5">
              {missions.map((m) => {
                const ready = m.progress >= m.target && !m.claimed;
                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#151e29] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-black uppercase text-sky-300">
                          {m.cadence}
                        </span>
                        <span className="text-xs font-bold text-white">{m.title}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        Progress: {Math.min(m.progress, m.target)}/{m.target} · Reward: +{m.rewardCoins} Coins &amp; +{m.rewardXp} XP
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimMission(m.id)}
                      className={`flex shrink-0 whitespace-nowrap items-center gap-1 rounded px-3 py-1.5 text-xs font-black uppercase ${
                        m.claimed
                          ? 'bg-slate-800 text-slate-500'
                          : ready
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          : 'border border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {m.claimed ? 'Claimed' : ready ? 'Claim Reward' : 'In Progress'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'clan' && (
            <div className="space-y-2.5">
              {HIMACHAL_CLANS.map((c) => {
                const isMember = joinedClanId === c.id;
                return (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#151e29] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Shield className="h-4 w-4 shrink-0 text-amber-400" />
                        <span className="shrink-0 font-mono text-xs font-black text-amber-300">[{c.tag}]</span>
                        <span className="truncate text-sm font-black text-white">{c.name}</span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {c.district} · Clan Lv.{c.level} · {c.membersCount}/50 Members · {c.motto}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setJoinedClanId(c.id)}
                      className={`shrink-0 whitespace-nowrap rounded px-3 py-1.5 text-xs font-black uppercase ${
                        isMember
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/60'
                          : 'bg-[#e5a93c] text-slate-950'
                      }`}
                    >
                      {isMember ? 'Joined' : 'Join Clan'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'friends' && (
            <div className="space-y-2">
              {SAMPLE_FRIENDS.map((f) => {
                const invited = invitedIds.includes(f.id);
                return (
                  <div
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#151e29] p-3"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Users className="h-4 w-4 shrink-0 text-sky-400" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">
                          {f.name} <span className="text-slate-400">· Lv.{f.level}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {f.district} ·{' '}
                          <span
                            className={
                              f.status === 'online'
                                ? 'text-emerald-400'
                                : f.status === 'in_match'
                                ? 'text-amber-300'
                                : 'text-slate-500'
                            }
                          >
                            {f.status.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={invited || f.status === 'offline'}
                      onClick={() => setInvitedIds((prev) => [...prev, f.id])}
                      className={`shrink-0 whitespace-nowrap rounded px-3 py-1 text-xs font-black uppercase ${
                        invited
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : f.status === 'offline'
                          ? 'bg-slate-800 text-slate-500'
                          : 'bg-[#bae6fd] text-slate-950'
                      }`}
                    >
                      {invited ? 'Squad Invited' : 'Invite'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'wow' && (
            <div className="grid gap-3 wide:grid-cols-3">
              {(
                [
                  {
                    id: 'tdm_40',
                    title: '4v4 Kangra TDM Room',
                    desc: 'Instant Arena 4v4 Warehouse match with fast respawns & slide.',
                  },
                  {
                    id: 'sniper_only',
                    title: 'Shimla Sniper Training',
                    desc: 'Test Kar98k & AWM 8x scopes on moving snow targets.',
                  },
                  {
                    id: 'turbo_zone',
                    title: 'Classic BR Himachal',
                    desc: 'Drop straight into 100-player Himachal Pradesh C-130 combat.',
                  },
                ] as const
              ).map((preset) => (
                <div
                  key={preset.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-800 bg-[#151e29] p-4"
                >
                  <div>
                    <Swords className="h-5 w-5 text-amber-400" />
                    <div className="mt-2 text-sm font-black text-white">{preset.title}</div>
                    <p className="mt-1 text-xs text-slate-400">{preset.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartCustomRoom(preset.id);
                    }}
                    className="mt-4 rounded bg-[#e5a93c] py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
                  >
                    Launch Preset
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
