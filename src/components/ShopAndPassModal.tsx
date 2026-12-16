import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Flame,
  Gift,
  Hammer,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import {
  ALL_SKIN_CATALOG,
  CLASSIC_CRATE_COST,
  DEFAULT_EQUIPPED_SKINS,
  getLevelMilestoneReward,
  getMatchTierForLevel,
  MAX_LEVEL,
  PREMIUM_CRATE_COST,
  ROYAL_PASS_COST,
  SPIN_UNIT_COST,
  VEHICLE_SKIN_CATALOG,
  XSUIT_CATALOG,
  type EquippedSkins,
  type PlayerProfile,
  type SkinCategory,
  type SkinItem,
} from '../shared/types.ts';
import { SkinItemIcon } from './GameItemIcons.tsx';

export type ShopTab = 'level_path' | 'royal_pass' | 'workshop' | 'crates' | 'spin';

interface ShopAndPassModalProps {
  user: PlayerProfile;
  authToken: string | null;
  initialTab?: ShopTab;
  onUpdateUser: (nextUser: PlayerProfile) => void;
  onEquipSlotSkin: (category: SkinCategory, skinId: string) => void;
  onOpenGarage?: () => void;
  onClose: () => void;
}

const LAB_TIERS = [
  'Base Coating',
  'Kill Feed Banner',
  'Muzzle Tracer FX',
  'Impact Hit Effect',
  'Mythic Loot Crate',
];

export const ShopAndPassModal: React.FC<ShopAndPassModalProps> = ({
  user,
  authToken,
  initialTab,
  onUpdateUser,
  onEquipSlotSkin,
  onOpenGarage,
  onClose,
}) => {
  const [tab, setTab] = useState<ShopTab>(initialTab ?? 'level_path');
  const [showAllLevels, setShowAllLevels] = useState(false);
  const [spinCount, setSpinCount] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [crateResult, setCrateResult] = useState<{ skin: SkinItem; bonusCoins: number } | null>(null);
  const [spinResults, setSpinResults] = useState<
    Array<{ kind: 'skin' | 'coins'; skin?: SkinItem; coinsWon?: number; coins?: number }>
  >([]);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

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
    setBusy(true);
    setErrorMsg(null);
    if (!authToken || !navigator.onLine) {
      if (user.coins < ROYAL_PASS_COST) {
        setErrorMsg(`Need ${ROYAL_PASS_COST} Coins to unlock Elite Royal Pass.`);
        setBusy(false);
        return;
      }
      const passSkins = ALL_SKIN_CATALOG.filter(
        (s) => s.unlockSource === 'pass' && (s.unlockLevel ?? 1) <= user.level
      ).map((s) => s.id);
      onUpdateUser({
        ...user,
        coins: user.coins - ROYAL_PASS_COST,
        royalPassUnlocked: true,
        unlockedSkins: Array.from(new Set([...(user.unlockedSkins ?? []), ...passSkins])),
      });
      setBusy(false);
      return;
    }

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
    setBusy(true);
    setErrorMsg(null);
    setCrateResult(null);
    const cost = crateType === 'premium' ? PREMIUM_CRATE_COST : CLASSIC_CRATE_COST;

    if (!authToken || !navigator.onLine) {
      if (user.coins < cost) {
        setErrorMsg(`Need ${cost} Coins for this crate.`);
        setBusy(false);
        return;
      }
      const pool = ALL_SKIN_CATALOG.filter((s) =>
        crateType === 'premium'
          ? s.rarity === 'Mythic' || s.rarity === 'Conqueror' || s.rarity === 'Epic'
          : s.unlockSource !== 'starter'
      );
      const picked = pool[Math.floor(Math.random() * pool.length)] ?? ALL_SKIN_CATALOG[0];
      const dup = unlockedSet.has(picked.id);
      const bonus = dup ? Math.round(cost * 0.5) : 0;
      onUpdateUser({
        ...user,
        coins: user.coins - cost + bonus,
        unlockedSkins: Array.from(new Set([...(user.unlockedSkins ?? []), picked.id])),
      });
      setCrateResult({ skin: picked, bonusCoins: bonus });
      setBusy(false);
      return;
    }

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
        const crateItem = data.item ?? data.reward;
        const bonus = data.coinRefund ?? data.bonusCoins ?? 0;
        if (crateItem) {
          setCrateResult({ skin: crateItem, bonusCoins: bonus });
        }
      }
    } catch {
      setErrorMsg('Network unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const handleSpin = async () => {
    setBusy(true);
    setErrorMsg(null);
    setSpinResults([]);
    const totalCost = spinCount * SPIN_UNIT_COST;

    if (!authToken || !navigator.onLine) {
      if (user.coins < totalCost) {
        setErrorMsg(`Need ${totalCost} Coins to spin ${spinCount}x.`);
        setBusy(false);
        return;
      }
      const spinPool = ALL_SKIN_CATALOG.filter(
        (s) => s.unlockSource === 'spin' || s.rarity === 'Mythic' || s.rarity === 'Conqueror'
      );
      const nextUnlocked = new Set(user.unlockedSkins ?? []);
      let netCoins = user.coins - totalCost;
      const results: Array<{ kind: 'skin' | 'coins'; skin?: SkinItem; coinsWon?: number }> = [];
      for (let i = 0; i < spinCount; i++) {
        if (Math.random() < 0.45 && spinPool.length > 0) {
          const picked = spinPool[Math.floor(Math.random() * spinPool.length)];
          nextUnlocked.add(picked.id);
          results.push({ kind: 'skin', skin: picked });
        } else {
          const won = 60 + Math.floor(Math.random() * 65);
          netCoins += won;
          results.push({ kind: 'coins', coinsWon: won });
        }
      }
      onUpdateUser({
        ...user,
        coins: netCoins,
        unlockedSkins: Array.from(nextUnlocked),
      });
      setSpinResults(results);
      setBusy(false);
      return;
    }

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
        const spinList = Array.isArray(data.spins)
          ? data.spins
          : Array.isArray(data.results)
          ? data.results
          : [];
        setSpinResults(spinList);
      }
    } catch {
      setErrorMsg('Network unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const handleWorkshopUpgrade = async (kind: 'xsuit' | 'gun', itemId: string, cost: number) => {
    setBusy(true);
    setErrorMsg(null);
    const curXLevels = { ...(user.xSuitLevels ?? {}) };
    const curWLevels = { ...(user.weaponLabLevels ?? {}) };
    const isUnlocked = unlockedSet.has(itemId);
    const curLv = kind === 'xsuit' ? (curXLevels[itemId] ?? 1) : (curWLevels[itemId] ?? 1);

    if (!authToken || !navigator.onLine) {
      if (user.coins < cost) {
        setErrorMsg(`Need ${cost} Coins to forge upgrade.`);
        setBusy(false);
        return;
      }
      if (isUnlocked && curLv >= 5) {
        setBusy(false);
        return;
      }
      const nextLv = isUnlocked ? Math.min(5, curLv + 1) : 1;
      if (kind === 'xsuit') curXLevels[itemId] = nextLv;
      else curWLevels[itemId] = nextLv;
      onUpdateUser({
        ...user,
        coins: user.coins - cost,
        unlockedSkins: Array.from(new Set([...(user.unlockedSkins ?? []), itemId])),
        xSuitLevels: curXLevels,
        weaponLabLevels: curWLevels,
      });
      setBusy(false);
      return;
    }

    try {
      const resp = await fetch('/api/workshop/upgrade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ kind, itemId }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error ?? 'Workshop forge failed.');
      } else if (data.user) {
        onUpdateUser(data.user);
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
      <div className="mt-1 flex items-center gap-2 text-[11px]">
        <SkinItemIcon skin={item} className="h-8 w-8 shrink-0" />
        <span className="truncate font-semibold text-white">{item.name}</span>
      </div>
    );
  };

  const equipped: EquippedSkins = user.equippedSkins ?? DEFAULT_EQUIPPED_SKINS;
  const xSuitLevels = user.xSuitLevels ?? {};
  const weaponLabLevels = user.weaponLabLevels ?? {};
  const upgradableGuns = ALL_SKIN_CATALOG.filter(
    (s) => s.category === 'gun' && s.id !== 'gun_factory'
  );

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/90">
      <div className="hr-modal-panel flex max-h-[min(100%,680px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-400/55 border-t-amber-300/80 bg-slate-950 p-3 text-white shadow-[0_24px_64px_rgba(0,0,0,0.85)] desktop:p-5 compact:p-2.5">
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 desktop:gap-3 desktop:pb-3 compact:pb-1.5">
          <div className="min-w-0 flex-1">
            <h2 className="flex min-w-0 items-center gap-1.5 text-sm font-black uppercase tracking-wider text-amber-400 wide:text-base desktop:text-xl">
              <Crown className="h-4 w-4 shrink-0 desktop:h-5 desktop:w-5" />
              <span className="truncate">Royal Pass, Workshop &amp; Crates</span>
            </h2>
            <p className="truncate text-[10px] text-slate-400 desktop:text-xs">
              100% Free-to-Play · Earn Coins &amp; XP in matches · Match Tier:{' '}
              <span className="font-bold text-emerald-300">{tier.name}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 desktop:gap-2">
            <div className="whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 desktop:px-3 desktop:py-1.5 desktop:text-xs">
              Lv.{user.level}/{MAX_LEVEL} · {user.coins.toLocaleString()} Coins
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white desktop:p-1.5"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* XP Bar */}
        <div className="mt-2 shrink-0 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 desktop:mt-3 desktop:p-3 compact:mt-1.5 compact:py-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-300 desktop:text-xs">
            <span className="min-w-0 truncate">
              Level {user.level} <span className="text-slate-500">({user.name})</span>
            </span>
            <span className="shrink-0 text-amber-300">
              {user.level >= MAX_LEVEL
                ? 'MAX LEVEL 100 CONQUEROR'
                : `${user.xpIntoLevel} / ${user.xpForNextLevel} XP (${xpPct}%)`}
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800 desktop:mt-1.5 desktop:h-2.5">
            <div className="h-full bg-amber-500 transition-all" style={{ width: `${xpPct}%` }} />
          </div>
        </div>

        {/* Tabs */}
        <div className="hr-no-scrollbar mt-2 flex shrink-0 flex-nowrap gap-1.5 overflow-x-auto wide:grid wide:grid-cols-5 desktop:mt-3 compact:mt-1.5">
          <button
            type="button"
            onClick={() => setTab('level_path')}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase desktop:px-2 desktop:py-2 desktop:text-xs ${
              tab === 'level_path'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Lv.1–100 Path
          </button>
          <button
            type="button"
            onClick={() => setTab('royal_pass')}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase desktop:px-2 desktop:py-2 desktop:text-xs ${
              tab === 'royal_pass'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Royal Pass
          </button>
          <button
            type="button"
            onClick={() => setTab('workshop')}
            className={`flex shrink-0 whitespace-nowrap items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase desktop:px-2 desktop:py-2 desktop:text-xs ${
              tab === 'workshop'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Hammer className="h-3.5 w-3.5 shrink-0" />
            <span>Workshop</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('crates')}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase desktop:px-2 desktop:py-2 desktop:text-xs ${
              tab === 'crates'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Crates
          </button>
          <button
            type="button"
            onClick={() => setTab('spin')}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase desktop:px-2 desktop:py-2 desktop:text-xs ${
              tab === 'spin'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Spin 1x–10x
          </button>
        </div>

        {errorMsg && (
          <div className="mt-2 shrink-0 rounded-lg border border-red-500/40 bg-red-950/60 px-3 py-1.5 text-xs text-red-200 desktop:mt-3 desktop:py-2">
            {errorMsg}
          </div>
        )}

        <div className="hr-scroll-thin mt-2 min-h-0 flex-1 overflow-y-auto pr-1 desktop:mt-3 compact:mt-1.5">
          {/* TAB 1: LEVEL 1-100 PROGRESSION PATH */}
          {tab === 'level_path' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-slate-900/95 px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                    Tier: {tier.name} · Level {user.level}/{MAX_LEVEL}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-300">
                    Unlock free Himachal suits, helmets, coins, and Royal Pass Mythic skins every milestone.
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[10px] font-bold uppercase">
                  <button
                    type="button"
                    onClick={() => setShowAllLevels(false)}
                    className={`rounded-md px-2.5 py-1 ${
                      !showAllLevels ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Milestones
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllLevels(true)}
                    className={`rounded-md px-2.5 py-1 ${
                      showAllLevels ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    All 100
                  </button>
                </div>
              </div>

              {milestones.map((m) => {
                const reached = user.level >= m.level;
                const isImportant =
                  m.level === 1 || m.level % 5 === 0 || Boolean(m.skinId || m.passSkinId);
                if (!showAllLevels && !isImportant && Math.abs(m.level - user.level) > 3) return null;
                return (
                  <div
                    key={m.level}
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 wide:flex-row wide:items-center ${
                      reached
                        ? 'border-emerald-500/45 bg-emerald-950/30'
                        : 'border-slate-800 bg-slate-950/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-12 shrink-0 items-center justify-center rounded-lg text-xs font-black ${
                          reached ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        Lv.{m.level}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-amber-300">
                          +{m.coins} Coins{' '}
                          {user.royalPassUnlocked ? `(+${m.passBonusCoins} Royal Bonus)` : ''}
                        </div>
                        {renderSkinName(m.skinId)}
                        {m.passSkinId && (
                          <div className="text-[10px] font-bold text-fuchsia-300">
                            Royal Pass Reward:
                            {renderSkinName(m.passSkinId)}
                          </div>
                        )}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 self-start rounded-md px-2.5 py-0.5 text-[10px] font-bold uppercase wide:self-center ${
                        reached
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {reached ? 'Unlocked' : `Reach Lv.${m.level}`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: ROYAL PASS */}
          {tab === 'royal_pass' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-400/55 border-t-amber-300/80 bg-gradient-to-r from-amber-500/15 via-slate-900 to-slate-950 p-3 shadow-xl desktop:p-4">
                <div className="flex flex-col justify-between gap-3 wide:flex-row wide:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-black text-amber-300 desktop:text-base">
                      <Trophy className="h-5 w-5 shrink-0" />
                      <span>Himachal Elite Royal Pass (S1)</span>
                      <span className="rounded border border-amber-400/60 bg-slate-950/85 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200">
                        {user.royalPassUnlocked ? 'Elite Unlocked' : 'Free Track Active'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      Unlock with {ROYAL_PASS_COST.toLocaleString()} Coins. Includes Mythic RP Suits, Drop Plane Finishes, Spiti AWM, Helmets, and Phoenix Parachutes across Levels 1–100!
                    </p>
                  </div>
                  {user.royalPassUnlocked ? (
                    <div className="flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/20 px-4 py-2 text-xs font-black text-emerald-300">
                      <ShieldCheck className="h-4 w-4" />
                      ACTIVE ELITE
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || user.coins < ROYAL_PASS_COST}
                      onClick={handleBuyRoyalPass}
                      className="shrink-0 whitespace-nowrap rounded-xl bg-amber-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400 disabled:opacity-45 desktop:px-5 desktop:py-2.5"
                    >
                      {busy ? 'Unlocking...' : `Unlock (${ROYAL_PASS_COST} Coins)`}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 wide:grid-cols-2 desktop:grid-cols-3 desktop:gap-3">
                {ALL_SKIN_CATALOG.filter((s) => s.unlockSource === 'pass').map((skin) => {
                  const owned = unlockedSet.has(skin.id);
                  const isEq = equipped[skin.category] === skin.id;
                  const catLabel =
                    skin.category === 'outfit'
                      ? 'Suit'
                      : skin.category === 'gun'
                      ? 'Weapon'
                      : skin.category === 'parachute'
                      ? 'Parachute'
                      : skin.category === 'plane'
                      ? 'Plane'
                      : skin.category === 'helmet'
                      ? 'Helmet'
                      : skin.category === 'xsuit'
                      ? 'X-Suit'
                      : skin.category === 'cap'
                      ? 'Headgear'
                      : skin.category === 'pants'
                      ? 'Pants'
                      : 'Backpack';
                  return (
                    <div
                      key={skin.id}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition ${
                        isEq
                          ? 'border-emerald-400/75 bg-emerald-950/30 shadow-lg'
                          : owned
                            ? 'border-amber-400/50 bg-slate-900/95'
                            : 'border-slate-700/80 bg-slate-900/90'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <SkinItemIcon skin={skin} className="h-11 w-11 shrink-0" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">{skin.name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-amber-300">
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.2 font-black uppercase text-[8.5px] text-amber-200">
                              Elite RP
                            </span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.2 font-bold uppercase text-[8.5px] text-sky-300">
                              {catLabel}
                            </span>
                            <span className="font-semibold text-slate-300">
                              Lv.{skin.unlockLevel ?? 1}
                            </span>
                          </div>
                        </div>
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => onEquipSlotSkin(skin.category, skin.id)}
                          className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${
                            isEq ? 'bg-emerald-500 text-slate-950' : 'border border-amber-400/50 bg-slate-800 text-amber-300 hover:bg-slate-700'
                          }`}
                        >
                          {isEq ? 'Equipped' : 'Equip'}
                        </button>
                      ) : (
                        <span className="shrink-0 rounded-md border border-slate-700 bg-slate-950/80 px-2 py-0.5 text-[9.5px] font-bold uppercase text-slate-400">
                          {user.royalPassUnlocked ? `Lv.${skin.unlockLevel ?? 1}` : 'RP Lock'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: WORKSHOP (X-SUIT STAR FORGE, GUN LAB & 3D VEHICLE STUDIO) */}
          {tab === 'workshop' && (
            <div className="space-y-4">
              {/* X-Suit Star Forge */}
              <div className="rounded-xl border border-amber-500/40 bg-slate-950/80 p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-amber-300 desktop:text-sm">
                    <Flame className="h-4 w-4 shrink-0 text-rose-400" />
                    <span>X-Suit Star Forge (Lv.1 – Lv.5 Wings &amp; Aura)</span>
                  </div>
                  <span className="text-[10px] text-slate-400">Upgrades increase 3D wings &amp; aura glow</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 wide:grid-cols-2">
                  {XSUIT_CATALOG.filter((x) => x.id !== 'xsuit_none').map((xs) => {
                    const owned = unlockedSet.has(xs.id);
                    const lv = xSuitLevels[xs.id] ?? 1;
                    const cost = owned ? 400 * lv : 750;
                    const isEq = equipped.xsuit === xs.id;
                    return (
                      <div
                        key={xs.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-rose-500/40 bg-slate-900/90 p-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <SkinItemIcon skinId={xs.id} category="xsuit" className="h-12 w-12 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-black text-white">{xs.name}</div>
                            <div className="text-[10px] font-bold text-amber-300">
                              {owned ? `Star Level ${lv} / 5` : 'Locked · Craft Lv.1'}
                            </div>
                            <div className="truncate text-[9px] text-slate-400">{xs.title}</div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {owned && (
                            <button
                              type="button"
                              onClick={() => onEquipSlotSkin('xsuit', xs.id)}
                              className={`rounded-lg px-3 py-1.5 text-[10px] font-black uppercase ${
                                isEq ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-amber-300'
                              }`}
                            >
                              {isEq ? 'Equipped' : 'Equip'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy || (owned && lv >= 5) || user.coins < cost}
                            onClick={() => handleWorkshopUpgrade('xsuit', xs.id, cost)}
                            className="flex-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[10px] font-black uppercase text-slate-950 hover:bg-amber-400 disabled:opacity-45"
                          >
                            {owned
                              ? lv >= 5
                                ? 'MAX LV.5'
                                : `Upgrade Lv.${lv + 1} (${cost} C)`
                              : `Forge Unlock (${cost} C)`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Gun Lab */}
              <div className="rounded-xl border border-sky-500/35 bg-slate-950/80 p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-sky-300 desktop:text-sm">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>Gun Lab (Lv.1 – Lv.5 Kill Effects)</span>
                  </div>
                  <span className="text-[10px] text-slate-400">Upgrades unlock hit &amp; kill effects</span>
                </div>
                <div className="grid grid-cols-1 gap-2 wide:grid-cols-2">
                  {upgradableGuns.map((gun) => {
                    const owned = unlockedSet.has(gun.id);
                    const lv = weaponLabLevels[gun.id] ?? 1;
                    const cost = owned ? 300 * lv : 500;
                    const isEq = equipped.gun === gun.id;
                    return (
                      <div
                        key={gun.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900/90 p-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <SkinItemIcon skin={gun} className="h-11 w-14 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-black text-white">{gun.name}</div>
                            <div className="text-[10px] text-sky-300">
                              Lv.{owned ? lv : 0}/5 · {LAB_TIERS[Math.max(0, lv - 1)]}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {owned && (
                            <button
                              type="button"
                              onClick={() => onEquipSlotSkin('gun', gun.id)}
                              className={`rounded-lg px-2.5 py-1 text-[10px] font-black uppercase ${
                                isEq ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-amber-300'
                              }`}
                            >
                              {isEq ? <Check className="h-3.5 w-3.5" /> : 'Equip'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy || (owned && lv >= 5) || user.coins < cost}
                            onClick={() => handleWorkshopUpgrade('gun', gun.id, cost)}
                            className="flex-1 rounded-lg bg-sky-500 px-3 py-1 text-[10px] font-black uppercase text-slate-950 hover:bg-sky-400 disabled:opacity-45"
                          >
                            {owned
                              ? lv >= 5
                                ? 'MAX LAB'
                                : `Lv.${lv + 1} (${cost} C)`
                              : `Unlock (${cost} C)`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Vehicle Paint Studio Link */}
              <div className="rounded-xl border border-emerald-500/35 bg-slate-950/80 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black uppercase text-emerald-300">
                      3D Clearcoat Vehicle Finishes ({VEHICLE_SKIN_CATALOG.length} Skins)
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Inspect Thar, UAZ, Coupe RB, Monster Truck &amp; Bikes in full 3D Garage lighting!
                    </div>
                  </div>
                  {onOpenGarage && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenGarage();
                      }}
                      className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
                    >
                      Open 3D Garage
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CRATES */}
          {tab === 'crates' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 wide:grid-cols-2">
                <div className="rounded-xl border border-sky-500/30 bg-slate-950/75 p-4">
                  <div className="flex items-center gap-2 text-sm font-black text-sky-300">
                    <Gift className="h-4 w-4" />
                    Classic Himachal Crate
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Drops Gun, Plane, Bag, Cap, Helmet, Outfit &amp; Parachute skins.
                  </p>
                  <button
                    type="button"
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
                    Premium X-Suit &amp; Mythic Crate
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    High Mythic X-Suit, Drop Plane &amp; Conqueror drop rate across all slots.
                  </p>
                  <button
                    type="button"
                    disabled={busy || user.coins < PREMIUM_CRATE_COST}
                    onClick={() => handleOpenCrate('premium')}
                    className="mt-3 w-full rounded-xl bg-fuchsia-500 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-fuchsia-400 disabled:opacity-45"
                  >
                    Open Premium ({PREMIUM_CRATE_COST} Coins)
                  </button>
                </div>
              </div>

              {crateResult && (
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/50 bg-emerald-950/40 p-3 wide:flex-row wide:items-center desktop:p-3.5">
                  <div className="flex items-center gap-3">
                    <SkinItemIcon skin={crateResult.skin} className="h-14 w-14 shrink-0" />
                    <div>
                      <div className="text-[10px] font-bold uppercase text-emerald-300">
                        {crateResult.skin.rarity}
                      </div>
                      <div className="text-base font-black text-white">
                        {crateResult.skin.name}
                      </div>
                      {crateResult.bonusCoins > 0 && (
                        <div className="text-xs text-amber-300">
                          Duplicate Refund: +{crateResult.bonusCoins} Coins
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEquipSlotSkin(crateResult.skin.category, crateResult.skin.id)}
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
                  >
                    Equip
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: LUCKY SPIN 1x TO 10x */}
          {tab === 'spin' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/40 bg-slate-950/75 p-3 desktop:p-4">
                <div className="flex flex-col justify-between gap-2 wide:flex-row wide:items-center desktop:gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-black text-amber-300 desktop:text-sm">
                      <Star className="h-4 w-4 shrink-0" />
                      <span>Lucky Himalayan Spin (X-Suits, Plane Finishes &amp; Mythics)</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Win Mythic X-Suits, Neon Guns, Spiti Stealth Liner Plane, or Coin Jackpots ({SPIN_UNIT_COST} Coins per spin).
                    </p>
                  </div>
                  <div className="shrink-0 whitespace-nowrap text-xs font-bold text-amber-300">
                    Total Cost: {(spinCount * SPIN_UNIT_COST).toLocaleString()} Coins
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-5 gap-1.5 wide:grid-cols-10">
                  {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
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

                <button
                  type="button"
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
                <div className="grid grid-cols-2 gap-2 wide:grid-cols-5">
                  {spinResults.map((res, i) => (
                    <div
                      key={i}
                      className="flex flex-col items-center justify-between rounded-xl border border-slate-700 bg-slate-950/80 p-2 text-center"
                    >
                      <div className="text-[9px] font-bold text-slate-400">#{i + 1}</div>
                      {res.kind === 'skin' && res.skin ? (
                        <>
                          <SkinItemIcon skin={res.skin} className="my-1 h-12 w-12" />
                          <div className="w-full truncate text-[10px] font-bold text-white">
                            {res.skin.name}
                          </div>
                          <button
                            type="button"
                            onClick={() => res.skin && onEquipSlotSkin(res.skin.category, res.skin.id)}
                            className="mt-1.5 rounded bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white"
                          >
                            Equip
                          </button>
                        </>
                      ) : (
                        <div className="my-3 text-sm font-black text-amber-300">
                          +{res.coinsWon ?? res.coins ?? 60} Coins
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
    </div>
  );
};
