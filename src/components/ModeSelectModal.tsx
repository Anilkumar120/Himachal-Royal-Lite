import React, { useState } from 'react';
import {
  Check,
  Crosshair,
  Eye,
  MapPin,
  Shield,
  Swords,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  GAME_MODE_VARIANTS,
  HIMACHAL_DROP_ZONES,
  MATCH_MODES,
  type GameModeVariant,
  type HimachalDistrict,
  type MatchModeId,
} from '../shared/types.ts';

interface ModeSelectModalProps {
  open: boolean;
  selectedModeVariant: GameModeVariant;
  selectedMode: MatchModeId;
  selectedZone: HimachalDistrict;
  perspective: 'tpp' | 'fpp';
  offlineMode: boolean;
  roomCode: string;
  isOnline: boolean;
  onSelectVariant: (v: GameModeVariant) => void;
  onSelectMode: (m: MatchModeId) => void;
  onSelectZone: (z: HimachalDistrict) => void;
  onChangePerspective: (p: 'tpp' | 'fpp') => void;
  onToggleOfflineMode: (offline: boolean) => void;
  onRoomCodeChange: (code: string) => void;
  onClose: () => void;
}

export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  open,
  selectedModeVariant,
  selectedMode,
  selectedZone,
  perspective,
  offlineMode,
  roomCode,
  isOnline,
  onSelectVariant,
  onSelectMode,
  onSelectZone,
  onChangePerspective,
  onToggleOfflineMode,
  onRoomCodeChange,
  onClose,
}) => {
  const [categoryTab, setCategoryTab] = useState<'ranked' | 'unranked' | 'arena'>(() =>
    selectedModeVariant === 'classic' ? 'ranked' : 'arena'
  );

  if (!open) return null;

  const isClassic = selectedModeVariant === 'classic';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-3 sm:p-5">
      <div className="hr-modal-panel flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider sm:text-base">
                Select Match Mode &amp; Map
              </h2>
              <div className="text-[10px] font-bold uppercase text-slate-400">
                Himachal Pradesh (13 States) · TDM 4v4 · Training Range
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Category Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5 sm:px-5">
          <div className="flex gap-1.5">
            {(
              [
                { id: 'ranked', label: 'Ranked BR' },
                { id: 'unranked', label: 'Unranked BR' },
                { id: 'arena', label: 'TDM / Training' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setCategoryTab(t.id);
                  if (t.id !== 'arena') onSelectVariant('classic');
                  else if (selectedModeVariant === 'classic') onSelectVariant('tdm_warehouse');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-black uppercase ${
                  categoryTab === t.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TPP / FPP Perspective Toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-1">
            <Eye className="ml-1 h-3.5 w-3.5 text-sky-400" />
            {(['tpp', 'fpp'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangePerspective(p)}
                className={`rounded px-2.5 py-1 text-[11px] font-black uppercase ${
                  perspective === p ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="hr-scroll-thin grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:p-5 md:grid-cols-12">
          {/* Left: Map / Arena Cards */}
          <div className="space-y-3 md:col-span-7">
            {categoryTab !== 'arena' ? (
              <>
                <div className="rounded-xl border border-amber-400/60 bg-slate-950/90 p-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-black uppercase text-amber-300">
                        {categoryTab === 'ranked' ? 'Season Ranked' : 'Casual Match'} · 100 Players · 10 Min
                      </span>
                      <h3 className="mt-1.5 text-base font-black uppercase text-white">
                        Map: Himachal Pradesh (13 Districts)
                      </h3>
                      <p className="text-xs text-slate-400">
                        45s Warmup → 10s C-130 Boarding → 1,400m Plane Flight → Unarmed Drop &amp; Loot
                      </p>
                    </div>
                    <Check className="h-5 w-5 shrink-0 text-emerald-400" />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Preferred Drop State / Sector ({selectedZone})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {HIMACHAL_DROP_ZONES.map((dz) => {
                      const active = selectedZone === dz.id;
                      return (
                        <button
                          key={dz.id}
                          type="button"
                          onClick={() => onSelectZone(dz.id)}
                          className={`rounded-lg border p-2 text-left transition ${
                            active
                              ? 'border-amber-400 bg-amber-500/15'
                              : 'border-slate-800 bg-slate-950/85 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-white">
                              {dz.id === 'LahaulSpiti' ? 'Lahaul-Spiti' : dz.id}
                            </span>
                            <span className="text-[9px] font-bold text-amber-300">{dz.tier}</span>
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-slate-400">
                            {dz.elevationLabel} · {dz.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                {GAME_MODE_VARIANTS.filter((v) => v.id !== 'classic').map((v) => {
                  const active = selectedModeVariant === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVariant(v.id)}
                      className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/15'
                          : 'border-slate-700 bg-slate-950/85 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {v.id === 'training' ? (
                          <Crosshair className="mt-0.5 h-5 w-5 text-emerald-400" />
                        ) : (
                          <Swords className="mt-0.5 h-5 w-5 text-sky-400" />
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black uppercase text-white">{v.label}</span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                              {v.badge}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-400">{v.description}</p>
                        </div>
                      </div>
                      {active && <Check className="h-5 w-5 shrink-0 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Squad Size + Connection Mode + Room Code */}
          <div className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 md:col-span-5">
            <div className="space-y-4">
              {isClassic && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
                    <Users className="h-3.5 w-3.5" />
                    Team / Squad Size
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MATCH_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMode(m.id)}
                        className={`rounded-lg border px-2.5 py-2 text-left transition ${
                          selectedMode === m.id
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-xs font-black uppercase">{m.shortLabel}</div>
                        <div className="text-[10px] text-slate-400">
                          {m.playerTeamSize}P vs {m.enemyTeamSize}P
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400">
                  <Shield className="h-3.5 w-3.5 text-sky-400" />
                  Server / Offline Matchmaking
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => onToggleOfflineMode(false)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-extrabold uppercase ${
                      !offlineMode && isOnline
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-slate-800 bg-slate-900 text-slate-400'
                    }`}
                  >
                    <Wifi className="h-3.5 w-3.5" />
                    Online
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleOfflineMode(true)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-extrabold uppercase ${
                      offlineMode || !isOnline
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-800 bg-slate-900 text-slate-400'
                    }`}
                  >
                    <WifiOff className="h-3.5 w-3.5" />
                    Offline Bots
                  </button>
                </div>
              </div>

              {!offlineMode && isOnline && (
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Squad / Room Code
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={roomCode}
                    onChange={(e) => onRoomCodeChange(e.target.value.toUpperCase())}
                    placeholder="HIMACHAL-1"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-amber-500 py-3 text-xs font-black uppercase tracking-widest text-slate-950 shadow-lg hover:bg-amber-400"
            >
              Confirm Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
