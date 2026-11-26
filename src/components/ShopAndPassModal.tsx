import React, { useMemo, useState } from 'react';
import { Crown, Gift, Sparkles, ShieldCheck, Star, Trophy, X } from 'lucide-react';
import {
  ALL_SKIN_CATALOG,
  CLASSIC_CRATE_COST,
  DEFAULT_EQUIPPED_SKINS,
  getLevelMilestoneReward,
  getMatchTierForLevel,
  MAX_LEVEL,
  PREMIUM_CRATE_COST,
  ROYAL_PASS_COST,
  SKIN_CATEGORY_LABELS,
  SPIN_UNIT_COST,
  type EquippedSkins,
  type PlayerProfile,
  type SkinCategory,
  type SkinItem,
} from '../shared/types.ts';

interface ShopAndPassModalProps {
  user: PlayerProfile;
  authToken: string | null;
  onUpdateUser: (nextUser: PlayerProfile) => void;
  onEquipSlotSkin: (category: SkinCategory, skinId: string) => void;
  onClose: () => void;
}

type ShopTab = 'level_path' | 'royal_pass' | 'crates' | 'spin';

export const ShopAndPassModal: React.FC<ShopAndPassModalProps> = ({
  user,
  authToken,
  onUpdateUser,
  onEquipSlotSkin,
  onClose,
}) => {
  const [tab, setTab] = useState<ShopTab>('level_path');
  const [spinCount, setSpinCount] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [crateResult, setCrateResult] = useState<{ skin: SkinItem; bonusCoins: number } | null>(null);
  const [spinResults, setSpinResults] = useState<
    Array<{ kind: 'skin' | 'coins'; skin?: SkinItem; coins?: number }>
  >([]);

  const unlockedSet = useMemo(() => new Set(user.unlockedSkins ?? []), [user.unlockedSkins]);
  const tier = getMatchTierForLevel(user.level);
  const xpPct = Math.min(
    100,
    Math.round(((user.xpIntoLevel ?? 0) / Math.max(1, user.xpForNextLevel ?? 500)) * 100)
  );

  const milestones = useMemo(
    () => Array.from({ length: MAX_LEVEL }, (_, i) => getLevelMilestoneReward(i + 1)),
    []
  );

  const handleBuyRoyalPass = async () => {
    if (!authToken) {
      setErrorMsg('Register or sign in first so your Royal Pass & Coins save.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/shop/buy-pass', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error ?? 'Could not unlock Royal Pass.');
      } else if (data.user) {
        onUpdateUser(data.user);
      }
    } catch {
      setErrorMsg('Network unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenCrate = async (crateType: 'classic' | 'premium') => {
    if (!authToken) {
      setErrorMsg('Register or sign in first to open crates.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setCrateResult(null);
    try {
      const resp = await fetch('/api/shop/open-crate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ crateType }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error ?? 'Crate opening failed.');
      } else {
        if (data.user) onUpdateUser(data.user);
        if (data.reward) {
          setCrateResult({ skin: data.reward, bonusCoins: data.bonusCoins ?? 0 });
        }
      }
    } catch {
      setErrorMsg('Network unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const handleSpin = async () => {
    if (!authToken) {
      setErrorMsg('Register or sign in first to spin.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setSpinResults([]);
    try {
      const resp = await fetch('/api/shop/spin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ count: spinCount }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error ?? 'Spin failed.');
      } else {
        if (data.user) onUpdateUser(data.user);
        if (Array.isArray(data.results)) setSpinResults(data.results);
      }
    } catch {
      setErrorMsg('Network unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const renderSkinName = (id?: string) => {
    if (!id) return null;
    const item = ALL_SKIN_CATALOG.find((s) => s.id === id);
    if (!item) return null;
    return (
      <div className="mt-1 flex items-center gap-1.5 text-[11px]">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full border border-white/30"
          style={{ backgroundColor: item.cssColor }}
        />
        <span className="truncate font-semibold text-white">{item.name}</span>
        <span className="text-[10px] text-amber-300">({SKIN_CATEGORY_LABELS[item.category]})</span>
      </div>
    );
  };

  const equipped: EquippedSkins = user.equippedSkins ?? DEFAULT_EQUIPPED_SKINS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2 sm:p-4">
      <div className="hr-modal-panel rounded-2xl border border-amber-500/40 bg-slate-900 p-4 sm:p-6 text-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg sm:text-xl font-black uppercase tracking-wider text-amber-400">
              <Crown className="h-5 w-5" />
              Royal Pass, Crates &amp; Level 1–100
            </h2>
            <p className="text-xs text-slate-400">
              100% Free-to-Play · Earn Coins &amp; XP in matches · Match Tier:{' '}
              <span className="font-bold text-emerald-300">{tier.name}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300">
              Lv.{user.level}/{MAX_LEVEL} · {user.coins.toLocaleString()} Coins
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* XP Bar */}
        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>
              Level {user.level} <span className="text-slate-500">({user.name})</span>
            </span>
            <span className="text-amber-300">
              {user.level >= MAX_LEVEL
                ? 'MAX LEVEL 100 CONQUEROR'
                : `${user.xpIntoLevel} / ${user.xpForNextLevel} XP (${xpPct}%)`}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-amber-500 transition-all"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            onClick={() => setTab('level_path')}
            className={`rounded-lg py-2 px-2 text-xs font-bold uppercase ${
              tab === 'level_path'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Level 1–100 Path
          </button>
          <button
            onClick={() => setTab('royal_pass')}
            className={`rounded-lg py-2 px-2 text-xs font-bold uppercase ${
              tab === 'royal_pass'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Royal Pass
          </button>
          <button
            onClick={() => setTab('crates')}
            className={`rounded-lg py-2 px-2 text-xs font-bold uppercase ${
              tab === 'crates'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Classic &amp; Premium Crates
          </button>
          <button
            onClick={() => setTab('spin')}
            className={`rounded-lg py-2 px-2 text-xs font-bold uppercase ${
              tab === 'spin'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Spin 1x–10x
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {/* TAB 1: LEVEL 1-100 PROGRESSION PATH */}
        {tab === 'level_path' && (
          <div className="mt-3 space-y-2 max-h-[48vh] overflow-y-auto pr-1 hr-scroll-thin">
            {milestones.map((m) => {
              const reached = user.level >= m.level;
              const isImportant = m.level === 1 || m.level % 5 === 0 || Boolean(m.skinId || m.passSkinId);
              if (!isImportant && Math.abs(m.level - user.level) > 3) return null;
              return (
                <div
                  key={m.level}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border p-2.5 ${
                    reached
                      ? 'border-emerald-500/40 bg-emerald-950/25'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-12 items-center justify-center rounded-lg text-xs font-black ${
                        reached ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Lv.{m.level}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-amber-300">
                        +{m.coins} Coins {user.royalPassUnlocked ? `(+${m.passBonusCoins} Royal Bonus)` : ''}
                      </div>
                      {renderSkinName(m.skinId)}
                      {m.passSkinId && (
                        <div className="text-[10px] font-bold text-fuchsia-300">
                          Royal Pass Skin:
                          {renderSkinName(m.passSkinId)}
                        </div>
                      )}
                    </div>
                  </div>
                  <span
                    className={`self-start sm:self-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      reached ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {reached ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: ROYAL PASS (COIN PURCHASE) */}
        {tab === 'royal_pass' && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-amber-500/40 bg-slate-950/80 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-base font-black text-amber-300 flex items-center gap-2">
                    <Trophy className="h-5 w-5" />
                    Himachal Elite Royal Pass
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    Unlock with earned in-game Coins ({ROYAL_PASS_COST.toLocaleString()} Coins). Grants extra bonus coins on every level up, immediate Kullu Royal Shera &amp; Phoenix Parachute perks at milestone levels, and zero real-money cost.
                  </p>
                </div>
                {user.royalPassUnlocked ? (
                  <div className="flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-4 py-2 text-xs font-black text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    ACTIVE
                  </div>
                ) : (
                  <button
                    disabled={busy || user.coins < ROYAL_PASS_COST}
                    onClick={handleBuyRoyalPass}
                    className="rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-400 disabled:opacity-45"
                  >
                    {busy ? 'Unlocking...' : `Unlock (${ROYAL_PASS_COST} Coins)`}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ALL_SKIN_CATALOG.filter((s) => s.unlockSource === 'pass').map((skin) => {
                const owned = unlockedSet.has(skin.id);
                const isEq = equipped[skin.category] === skin.id;
                return (
                  <div key={skin.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-4 w-4 rounded-full border border-white/30"
                        style={{ backgroundColor: skin.cssColor }}
                      />
                      <span className="text-xs font-bold text-white">{skin.name}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {SKIN_CATEGORY_LABELS[skin.category]} · Unlock Lv.{skin.unlockLevel ?? 1}
                    </div>
                    {owned && (
                      <button
                        onClick={() => onEquipSlotSkin(skin.category, skin.id)}
                        className={`mt-2 w-full rounded-lg py-1 text-[11px] font-bold uppercase ${
                          isEq ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-amber-300'
                        }`}
                      >
                        {isEq ? 'Equipped' : 'Equip'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: CLASSIC & PREMIUM CRATES */}
        {tab === 'crates' && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-sky-500/30 bg-slate-950/75 p-4">
                <div className="flex items-center gap-2 text-sm font-black text-sky-300">
                  <Gift className="h-4 w-4" />
                  Classic Himachal Crate
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Drops Gun, Bag, Cap, Helmet, Outfit, Pants/Belt &amp; Parachute skins.
                </p>
                <button
                  disabled={busy || user.coins < CLASSIC_CRATE_COST}
                  onClick={() => handleOpenCrate('classic')}
                  className="mt-3 w-full rounded-xl bg-sky-500 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-sky-400 disabled:opacity-45"
                >
                  Open Classic ({CLASSIC_CRATE_COST} Coins)
                </button>
              </div>

              <div className="rounded-xl border border-fuchsia-500/40 bg-slate-950/75 p-4">
                <div className="flex items-center gap-2 text-sm font-black text-fuchsia-300">
                  <Sparkles className="h-4 w-4" />
                  Premium Conqueror Crate
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  High Mythic &amp; Conqueror drop rate across all 7 skin categories.
                </p>
                <button
                  disabled={busy || user.coins < PREMIUM_CRATE_COST}
                  onClick={() => handleOpenCrate('premium')}
                  className="mt-3 w-full rounded-xl bg-fuchsia-500 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-fuchsia-400 disabled:opacity-45"
                >
                  Open Premium ({PREMIUM_CRATE_COST} Coins)
                </button>
              </div>
            </div>

            {crateResult && (
              <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase text-emerald-300">
                    Crate Reward Unlocked!
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-base font-black text-white">
                    <span
                      className="h-4 w-4 rounded-full border border-white/40"
                      style={{ backgroundColor: crateResult.skin.cssColor }}
                    />
                    {crateResult.skin.name}
                    <span className="text-xs text-amber-300">({crateResult.skin.rarity})</span>
                  </div>
                  {crateResult.bonusCoins > 0 && (
                    <div className="text-xs text-amber-300">
                      Duplicate converted to +{crateResult.bonusCoins} Coins!
                    </div>
                  )}
                </div>
                <button
                  onClick={() => onEquipSlotSkin(crateResult.skin.category, crateResult.skin.id)}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
                >
                  Equip Now
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: LUCKY SPIN 1x TO 10x */}
        {tab === 'spin' && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-amber-500/40 bg-slate-950/75 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                    <Star className="h-4 w-4" />
                    Lucky Himalayan Spin (Choose 1 to 10 Spins)
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Win Mythic Neon Guns, Golden Beret, Spiti Bags, or Coin Jackpots ({SPIN_UNIT_COST} Coins per spin).
                  </p>
                </div>
                <div className="text-xs font-bold text-amber-300">
                  Total Cost: {(spinCount * SPIN_UNIT_COST).toLocaleString()} Coins
                </div>
              </div>

              {/* 1..10 Spin Count Selector */}
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                  {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => (
                    <button
                      key={n}
                      onClick={() => setSpinCount(n)}
                      className={`rounded-lg py-1.5 text-xs font-black ${
                        spinCount === n
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {n}x
                    </button>
                  ))}
                </div>
              </div>

              <button
                disabled={busy || user.coins < spinCount * SPIN_UNIT_COST}
                onClick={handleSpin}
                className="mt-4 w-full rounded-xl bg-amber-500 py-3 text-sm font-black uppercase text-slate-950 hover:bg-amber-400 disabled:opacity-45"
              >
                {busy
                  ? `Spinning ${spinCount}x...`
                  : `Spin ${spinCount}x (${spinCount * SPIN_UNIT_COST} Coins)`}
              </button>
            </div>

            {spinResults.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 max-h-[34vh] overflow-y-auto hr-scroll-thin">
                {spinResults.map((res, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 text-center"
                  >
                    <div className="text-[10px] font-bold text-slate-400">Spin #{i + 1}</div>
                    {res.kind === 'skin' && res.skin ? (
                      <>
                        <div className="mt-1 flex items-center justify-center gap-1.5 text-xs font-bold text-white">
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: res.skin.cssColor }}
                          />
                          <span className="truncate">{res.skin.name}</span>
                        </div>
                        <button
                          onClick={() => res.skin && onEquipSlotSkin(res.skin.category, res.skin.id)}
                          className="mt-2 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white"
                        >
                          Equip
                        </button>
                      </>
                    ) : (
                      <div className="mt-2 text-sm font-black text-amber-300">
                        +{res.coins ?? 50} Coins
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
