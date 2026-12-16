import React, { useEffect, useState } from 'react';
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

function getReliefFallbackUri(variant: GameModeVariant, zone: HimachalDistrict): string {
  const accent =
    variant === 'tdm_warehouse'
      ? '#f59e0b'
      : variant === 'tdm_hangar'
      ? '#38bdf8'
      : variant === 'tdm_ruins'
      ? '#a3e635'
      : variant === 'training'
      ? '#34d399'
      : '#fbbf24';
  const title =
    variant === 'classic'
      ? `${zone} · HIMACHAL`
      : variant === 'tdm_warehouse'
      ? 'KANGRA FORT'
      : variant === 'tdm_hangar'
      ? 'SHIMLA HANGAR'
      : variant === 'tdm_ruins'
      ? 'SUJANPUR RUINS'
      : 'SOLANG RANGE';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 216"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs><rect width="384" height="216" fill="url(#g)"/><path d="M0 164 L78 108 L152 136 L236 82 L316 122 L384 94 L384 216 L0 216 Z" fill="#0b1322" opacity="0.85"/><path d="M0 184 L96 142 L188 162 L276 128 L384 154 L384 216 L0 216 Z" fill="${accent}" opacity="0.22"/><text x="192" y="118" fill="#f8fafc" font-family="sans-serif" font-size="14" font-weight="800" text-anchor="middle" letter-spacing="2">${title}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface ModeSelectModalProps {
  open: boolean;
  selectedModeVariant: GameModeVariant;
  selectedMode: MatchModeId;
  selectedZone: HimachalDistrict;
  isRanked: boolean;
  mapPreviewUrls?: Partial<Record<GameModeVariant, string>>;
  perspective: 'tpp' | 'fpp';
  offlineMode: boolean;
  roomCode: string;
  isOnline: boolean;
  onSelectVariant: (v: GameModeVariant) => void;
  onSelectMode: (m: MatchModeId) => void;
  onSelectZone: (z: HimachalDistrict) => void;
  onChangeRanked: (ranked: boolean) => void;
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
  isRanked,
  mapPreviewUrls,
  perspective,
  offlineMode,
  roomCode,
  isOnline,
  onSelectVariant,
  onSelectMode,
  onSelectZone,
  onChangeRanked,
  onChangePerspective,
  onToggleOfflineMode,
  onRoomCodeChange,
  onClose,
}) => {
  const [categoryTab, setCategoryTab] = useState<'ranked' | 'unranked' | 'arena'>(() =>
    selectedModeVariant === 'classic' ? (isRanked ? 'ranked' : 'unranked') : 'arena'
  );

  useEffect(() => {
    if (!open) return;
    setCategoryTab(selectedModeVariant === 'classic' ? (isRanked ? 'ranked' : 'unranked') : 'arena');
  }, [open, selectedModeVariant, isRanked]);

  if (!open) return null;

  const isClassic = selectedModeVariant === 'classic';
  const classicPreview = mapPreviewUrls?.classic ?? getReliefFallbackUri('classic', selectedZone);

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/90">
      <div className="hr-modal-panel flex max-h-[min(100%,680px)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 desktop:px-5 desktop:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-amber-400 desktop:h-5 desktop:w-5" />
            <div className="min-w-0">
              <h2 className="truncate text-xs font-black uppercase tracking-wider wide:text-sm desktop:text-base">
                Select Match Mode &amp; Map
              </h2>
              <div className="truncate text-[10px] font-bold text-slate-400">
                Himachal Pradesh (13 Sectors) · TDM 4v4 · Training Range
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

        {/* Mode Category Tabs */}
        <div className="hr-no-scrollbar flex shrink-0 flex-nowrap items-center justify-between gap-2 overflow-x-auto border-b border-slate-800 px-3 py-1.5 desktop:px-5 desktop:py-2.5">
          <div className="flex shrink-0 gap-1.5">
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
                  if (t.id === 'ranked') {
                    onSelectVariant('classic');
                    onChangeRanked(true);
                  } else if (t.id === 'unranked') {
                    onSelectVariant('classic');
                    onChangeRanked(false);
                  } else {
                    onChangeRanked(false);
                    if (selectedModeVariant === 'classic') onSelectVariant('tdm_warehouse');
                  }
                }}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-black uppercase desktop:px-3 desktop:py-1.5 desktop:text-xs ${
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
          <div className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-0.5 desktop:p-1">
            <Eye className="ml-1 h-3.5 w-3.5 shrink-0 text-sky-400" />
            {(['tpp', 'fpp'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangePerspective(p)}
                className={`shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-black uppercase desktop:px-2.5 desktop:py-1 desktop:text-[11px] ${
                  perspective === p ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="hr-scroll-thin grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 wide:grid-cols-12 desktop:gap-4 desktop:p-5">
          {/* Left: Map / Arena Cards */}
          <div className="min-w-0 space-y-2.5 wide:col-span-7 desktop:space-y-3">
            {categoryTab !== 'arena' ? (
              <>
                <div className="relative overflow-hidden rounded-xl border border-amber-400/70 bg-gradient-to-br from-slate-900 to-slate-950 shadow-lg">
                  <img
                    src={classicPreview}
                    alt={`${selectedZone} 3D Battleground Sector`}
                    referrerPolicy="no-referrer"
                    className="h-24 w-full object-cover desktop:h-36 compact:h-20"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />
                  <div className="relative -mt-16 flex items-end justify-between gap-2 px-3 pb-2.5 pt-4 desktop:-mt-20 desktop:gap-3 desktop:px-4 desktop:pb-3.5 desktop:pt-6">
                    <div className="min-w-0">
                      <div className="truncate text-[10px] font-bold text-amber-300 desktop:text-[11px]">
                        {categoryTab === 'ranked' ? 'Season Ranked' : 'Casual Match'} · 100 Players · 14 Min · 4×4 km
                      </div>
                      <h3 className="mt-0.5 truncate text-sm font-black uppercase text-white wide:text-base desktop:text-lg">
                        Himachal Pradesh (12 Districts)
                      </h3>
                      <p className="truncate text-[11px] text-slate-300 desktop:text-xs">
                        45s Warmup · 10s C-130 Boarding · Unarmed Drop &amp; Tactical Loot
                      </p>
                    </div>
                    <Check className="h-5 w-5 shrink-0 text-emerald-400" />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Preferred Drop State / Sector ({selectedZone})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 wide:grid-cols-3">
                    {HIMACHAL_DROP_ZONES.map((dz) => {
                      const active = selectedZone === dz.id;
                      return (
                        <button
                          key={dz.id}
                          type="button"
                          onClick={() => onSelectZone(dz.id)}
                          className={`min-w-0 rounded-lg border p-2 text-left transition ${
                            active
                              ? 'border-amber-400 bg-amber-500/15'
                              : 'border-slate-800 bg-slate-950/85 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs font-extrabold text-white">
                              {dz.id === 'LahaulSpiti' ? 'Lahaul-Spiti' : dz.id}
                            </span>
                            <span className="shrink-0 text-[9px] font-bold text-amber-300">{dz.tier}</span>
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
                  const thumb = mapPreviewUrls?.[v.id] ?? getReliefFallbackUri(v.id, selectedZone);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVariant(v.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/15 shadow-[0_0_16px_rgba(56,189,248,0.18)]'
                          : 'border-slate-700 bg-slate-950/85 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-gradient-to-br from-slate-800 to-slate-950 wide:h-16 wide:w-28 desktop:h-[70px] desktop:w-32">
                          <img
                            src={thumb}
                            alt={v.label}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                          <div className="absolute bottom-1 left-1.5 flex items-center gap-1 text-[9px] font-black uppercase text-amber-300">
                            {v.id === 'training' ? (
                              <Crosshair className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Swords className="h-3 w-3 text-sky-400" />
                            )}
                            <span>{v.badge}</span>
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black uppercase text-white">
                            {v.label}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">{v.description}</p>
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
          <div className="flex min-w-0 flex-col justify-between space-y-3 rounded-xl border border-slate-800 bg-slate-950/90 p-3 wide:col-span-5 desktop:space-y-4 desktop:p-3.5">
            <div className="space-y-3 desktop:space-y-4">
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
              className="w-full rounded-lg bg-amber-500 py-2.5 text-xs font-black uppercase tracking-widest text-slate-950 shadow-lg hover:bg-amber-400 desktop:py-3"
            >
              Confirm Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
