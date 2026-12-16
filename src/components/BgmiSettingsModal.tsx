import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  HelpCircle,
  LogOut,
  RotateCcw,
  Sliders,
  Upload,
  X,
} from 'lucide-react';
import {
  decodeShareCode,
  DEFAULT_GAME_SETTINGS,
  encodeShareCode,
  SCOPE_MAGNIFICATIONS,
  SENSITIVITY_PRESETS,
  type FingerPreset,
  type GameSettings,
  type PlayerProfile,
  type ScopeSensitivityMap,
  type SensitivityPresetTier,
  type SensitivitySettings,
} from '../shared/types.ts';

interface BgmiSettingsModalProps {
  open: boolean;
  settings: GameSettings;
  user: PlayerProfile | null;
  onUpdateSettings: React.Dispatch<React.SetStateAction<GameSettings>>;
  onOpenAuth: () => void;
  onOpenCustomizeHud: () => void;
  onLogout: () => void;
  onClose: () => void;
}

type SettingsTabId =
  | 'basic'
  | 'controls'
  | 'sensitivity'
  | 'pickup'
  | 'graphics'
  | 'effects'
  | 'crosshair'
  | 'audio'
  | 'vehicle'
  | 'scope'
  | 'vibration'
  | 'privacy'
  | 'language'
  | 'notifications'
  | 'downloads'
  | 'account';

const TABS: Array<{ id: SettingsTabId; label: string }> = [
  { id: 'basic', label: 'Basic' },
  { id: 'controls', label: 'Controls' },
  { id: 'sensitivity', label: 'Sensitivity' },
  { id: 'pickup', label: 'Pick Up' },
  { id: 'graphics', label: 'Graphics' },
  { id: 'effects', label: 'Effects' },
  { id: 'crosshair', label: 'Crosshair' },
  { id: 'audio', label: 'Audio' },
  { id: 'vehicle', label: 'Vehicle' },
  { id: 'scope', label: 'Scope' },
  { id: 'vibration', label: 'Vibration' },
  { id: 'privacy', label: 'Privacy & Social' },
  { id: 'language', label: 'Language' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'account', label: 'Account' },
];

const SCOPE_SENS_FIELDS: Array<{ key: keyof ScopeSensitivityMap; label: string }> = [
  { key: 'tppNoScope', label: 'TPP No Scope' },
  { key: 'fppNoScope', label: 'FPP No Scope' },
  { key: 'tppAim', label: 'TPP Aim' },
  { key: 'fppAim', label: 'FPP Aim' },
  { key: 'redDot', label: 'Red Dot / Holo / Iron' },
  { key: 'x2', label: '2x Scope' },
  { key: 'x3', label: '3x Scope' },
  { key: 'x4', label: '4x Scope / VSS' },
  { key: 'x6', label: '6x Scope' },
  { key: 'x8', label: '8x Scope' },
];

interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

function SegmentedRow<T extends string | number>({
  label,
  value,
  options,
  accent = 'gold',
  onChange,
}: {
  label: string;
  value: T;
  options: Array<SegmentedOption<T>>;
  accent?: 'gold' | 'cyan';
  onChange: (next: T) => void;
}) {
  const activeClass =
    accent === 'cyan'
      ? 'bg-[#bae6fd] text-slate-950 font-black'
      : 'bg-[#e5a93c] text-slate-950 font-black';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 py-2">
      <span className="min-w-0 text-xs font-semibold text-slate-200">{label}</span>
      <div className="hr-no-scrollbar flex max-w-full overflow-x-auto rounded border border-slate-700 bg-slate-950">
        {options.map((opt) => (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`shrink-0 whitespace-nowrap px-2.5 py-1 text-[10px] uppercase tracking-wide transition desktop:px-3 desktop:text-[11px] ${
              value === opt.value ? activeClass : 'text-slate-400 hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  value,
  accent = 'gold',
  onChange,
}: {
  label: string;
  value: boolean;
  accent?: 'gold' | 'cyan';
  onChange: (next: boolean) => void;
}) {
  return (
    <SegmentedRow
      label={label}
      value={value ? 'on' : 'off'}
      accent={accent}
      options={[
        { value: 'off', label: 'Disable' },
        { value: 'on', label: 'Enable' },
      ]}
      onChange={(v) => onChange(v === 'on')}
    />
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '%',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="border-b border-slate-800/80 py-2">
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-200">{label}</span>
        <span className="font-mono font-bold text-amber-300">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-amber-400"
      />
    </div>
  );
}

export const BgmiSettingsModal: React.FC<BgmiSettingsModalProps> = ({
  open,
  settings,
  user,
  onUpdateSettings,
  onOpenAuth,
  onOpenCustomizeHud,
  onLogout,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('basic');
  const [controlsSubTab, setControlsSubTab] = useState<'basic' | 'advanced'>('basic');
  const [sensSubTab, setSensSubTab] = useState<'camera' | 'ads' | 'gyro' | 'adsGyro' | 'freeLook'>('camera');
  const [shareCodeInput, setShareCodeInput] = useState('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);
  const [cacheCount, setCacheCount] = useState<number | null>(null);
  const [packProgress, setPackProgress] = useState<Record<string, number>>({
    himachal_hd: 100,
    voice_packs: 100,
    tdm_arenas: 100,
  });

  useEffect(() => {
    if (!open || typeof caches === 'undefined') return;
    caches
      .keys()
      .then((keys) => setCacheCount(keys.length))
      .catch(() => setCacheCount(0));
  }, [open]);

  if (!open) return null;

  const updateBasic = <K extends keyof GameSettings['basic']>(
    key: K,
    val: GameSettings['basic'][K]
  ) => {
    onUpdateSettings((prev) => ({
      ...prev,
      peekEnabled: key === 'peekFire' ? Boolean(val) : prev.peekEnabled,
      peekMode: key === 'peekMode' ? (val === 'hold' ? 'hold' : 'toggle') : prev.peekMode,
      autoOpenDoors: key === 'autoOpenDoors' ? Boolean(val) : prev.autoOpenDoors,
      basic: { ...prev.basic, [key]: val },
    }));
  };

  const updateAdvanced = <K extends keyof GameSettings['advanced']>(
    key: K,
    val: GameSettings['advanced'][K]
  ) => {
    onUpdateSettings((prev) => ({
      ...prev,
      advanced: { ...prev.advanced, [key]: val },
    }));
  };

  const updateSensMap = (
    group: 'camera' | 'ads' | 'gyro' | 'adsGyro',
    field: keyof ScopeSensitivityMap,
    val: number
  ) => {
    onUpdateSettings((prev) => ({
      ...prev,
      lookSensitivity: group === 'camera' && field === 'tppNoScope' ? val / 100 : prev.lookSensitivity,
      scopeSensitivity: group === 'ads' && field === 'x4' ? Math.max(0.3, val / 35) : prev.scopeSensitivity,
      sensitivity: {
        ...prev.sensitivity,
        presetTier: 'custom',
        [group]: { ...prev.sensitivity[group], [field]: val },
      },
    }));
  };

  const applySensPreset = (tier: Exclude<SensitivityPresetTier, 'custom'>) => {
    const preset = SENSITIVITY_PRESETS[tier];
    onUpdateSettings((prev) => ({
      ...prev,
      lookSensitivity: preset.camera.tppNoScope / 100,
      sensitivity: {
        ...prev.sensitivity,
        presetTier: tier,
        camera: { ...preset.camera },
        ads: { ...preset.ads },
        gyro: { ...preset.gyro },
        adsGyro: { ...preset.adsGyro },
        freeLook: { ...preset.freeLook },
      },
    }));
  };

  const handleExportSens = async () => {
    const code = encodeShareCode('HR-SENS', settings.sensitivity);
    setShareCodeInput(code);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setShareFeedback('Sensitivity share code copied!');
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setShareFeedback('Share code generated below — copy manually.');
    }
  };

  const handleImportSens = () => {
    const decoded = decodeShareCode<SensitivitySettings>(shareCodeInput, 'HR-SENS');
    if (!decoded || !decoded.camera || !decoded.ads) {
      setShareFeedback('Invalid sensitivity code (must start with HR-SENS-).');
      return;
    }
    onUpdateSettings((prev) => ({
      ...prev,
      sensitivity: { ...prev.sensitivity, ...decoded, presetTier: 'custom' },
    }));
    setShareFeedback('Sensitivity profile imported & applied!');
  };

  const triggerPackRefresh = async (packKey: string) => {
    setPackProgress((p) => ({ ...p, [packKey]: 15 }));
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open('himachal-royale-pack-v1');
        await cache.addAll(['/manifest.webmanifest', '/']);
        const keys = await caches.keys();
        setCacheCount(keys.length);
      } catch {
        // offline or sandboxed cache
      }
    }
    setTimeout(() => setPackProgress((p) => ({ ...p, [packKey]: 65 })), 220);
    setTimeout(() => setPackProgress((p) => ({ ...p, [packKey]: 100 })), 500);
  };

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/88">
      <div className="hr-modal-panel flex h-full max-h-[min(100%,680px)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#101720] shadow-2xl">
        {/* Header Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-[#0b1017] px-3 py-2 desktop:px-4 desktop:py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0 text-[#e5a93c]" />
            <h2 className="truncate text-xs font-black uppercase tracking-wider text-white wide:text-sm desktop:text-base">
              Settings · Himachal Royale BGMI Suite
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 desktop:gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...DEFAULT_GAME_SETTINGS })}
              className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-amber-400 hover:text-white desktop:px-2.5 desktop:text-[11px]"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              Reset All
            </button>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white desktop:p-1.5"
              aria-label="Close Settings"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Body + BGMI Right Sidebar */}
        <div className="flex min-h-0 flex-1 flex-col-reverse wide:flex-row">
          {/* Left Content Area */}
          <div className="hr-scroll-thin min-h-0 flex-1 overflow-y-auto p-2.5 desktop:p-5 compact:p-2">
            {activeTab === 'basic' && (
              <div className="space-y-4">
                <section className="rounded-lg border border-slate-800 bg-[#151e29] p-3">
                  <div className="mb-2 border-l-2 border-[#e5a93c] pl-2 text-xs font-black uppercase tracking-wider text-[#e5a93c]">
                    Combat &amp; Firing
                  </div>
                  <ToggleRow
                    label="Aim Assist"
                    value={settings.basic.aimAssist}
                    onChange={(v) => updateBasic('aimAssist', v)}
                  />
                  <ToggleRow
                    label="Blocked Sight Warning"
                    value={settings.basic.blockedSightWarning}
                    onChange={(v) => updateBasic('blockedSightWarning', v)}
                  />
                  <SegmentedRow
                    label="Bolt-Action Rifle & Crossbow Firing Mode"
                    value={settings.basic.boltActionMode}
                    options={[
                      { value: 'tap', label: 'Tap' },
                      { value: 'release', label: 'Release' },
                    ]}
                    onChange={(v) => updateBasic('boltActionMode', v)}
                  />
                  <SegmentedRow
                    label="Shotgun Firing Mode"
                    value={settings.basic.shotgunMode}
                    options={[
                      { value: 'tap', label: 'Tap' },
                      { value: 'release', label: 'Release' },
                    ]}
                    onChange={(v) => updateBasic('shotgunMode', v)}
                  />
                  <SegmentedRow
                    label="Display Left-Side Fire Button"
                    value={settings.basic.leftFireMode}
                    options={[
                      { value: 'always', label: 'Always On' },
                      { value: 'scope', label: 'Scope On' },
                      { value: 'close', label: 'Close' },
                    ]}
                    onChange={(v) => updateBasic('leftFireMode', v)}
                  />
                </section>

                <section className="rounded-lg border border-slate-800 bg-[#151e29] p-3">
                  <div className="mb-2 border-l-2 border-[#e5a93c] pl-2 text-xs font-black uppercase tracking-wider text-[#e5a93c]">
                    Peek, Scope &amp; Gyroscope
                  </div>
                  <ToggleRow
                    label="Peek & Fire"
                    value={settings.basic.peekFire}
                    onChange={(v) => updateBasic('peekFire', v)}
                  />
                  <ToggleRow
                    label="Peek & Open Scope"
                    value={settings.basic.peekOpenScope}
                    onChange={(v) => updateBasic('peekOpenScope', v)}
                  />
                  <SegmentedRow
                    label="Lean Mode"
                    value={settings.basic.leanMode}
                    options={[
                      { value: 'tap', label: 'Tap' },
                      { value: 'hold', label: 'Hold' },
                      { value: 'mixed', label: 'Mixed' },
                    ]}
                    onChange={(v) => {
                      updateBasic('leanMode', v);
                      updateBasic('peekMode', v === 'hold' ? 'hold' : 'tap');
                    }}
                  />
                  <SegmentedRow
                    label="Scope Mode"
                    value={settings.basic.scopeMode}
                    options={[
                      { value: 'tap', label: 'Tap' },
                      { value: 'hold', label: 'Hold' },
                      { value: 'mixed', label: 'Mixed' },
                    ]}
                    onChange={(v) => updateBasic('scopeMode', v)}
                  />
                  <ToggleRow
                    label="Camera Rotation while ADS"
                    value={settings.basic.cameraRotWhileAds}
                    onChange={(v) => updateBasic('cameraRotWhileAds', v)}
                  />
                  <SegmentedRow
                    label="Gyroscope"
                    value={settings.sensitivity.gyroMode}
                    options={[
                      { value: 'always', label: 'Always On' },
                      { value: 'scope', label: 'Scope On' },
                      { value: 'off', label: 'Close' },
                    ]}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        sensitivity: { ...p.sensitivity, gyroMode: v },
                      }))
                    }
                  />
                </section>

                <section className="rounded-lg border border-slate-800 bg-[#151e29] p-3">
                  <div className="mb-2 border-l-2 border-[#e5a93c] pl-2 text-xs font-black uppercase tracking-wider text-[#e5a93c]">
                    Gameplay &amp; Interactions
                  </div>
                  <ToggleRow
                    label="Auto-Open Doors"
                    value={settings.basic.autoOpenDoors}
                    onChange={(v) => updateBasic('autoOpenDoors', v)}
                  />
                  <ToggleRow
                    label="Healing Prompt"
                    value={settings.basic.healingPrompt}
                    onChange={(v) => updateBasic('healingPrompt', v)}
                  />
                  <ToggleRow
                    label="Play Emote"
                    value={settings.basic.playEmote}
                    onChange={(v) => updateBasic('playEmote', v)}
                  />
                  <ToggleRow
                    label="Slide (Arena / TDM)"
                    value={settings.basic.slideArena}
                    onChange={(v) => updateBasic('slideArena', v)}
                  />
                  <SegmentedRow
                    label="Jump / Climb"
                    value={settings.basic.jumpClimb}
                    options={[
                      { value: 'combine', label: 'Combine' },
                      { value: 'separate', label: 'Separate' },
                    ]}
                    onChange={(v) => updateBasic('jumpClimb', v)}
                  />
                  <SegmentedRow
                    label="Damage Effect"
                    value={settings.basic.damageEffectColor}
                    options={[
                      { value: 'red', label: 'Red' },
                      { value: 'green', label: 'Green' },
                      { value: 'yellow', label: 'Yellow' },
                    ]}
                    onChange={(v) => updateBasic('damageEffectColor', v)}
                  />
                </section>
              </div>
            )}

            {activeTab === 'controls' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="hr-no-scrollbar flex max-w-full overflow-x-auto rounded border border-slate-700 bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setControlsSubTab('basic')}
                      className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-[11px] font-black uppercase desktop:px-4 desktop:text-xs ${
                        controlsSubTab === 'basic'
                          ? 'bg-[#bae6fd] text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Basic Controls
                    </button>
                    <button
                      type="button"
                      onClick={() => setControlsSubTab('advanced')}
                      className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-[11px] font-black uppercase desktop:px-4 desktop:text-xs ${
                        controlsSubTab === 'advanced'
                          ? 'bg-[#bae6fd] text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Advanced Controls
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCustomizeHud();
                    }}
                    className="shrink-0 whitespace-nowrap rounded border border-emerald-400/70 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-black uppercase text-emerald-300 hover:bg-emerald-500/30 desktop:text-xs"
                  >
                    Open Custom HUD ({settings.fingerPreset.replace('finger', '-Finger')})
                  </button>
                </div>

                {controlsSubTab === 'basic' ? (
                  <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                    <SegmentedRow
                      label="Control Mode"
                      accent="cyan"
                      value={settings.controlMode}
                      options={[
                        { value: 'auto', label: 'Auto' },
                        { value: 'mobile', label: 'Mobile Touch' },
                        { value: 'desktop', label: 'PC Mouse' },
                      ]}
                      onChange={(v) => onUpdateSettings((p) => ({ ...p, controlMode: v }))}
                    />
                    <SegmentedRow
                      label="Finger Layout Preset"
                      accent="cyan"
                      value={settings.fingerPreset}
                      options={[
                        { value: '2finger', label: '2F' },
                        { value: '3finger', label: '3F' },
                        { value: '4finger', label: '4F' },
                        { value: '5finger', label: '5F' },
                        { value: '6finger', label: '6F' },
                      ]}
                      onChange={(v: FingerPreset) => onUpdateSettings((p) => ({ ...p, fingerPreset: v }))}
                    />
                    <ToggleRow
                      label="Quick Scope Switch"
                      accent="cyan"
                      value={settings.basic.quickScopeSwitch}
                      onChange={(v) => updateBasic('quickScopeSwitch', v)}
                    />
                    <SegmentedRow
                      label="Canted Sight Button"
                      accent="cyan"
                      value={settings.basic.cantedSightMode}
                      options={[
                        { value: 'use', label: 'Tap to Use' },
                        { value: 'switch', label: 'Tap to Switch' },
                      ]}
                      onChange={(v) => updateBasic('cantedSightMode', v)}
                    />
                    <SegmentedRow
                      label="Focal Length Adjustment"
                      accent="cyan"
                      value={settings.basic.focalLengthMode}
                      options={[
                        { value: 'tap', label: 'Tap' },
                        { value: 'hold', label: 'Hold' },
                      ]}
                      onChange={(v) => updateBasic('focalLengthMode', v)}
                    />
                    <ToggleRow
                      label="Camera Rotation while Leaning"
                      accent="cyan"
                      value={settings.basic.cameraRotWhileLean}
                      onChange={(v) => updateBasic('cameraRotWhileLean', v)}
                    />
                  </div>
                ) : (
                  <div className="space-y-1 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                    <SliderRow
                      label="Sprint Sensitivity"
                      value={settings.advanced.sprintSensitivity}
                      min={30}
                      max={100}
                      onChange={(v) => updateAdvanced('sprintSensitivity', v)}
                    />
                    <SegmentedRow
                      label="Mark Style"
                      accent="cyan"
                      value={settings.advanced.markStyle}
                      options={[
                        { value: 'classic', label: 'Classic' },
                        { value: 'modern', label: 'Modern' },
                      ]}
                      onChange={(v) => updateAdvanced('markStyle', v)}
                    />
                    <ToggleRow label="Universal Mark" accent="cyan" value={settings.advanced.universalMark} onChange={(v) => updateAdvanced('universalMark', v)} />
                    <ToggleRow label="Mark Assist" accent="cyan" value={settings.advanced.markAssist} onChange={(v) => updateAdvanced('markAssist', v)} />
                    <ToggleRow label="Headshot Sound Effect" accent="cyan" value={settings.advanced.headshotSound} onChange={(v) => updateAdvanced('headshotSound', v)} />
                    <ToggleRow label="Firing Mode Button Display" accent="cyan" value={settings.advanced.fireModeDisplay} onChange={(v) => updateAdvanced('fireModeDisplay', v)} />
                    <ToggleRow label="Merge Crouch & Prone" accent="cyan" value={settings.advanced.mergeCrouchProne} onChange={(v) => updateAdvanced('mergeCrouchProne', v)} />
                    <ToggleRow label="Quick Throw" accent="cyan" value={settings.advanced.quickThrow} onChange={(v) => updateAdvanced('quickThrow', v)} />
                    <ToggleRow label="Throwable Quick Wheel" accent="cyan" value={settings.advanced.throwableWheel} onChange={(v) => updateAdvanced('throwableWheel', v)} />
                    <ToggleRow label="Throw Consumables" accent="cyan" value={settings.advanced.throwConsumables} onChange={(v) => updateAdvanced('throwConsumables', v)} />
                    <ToggleRow label="Transparent UI Mode" accent="cyan" value={settings.advanced.transparentUi} onChange={(v) => updateAdvanced('transparentUi', v)} />
                    <ToggleRow label="FPP Swap" accent="cyan" value={settings.advanced.fppSwap} onChange={(v) => updateAdvanced('fppSwap', v)} />
                    <ToggleRow label="FPP Dynamic Holding" accent="cyan" value={settings.advanced.fppDynamicHolding} onChange={(v) => updateAdvanced('fppDynamicHolding', v)} />
                    <ToggleRow label="Sprinting Interrupts Peek Mode" accent="cyan" value={settings.advanced.sprintInterruptsPeek} onChange={(v) => updateAdvanced('sprintInterruptsPeek', v)} />
                    <ToggleRow label="Main Screen Audio Markers" accent="cyan" value={settings.advanced.mainScreenAudioMarkers} onChange={(v) => updateAdvanced('mainScreenAudioMarkers', v)} />
                    <ToggleRow label="Auto Mark Hit Location" accent="cyan" value={settings.advanced.autoMarkHitLocation} onChange={(v) => updateAdvanced('autoMarkHitLocation', v)} />
                    <ToggleRow label="Continuously Use Bandage / Meds" accent="cyan" value={settings.advanced.continuouslyUseBandage} onChange={(v) => updateAdvanced('continuouslyUseBandage', v)} />
                    <ToggleRow label="Auto Equip Melee" accent="cyan" value={settings.advanced.autoEquipMelee} onChange={(v) => updateAdvanced('autoEquipMelee', v)} />
                    <ToggleRow label="Horizontal Swipe Acceleration" accent="cyan" value={settings.advanced.horizontalSwipeAccel} onChange={(v) => updateAdvanced('horizontalSwipeAccel', v)} />
                    <ToggleRow label="Auto Reload When Empty" accent="cyan" value={settings.advanced.autoReload} onChange={(v) => updateAdvanced('autoReload', v)} />
                    <ToggleRow label="Death Replay & Highlight Moments" accent="cyan" value={settings.advanced.deathReplay} onChange={(v) => updateAdvanced('deathReplay', v)} />
                  </div>
                )}
              </div>
            )}

            {activeTab === 'sensitivity' && (
              <div className="space-y-4">
                <div className="rounded-lg border border-slate-800 bg-[#151e29] p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase text-[#e5a93c]">
                      Sensitivity Preset &amp; Gyroscope
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {(['low', 'medium', 'high', 'pro'] as const).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => applySensPreset(tier)}
                          className={`rounded px-2.5 py-1 text-[11px] font-black uppercase ${
                            settings.sensitivity.presetTier === tier
                              ? 'bg-[#e5a93c] text-slate-950'
                              : 'border border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
                          }`}
                        >
                          {tier}
                        </button>
                      ))}
                    </div>
                  </div>
                  <SegmentedRow
                    label="Gyroscope Mode"
                    value={settings.sensitivity.gyroMode}
                    options={[
                      { value: 'always', label: 'Always On' },
                      { value: 'scope', label: 'Scope On' },
                      { value: 'off', label: 'Off' },
                    ]}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        sensitivity: { ...p.sensitivity, gyroMode: v },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Gyroscope Reverse (Invert)"
                    value={settings.sensitivity.gyroReverse}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        sensitivity: { ...p.sensitivity, gyroReverse: v },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Separate TDM / Arena Sensitivity"
                    value={settings.sensitivity.tdmSeparate}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        sensitivity: { ...p.sensitivity, tdmSeparate: v },
                      }))
                    }
                  />
                </div>

                {/* Sub-category selector */}
                <div className="hr-no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto desktop:flex-wrap">
                  {(
                    [
                      { id: 'camera', label: 'Camera' },
                      { id: 'ads', label: 'ADS Sensitivity' },
                      { id: 'gyro', label: 'Gyroscope' },
                      { id: 'adsGyro', label: 'ADS Gyro' },
                      { id: 'freeLook', label: 'Free Look' },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSensSubTab(sub.id)}
                      className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-black uppercase desktop:px-3 desktop:py-1.5 desktop:text-xs ${
                        sensSubTab === sub.id
                          ? 'bg-[#bae6fd] text-slate-950'
                          : 'border border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#151e29] p-3">
                  {sensSubTab === 'freeLook' ? (
                    <>
                      <SliderRow
                        label="TPP Character & Vehicle"
                        value={settings.sensitivity.freeLook.tppCharVehicle}
                        min={10}
                        max={300}
                        onChange={(v) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            sensitivity: {
                              ...p.sensitivity,
                              presetTier: 'custom',
                              freeLook: { ...p.sensitivity.freeLook, tppCharVehicle: v },
                            },
                          }))
                        }
                      />
                      <SliderRow
                        label="Parachuting Camera"
                        value={settings.sensitivity.freeLook.parachute}
                        min={10}
                        max={300}
                        onChange={(v) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            sensitivity: {
                              ...p.sensitivity,
                              presetTier: 'custom',
                              freeLook: { ...p.sensitivity.freeLook, parachute: v },
                            },
                          }))
                        }
                      />
                      <SliderRow
                        label="FPP Character"
                        value={settings.sensitivity.freeLook.fppChar}
                        min={10}
                        max={300}
                        onChange={(v) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            sensitivity: {
                              ...p.sensitivity,
                              presetTier: 'custom',
                              freeLook: { ...p.sensitivity.freeLook, fppChar: v },
                            },
                          }))
                        }
                      />
                    </>
                  ) : (
                    SCOPE_SENS_FIELDS.map((field) => (
                      <SliderRow
                        key={field.key}
                        label={field.label}
                        value={settings.sensitivity[sensSubTab][field.key]}
                        min={1}
                        max={sensSubTab.includes('gyro') || sensSubTab === 'gyro' ? 400 : 300}
                        onChange={(v) => updateSensMap(sensSubTab, field.key, v)}
                      />
                    ))
                  )}
                </div>

                {/* Share / Import Code Box */}
                <div className="rounded-lg border border-slate-800 bg-[#151e29] p-3">
                  <div className="mb-2 text-xs font-black uppercase text-amber-300">
                    Cloud Share &amp; Import Sensitivity Code
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={shareCodeInput}
                      onChange={(e) => setShareCodeInput(e.target.value)}
                      placeholder="Paste HR-SENS-... code here"
                      className="min-w-[140px] flex-1 rounded border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleExportSens}
                      className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded bg-[#e5a93c] px-3 py-1.5 text-xs font-black uppercase text-slate-950"
                    >
                      {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      Generate &amp; Copy
                    </button>
                    <button
                      type="button"
                      onClick={handleImportSens}
                      className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded border border-sky-400/60 bg-sky-500/15 px-3 py-1.5 text-xs font-black uppercase text-sky-300"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import
                    </button>
                  </div>
                  {shareFeedback && (
                    <p className="mt-1.5 text-[11px] font-semibold text-emerald-300">{shareFeedback}</p>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'pickup' && (
              <div className="space-y-4">
                <section className="rounded-lg border border-slate-800 bg-[#151e29] p-3">
                  <div className="mb-2 border-l-2 border-[#e5a93c] pl-2 text-xs font-black uppercase text-[#e5a93c]">
                    Auto Pick-Up Switches
                  </div>
                  <ToggleRow
                    label="Auto Pick-Up"
                    value={settings.pickup.autoPickup}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        autoLoot: v,
                        pickup: { ...p.pickup, autoPickup: v },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Auto Pick-Up Pistols"
                    value={settings.pickup.autoPickupPistols}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, pickup: { ...p.pickup, autoPickupPistols: v } }))
                    }
                  />
                  <ToggleRow
                    label="Auto Equip Best Scope"
                    value={settings.pickup.autoEquipBestScope}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, pickup: { ...p.pickup, autoEquipBestScope: v } }))
                    }
                  />
                  {(
                    [
                      ['meds', 'Medkits & Bandages'],
                      ['armor', 'Body Armor'],
                      ['helmet', 'Combat Helmet'],
                      ['backpack', 'Backpacks'],
                      ['ammo', 'Ammo Crates'],
                      ['grenades', 'Frag & Smoke Grenades'],
                      ['scopes', 'Scopes & Optics'],
                      ['attachments', 'Attachments & Ext Mags'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <ToggleRow
                      key={k}
                      label={lbl}
                      value={settings.pickup[k]}
                      onChange={(v) =>
                        onUpdateSettings((p) => ({ ...p, pickup: { ...p.pickup, [k]: v } }))
                      }
                    />
                  ))}
                </section>

                <section className="rounded-lg border border-slate-800 bg-[#151e29] p-3">
                  <div className="mb-2 border-l-2 border-[#e5a93c] pl-2 text-xs font-black uppercase text-[#e5a93c]">
                    Auto Pick-Up Carry Limits
                  </div>
                  <SliderRow label="Medkit Cap" value={settings.pickup.caps.medkits} min={1} max={10} unit="" onChange={(v) => onUpdateSettings((p) => ({ ...p, pickup: { ...p.pickup, caps: { ...p.pickup.caps, medkits: v } } }))} />
                  <SliderRow label="5.56mm Ammo Cap" value={settings.pickup.caps.ammo556} min={60} max={420} step={30} unit="" onChange={(v) => onUpdateSettings((p) => ({ ...p, pickup: { ...p.pickup, caps: { ...p.pickup.caps, ammo556: v } } }))} />
                  <SliderRow label="7.62mm Ammo Cap" value={settings.pickup.caps.ammo762} min={60} max={420} step={30} unit="" onChange={(v) => onUpdateSettings((p) => ({ ...p, pickup: { ...p.pickup, caps: { ...p.pickup.caps, ammo762: v } } }))} />
                  <SliderRow label="Frag Grenade Cap" value={settings.pickup.caps.frags} min={1} max={6} unit="" onChange={(v) => onUpdateSettings((p) => ({ ...p, pickup: { ...p.pickup, caps: { ...p.pickup.caps, frags: v } } }))} />
                  <SliderRow label="Smoke Grenade Cap" value={settings.pickup.caps.smokes} min={1} max={6} unit="" onChange={(v) => onUpdateSettings((p) => ({ ...p, pickup: { ...p.pickup, caps: { ...p.pickup.caps, smokes: v } } }))} />
                </section>
              </div>
            )}

            {activeTab === 'graphics' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-400/35 bg-slate-950/85 px-3 py-2">
                  <div>
                    <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                      4.4 Update Graphics &amp; Post-Processing
                    </div>
                    <div className="text-[10px] font-medium text-slate-400">
                      GPU Shader Color Grading · ACES Tone Mapping · FXAA &amp; Dynamic Shadow Maps
                    </div>
                  </div>
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-black text-sky-300">
                    v4.4 HDR
                  </span>
                </div>
                <SegmentedRow
                  label="Graphics Quality"
                  value={settings.graphics.tier}
                  options={[
                    { value: 'smooth', label: 'Smooth' },
                    { value: 'balanced', label: 'Balanced' },
                    { value: 'hd', label: 'HD' },
                    { value: 'hdr', label: 'HDR' },
                    { value: 'uhd', label: 'UHD' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      quality: v === 'smooth' ? 'lite' : v === 'balanced' ? 'balanced' : 'hd',
                      graphics: { ...p.graphics, tier: v },
                    }))
                  }
                />
                <SegmentedRow
                  label="Frame Rate (FPS)"
                  value={settings.graphics.fpsTier}
                  options={[
                    { value: 30, label: '30 FPS' },
                    { value: 40, label: '40 FPS' },
                    { value: 60, label: '60 FPS' },
                    { value: 90, label: '90 FPS' },
                    { value: 120, label: '120 FPS' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      fpsCap: v <= 40 ? 30 : 60,
                      graphics: { ...p.graphics, fpsTier: v },
                    }))
                  }
                />
                <SegmentedRow
                  label="Color Style"
                  value={settings.graphics.style}
                  options={[
                    { value: 'classic', label: 'Classic' },
                    { value: 'colorful', label: 'Colorful' },
                    { value: 'realistic', label: 'Realistic' },
                    { value: 'soft', label: 'Soft' },
                    { value: 'movie', label: 'Movie' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, graphics: { ...p.graphics, style: v } }))
                  }
                />
                <SegmentedRow
                  label="Anti-Aliasing (FXAA)"
                  value={settings.graphics.antiAliasing}
                  accent="cyan"
                  options={[
                    { value: 'close', label: 'Close' },
                    { value: '2x', label: '2x' },
                    { value: '4x', label: '4x' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, graphics: { ...p.graphics, antiAliasing: v } }))
                  }
                />
                <SliderRow
                  label="Brightness"
                  value={settings.graphics.brightness}
                  min={70}
                  max={150}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, graphics: { ...p.graphics, brightness: v } }))
                  }
                />
                <SliderRow
                  label="Render Resolution Scale"
                  value={settings.graphics.renderScale}
                  min={70}
                  max={100}
                  step={5}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, graphics: { ...p.graphics, renderScale: v } }))
                  }
                />
                <SegmentedRow
                  label="Colorblind Filter"
                  value={settings.graphics.colorblindMode}
                  options={[
                    { value: 'normal', label: 'Normal' },
                    { value: 'deuteranopia', label: 'Deutan' },
                    { value: 'protanopia', label: 'Protan' },
                    { value: 'tritanopia', label: 'Tritan' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, graphics: { ...p.graphics, colorblindMode: v } }))
                  }
                />
                <ToggleRow
                  label="Himachal Snowfall Particles"
                  value={settings.snowEnabled}
                  onChange={(v) => onUpdateSettings((p) => ({ ...p, snowEnabled: v }))}
                />
                <ToggleRow
                  label="Dynamic Terrain Shadows"
                  value={settings.shadowsEnabled}
                  onChange={(v) => onUpdateSettings((p) => ({ ...p, shadowsEnabled: v }))}
                />
                <ToggleRow
                  label="Auto-Adjust Graphics"
                  value={settings.graphics.autoAdjustGraphics}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      graphics: { ...p.graphics, autoAdjustGraphics: v },
                    }))
                  }
                />
                <ToggleRow
                  label="Show Live FPS Counter"
                  value={settings.graphics.showFps}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, graphics: { ...p.graphics, showFps: v } }))
                  }
                />
                <ToggleRow
                  label="Notch / Rounded Corner Safe Area"
                  value={settings.graphics.notchSafeArea}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, graphics: { ...p.graphics, notchSafeArea: v } }))
                  }
                />
                <ToggleRow
                  label="Battery Saver (Caps at 30 FPS)"
                  value={settings.graphics.batterySaver}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, graphics: { ...p.graphics, batterySaver: v } }))
                  }
                />
              </div>
            )}

            {activeTab === 'effects' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <SegmentedRow
                  label="Damage & Hit Blood Effect Color"
                  value={settings.basic.damageEffectColor}
                  options={[
                    { value: 'red', label: 'Red' },
                    { value: 'green', label: 'Green' },
                    { value: 'yellow', label: 'Yellow' },
                  ]}
                  onChange={(v) => updateBasic('damageEffectColor', v)}
                />
                <ToggleRow
                  label="Headshot Chime Effect"
                  value={settings.advanced.headshotSound}
                  onChange={(v) => updateAdvanced('headshotSound', v)}
                />
                <ToggleRow
                  label="Auto Mark Enemy Hit Location"
                  value={settings.advanced.autoMarkHitLocation}
                  onChange={(v) => updateAdvanced('autoMarkHitLocation', v)}
                />
              </div>
            )}

            {activeTab === 'crosshair' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <SegmentedRow
                  label="Crosshair Color"
                  value={settings.crosshair.color}
                  options={[
                    { value: 'amber', label: 'Amber' },
                    { value: 'green', label: 'Green' },
                    { value: 'cyan', label: 'Cyan' },
                    { value: 'red', label: 'Red' },
                    { value: 'white', label: 'White' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, crosshair: { ...p.crosshair, color: v } }))
                  }
                />
                <SegmentedRow
                  label="Hitmarker Color"
                  value={settings.crosshair.hitColor}
                  options={[
                    { value: 'red', label: 'Red' },
                    { value: 'green', label: 'Green' },
                    { value: 'yellow', label: 'Yellow' },
                    { value: 'cyan', label: 'Cyan' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, crosshair: { ...p.crosshair, hitColor: v } }))
                  }
                />
                <SliderRow
                  label="Crosshair Scale"
                  value={Math.round(settings.crosshair.size * 100)}
                  min={70}
                  max={140}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      crosshair: { ...p.crosshair, size: v / 100 },
                    }))
                  }
                />
              </div>
            )}

            {activeTab === 'audio' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <SliderRow
                  label="Master Volume"
                  value={settings.audio.masterVolume}
                  min={0}
                  max={100}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      masterVolume: v / 100,
                      audio: { ...p.audio, masterVolume: v },
                    }))
                  }
                />
                <SliderRow
                  label="Gunfire & Footstep SFX"
                  value={settings.audio.sfxVolume}
                  min={0}
                  max={100}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, audio: { ...p.audio, sfxVolume: v } }))
                  }
                />
                <SliderRow
                  label="UI Click & Ping Volume"
                  value={settings.audio.uiVolume}
                  min={0}
                  max={100}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, audio: { ...p.audio, uiVolume: v } }))
                  }
                />
                <SliderRow
                  label="Voice Chat & Radio Pack"
                  value={settings.audio.voiceVolume}
                  min={0}
                  max={100}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, audio: { ...p.audio, voiceVolume: v } }))
                  }
                />
                <SegmentedRow
                  label="Voice Channel"
                  value={settings.voiceChannel}
                  options={[
                    { value: 'team', label: 'Team' },
                    { value: 'all', label: 'All' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      voiceChannel: v,
                      audio: { ...p.audio, voiceChannel: v },
                    }))
                  }
                />
                <SegmentedRow
                  label="Sound Quality"
                  value={settings.audio.soundQuality}
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'high', label: 'High' },
                    { value: 'ultra', label: 'Ultra' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, audio: { ...p.audio, soundQuality: v } }))
                  }
                />
                <ToggleRow
                  label="Footstep & Gunfire Visual Radar"
                  value={settings.audio.soundVisualization}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, audio: { ...p.audio, soundVisualization: v } }))
                  }
                />
              </div>
            )}

            {activeTab === 'vehicle' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <SegmentedRow
                  label="Vehicle Control Layout"
                  value={settings.vehicle.layout}
                  options={[
                    { value: 1, label: 'Layout 1 (Buttons)' },
                    { value: 2, label: 'Layout 2 (Single Stick)' },
                    { value: 3, label: 'Layout 3 (Split)' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, vehicle: { ...p.vehicle, layout: v } }))
                  }
                />
                <SliderRow
                  label="Vehicle Camera Sensitivity"
                  value={settings.vehicle.cameraSensitivity}
                  min={50}
                  max={160}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      vehicle: { ...p.vehicle, cameraSensitivity: v },
                    }))
                  }
                />
                <ToggleRow
                  label="Camera Rotation while Driving"
                  value={settings.vehicle.cameraRotationWhileDriving}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      vehicle: { ...p.vehicle, cameraRotationWhileDriving: v },
                    }))
                  }
                />
              </div>
            )}

            {activeTab === 'scope' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <SegmentedRow
                  label="Default Perspective"
                  value={settings.hudExtras.viewPerspective}
                  options={[
                    { value: 'tpp', label: 'TPP' },
                    { value: 'fpp', label: 'FPP' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      hudExtras: { ...p.hudExtras, viewPerspective: v },
                    }))
                  }
                />
                <SegmentedRow
                  label="Default Optic Magnification"
                  value={settings.hudExtras.activeScope}
                  options={SCOPE_MAGNIFICATIONS.map((s) => ({ value: s.id, label: s.label }))}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      hudExtras: { ...p.hudExtras, activeScope: v },
                    }))
                  }
                />
                <ToggleRow
                  label="Top Tactical Compass"
                  value={settings.hudExtras.compassEnabled}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      hudExtras: { ...p.hudExtras, compassEnabled: v },
                    }))
                  }
                />
                <SliderRow
                  label="Minimap Opacity"
                  value={settings.hudExtras.minimapOpacity}
                  min={40}
                  max={100}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      hudExtras: { ...p.hudExtras, minimapOpacity: v },
                    }))
                  }
                />
              </div>
            )}

            {activeTab === 'vibration' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <ToggleRow
                  label="Haptic Vibration Feedback"
                  value={settings.vibration.enabled}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, vibration: { ...p.vibration, enabled: v } }))
                  }
                />
                <SegmentedRow
                  label="Vibration Intensity"
                  value={settings.vibration.intensity}
                  options={[
                    { value: 'light', label: 'Light' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'strong', label: 'Strong' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, vibration: { ...p.vibration, intensity: v } }))
                  }
                />
                <ToggleRow label="Weapon Fire Haptics" value={settings.vibration.shooting} onChange={(v) => onUpdateSettings((p) => ({ ...p, vibration: { ...p.vibration, shooting: v } }))} />
                <ToggleRow label="Hit & Damage Haptics" value={settings.vibration.damage} onChange={(v) => onUpdateSettings((p) => ({ ...p, vibration: { ...p.vibration, damage: v } }))} />
                <ToggleRow label="Vehicle Horn & Impact" value={settings.vibration.vehicle} onChange={(v) => onUpdateSettings((p) => ({ ...p, vibration: { ...p.vibration, vehicle: v } }))} />
              </div>
            )}

            {activeTab === 'privacy' && (
              <div className="space-y-2 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <ToggleRow label="Hide Online Status" value={settings.privacy.hideOnlineStatus} onChange={(v) => onUpdateSettings((p) => ({ ...p, privacy: { ...p.privacy, hideOnlineStatus: v } }))} />
                <ToggleRow label="Hide Match Career Results" value={settings.privacy.hideMatchHistory} onChange={(v) => onUpdateSettings((p) => ({ ...p, privacy: { ...p.privacy, hideMatchHistory: v } }))} />
                <ToggleRow label="Allow Friend Requests" value={settings.privacy.allowFriendRequests} onChange={(v) => onUpdateSettings((p) => ({ ...p, privacy: { ...p.privacy, allowFriendRequests: v } }))} />
                <ToggleRow label="Allow Clan Invites" value={settings.privacy.allowClanInvites} onChange={(v) => onUpdateSettings((p) => ({ ...p, privacy: { ...p.privacy, allowClanInvites: v } }))} />
                <ToggleRow label="Allow Spectators" value={settings.privacy.allowSpectators} onChange={(v) => onUpdateSettings((p) => ({ ...p, privacy: { ...p.privacy, allowSpectators: v } }))} />
              </div>
            )}

            {activeTab === 'language' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <SegmentedRow
                  label="UI Text Language"
                  value={settings.language.uiLanguage}
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'hi', label: 'Hinglish / Hindi' },
                    { value: 'pahadi', label: 'Pahadi' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, language: { ...p.language, uiLanguage: v } }))
                  }
                />
                <SegmentedRow
                  label="Matchmaking Region"
                  value={settings.language.serverRegion}
                  options={[
                    { value: 'in_himachal', label: 'India · Himachal' },
                    { value: 'asia', label: 'Asia' },
                    { value: 'middle_east', label: 'Middle East' },
                  ]}
                  onChange={(v) =>
                    onUpdateSettings((p) => ({ ...p, language: { ...p.language, serverRegion: v } }))
                  }
                />
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-2 rounded-lg border border-slate-800 bg-[#151e29] p-3">
                <ToggleRow label="Friend Online Alerts" value={settings.notifications.friendOnline} onChange={(v) => onUpdateSettings((p) => ({ ...p, notifications: { ...p.notifications, friendOnline: v } }))} />
                <ToggleRow label="Squad Invite Popups" value={settings.notifications.teamInvite} onChange={(v) => onUpdateSettings((p) => ({ ...p, notifications: { ...p.notifications, teamInvite: v } }))} />
                <ToggleRow label="Match Start & Plane Boarding" value={settings.notifications.matchStart} onChange={(v) => onUpdateSettings((p) => ({ ...p, notifications: { ...p.notifications, matchStart: v } }))} />
                <ToggleRow label="Royal Pass & Mission Rewards" value={settings.notifications.eventsRewards} onChange={(v) => onUpdateSettings((p) => ({ ...p, notifications: { ...p.notifications, eventsRewards: v } }))} />
              </div>
            )}

            {activeTab === 'downloads' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-black uppercase text-amber-300">
                      Offline Himachal Resource Packs
                    </div>
                    <p className="text-xs text-slate-400">
                      Cached PWA stores: {cacheCount ?? '...'} active offline pack(s). All assets work in remote areas without network.
                    </p>
                  </div>
                </div>
                {(
                  [
                    { key: 'himachal_hd', title: 'Himachal Pradesh 13-District HD Map', size: '48 MB · Installed' },
                    { key: 'voice_packs', title: 'Hindi / Pahadi / English Tactical Voice Pack', size: '12 MB · Installed' },
                    { key: 'tdm_arenas', title: 'TDM Warehouse, Hangar & Training Range', size: '24 MB · Installed' },
                  ] as const
                ).map((pack) => (
                  <div
                    key={pack.key}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white">{pack.title}</div>
                      <div className="text-[11px] text-slate-400">{pack.size}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerPackRefresh(pack.key)}
                      className="flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {packProgress[pack.key] === 100 ? 'Verify / Cached' : `${packProgress[pack.key]}%`}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'account' && (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#151e29] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase text-slate-400">Active Warrior Profile</div>
                    <div className="text-base font-black text-white">
                      {user ? `${user.name} (Lv.${user.level} · ${user.district})` : 'Not Signed In'}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          onLogout();
                          onClose();
                        }}
                        className="flex items-center gap-1.5 rounded border border-rose-500/60 bg-rose-950/50 px-4 py-2 text-xs font-black uppercase text-rose-300"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Log Out
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAuth();
                        }}
                        className="rounded bg-[#e5a93c] px-4 py-2 text-xs font-black uppercase text-slate-950"
                      >
                        Sign In / Register
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => setFaqOpen((v) => !v)}
                    className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-sky-400" />
                    Customer Service &amp; Controls FAQ
                  </button>
                  <span className="text-[11px] text-slate-500">
                    100% Free-to-Play Himachal Pradesh Edition · No Real-Money Payments
                  </span>
                </div>

                {faqOpen && (
                  <div className="rounded border border-slate-700 bg-slate-950 p-3 text-xs text-slate-300">
                    <p className="font-bold text-amber-300">Quick Help:</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px]">
                      <li>Mobile 360° Aim: Drag anywhere on the screen outside buttons.</li>
                      <li>Gyroscope: Enable Scope On or Always On under Sensitivity (grants tilt aiming on phones).</li>
                      <li>Offline Mode: Automatic fallback in low-signal Himachal valleys; scores sync once online.</li>
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Vertical Tab Sidebar (BGMI style) */}
          <div className="hr-no-scrollbar flex shrink-0 flex-row gap-1 overflow-x-auto border-t border-slate-800 bg-[#0d131c] p-1.5 wide:w-36 wide:flex-col wide:overflow-y-auto wide:border-l wide:border-t-0 desktop:w-44 desktop:p-2">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded px-2.5 py-1.5 text-left text-[11px] font-extrabold tracking-wide transition wide:whitespace-normal desktop:px-3 desktop:py-2 desktop:text-xs ${
                  activeTab === tab.id
                    ? 'bg-[#e5a93c] text-slate-950 shadow'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
