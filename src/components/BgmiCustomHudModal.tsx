import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, RotateCcw, Upload, X } from 'lucide-react';
import { ControlButtonIcon } from './ControlIcons.tsx';
import {
  decodeShareCode,
  encodeShareCode,
  MOBILE_PRESET_LAYOUTS,
  type ControlLayoutItem,
  type FingerPreset,
  type MobileControlId,
} from '../shared/types.ts';

interface BgmiCustomHudModalProps {
  open: boolean;
  fingerPreset: FingerPreset;
  activeSlot: 0 | 1 | 2;
  layoutSlots: [
    Record<MobileControlId, ControlLayoutItem>,
    Record<MobileControlId, ControlLayoutItem>,
    Record<MobileControlId, ControlLayoutItem>,
  ];
  isRotatedPortrait?: boolean;
  onSave: (
    preset: FingerPreset,
    slotIndex: 0 | 1 | 2,
    layout: Record<MobileControlId, ControlLayoutItem>
  ) => void;
  onClose: () => void;
}

const FINGER_OPTIONS: Array<{ id: FingerPreset; label: string }> = [
  { id: '2finger', label: '2 Finger' },
  { id: '3finger', label: '3 Finger' },
  { id: '4finger', label: '4 Finger' },
  { id: '5finger', label: '5 Finger' },
  { id: '6finger', label: '6 Finger' },
];

export const BgmiCustomHudModal: React.FC<BgmiCustomHudModalProps> = ({
  open,
  fingerPreset,
  activeSlot,
  layoutSlots,
  isRotatedPortrait = false,
  onSave,
  onClose,
}) => {
  const [slotIndex, setSlotIndex] = useState<0 | 1 | 2>(activeSlot);
  const [preset, setPreset] = useState<FingerPreset>(fingerPreset);
  const [previewMode, setPreviewMode] = useState<'tpp' | 'fpp' | 'tdm'>('tpp');
  const [draft, setDraft] = useState<Record<MobileControlId, ControlLayoutItem>>(() => ({
    ...layoutSlots[activeSlot],
  }));
  const [selectedId, setSelectedId] = useState<MobileControlId>('fire_left');
  const [shareCode, setShareCode] = useState('');
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [mobileScale, setMobileScale] = useState(1);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragIdRef = useRef<MobileControlId | null>(null);

  useEffect(() => {
    if (!open) return;
    setSlotIndex(activeSlot);
    setPreset(fingerPreset);
    setDraft({ ...layoutSlots[activeSlot] });
    setShareMsg(null);
  }, [open, activeSlot, fingerPreset, layoutSlots]);

  useEffect(() => {
    if (!open) return;
    const updateScale = () => {
      const w = isRotatedPortrait ? window.innerHeight : window.innerWidth;
      const h = isRotatedPortrait ? window.innerWidth : window.innerHeight;
      setMobileScale(Math.min(1, Math.max(0.62, Math.min(w / 760, h / 410))));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    window.addEventListener('orientationchange', updateScale);
    return () => {
      window.removeEventListener('resize', updateScale);
      window.removeEventListener('orientationchange', updateScale);
    };
  }, [open, isRotatedPortrait]);

  if (!open) return null;

  const selectedItem = draft[selectedId];

  const handleSelectSlot = (nextSlot: 0 | 1 | 2) => {
    setSlotIndex(nextSlot);
    setDraft({ ...layoutSlots[nextSlot] });
    setShareMsg(`Loaded Layout ${nextSlot + 1}`);
  };

  const applyFingerPreset = (nextPreset: FingerPreset) => {
    setPreset(nextPreset);
    setDraft({ ...MOBILE_PRESET_LAYOUTS[nextPreset] });
    setShareMsg(`Applied ${nextPreset.replace('finger', '-Finger')} template`);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const id = dragIdRef.current;
    if (!id || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawX = isRotatedPortrait
      ? (e.clientY - rect.top) / rect.height
      : (e.clientX - rect.left) / rect.width;
    const rawY = isRotatedPortrait
      ? (rect.right - e.clientX) / rect.width
      : (e.clientY - rect.top) / rect.height;
    const xPct = Math.max(4, Math.min(96, rawX * 100));
    const yPct = Math.max(8, Math.min(94, rawY * 100));
    setDraft((prev) => ({
      ...prev,
      [id]: { ...prev[id], xPct: Math.round(xPct), yPct: Math.round(yPct) },
    }));
  };

  const handleExport = async () => {
    const code = encodeShareCode('HR-HUD', { preset, layout: draft });
    setShareCode(code);
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setShareMsg('HUD layout share code copied!');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setShareMsg('Generated HUD share code below.');
    }
  };

  const handleImport = () => {
    const parsed = decodeShareCode<{
      preset?: FingerPreset;
      layout?: Record<MobileControlId, ControlLayoutItem>;
    }>(shareCode, 'HR-HUD');
    if (!parsed || !parsed.layout) {
      setShareMsg('Invalid HUD code (must start with HR-HUD-).');
      return;
    }
    if (parsed.preset) setPreset(parsed.preset);
    setDraft({ ...MOBILE_PRESET_LAYOUTS[parsed.preset ?? preset], ...parsed.layout });
    setShareMsg('Imported HUD layout!');
  };

  return (
    <div className="hr-safe-inset fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0b1118] text-slate-100">
      {/* Top BGMI Toolbar (single scrollable selector row + pinned Save/Reset/Close) */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-[#101720] px-2.5 py-1.5 desktop:px-3 desktop:py-2">
        <div className="hr-no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          <div className="flex shrink-0 overflow-hidden rounded border border-slate-700 bg-slate-950">
            {([0, 1, 2] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectSlot(idx)}
                className={`whitespace-nowrap px-2 py-1 text-[10px] font-black uppercase desktop:px-2.5 desktop:text-[11px] ${
                  slotIndex === idx ? 'bg-[#e5a93c] text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                L{idx + 1}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 overflow-hidden rounded border border-slate-700 bg-slate-950">
            {(
              [
                { id: 'tpp', label: 'TPP' },
                { id: 'fpp', label: 'FPP' },
                { id: 'tdm', label: 'TDM' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPreviewMode(m.id)}
                className={`whitespace-nowrap px-2 py-1 text-[10px] font-bold desktop:px-2.5 desktop:text-[11px] ${
                  previewMode === m.id ? 'bg-[#bae6fd] text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {FINGER_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => applyFingerPreset(f.id)}
                className={`whitespace-nowrap rounded border px-1.5 py-1 text-[9.5px] font-black uppercase desktop:px-2 desktop:text-[10px] ${
                  preset === f.id
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                {f.label.replace(' Finger', 'F')}
              </button>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyFingerPreset(preset)}
            className="flex items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-bold text-slate-300 hover:text-white desktop:px-2.5 desktop:text-xs"
          >
            <RotateCcw className="h-3 w-3 shrink-0 desktop:h-3.5 desktop:w-3.5" />
            <span className="hidden wide:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(preset, slotIndex, draft);
              onClose();
            }}
            className="whitespace-nowrap rounded bg-[#e5a93c] px-3 py-1 text-[10.5px] font-black uppercase text-slate-950 hover:bg-amber-400 desktop:px-4 desktop:text-xs"
          >
            Save
          </button>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Exit Custom HUD"
          >
            <X className="h-4 w-4 desktop:h-5 desktop:w-5" />
          </button>
        </div>
      </div>

      {/* Selected Control Inspector + Share Bar (compact single scrollable row) */}
      <div className="hr-no-scrollbar flex shrink-0 items-center justify-between gap-2.5 overflow-x-auto border-b border-slate-800 bg-[#141c26] px-2.5 py-1 text-[11px] desktop:px-3 desktop:py-1.5 desktop:text-xs">
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="whitespace-nowrap font-black uppercase text-amber-300">
            {selectedItem.label}
          </span>
          <label className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            <span className="text-[10px] text-slate-400">Size {Math.round(selectedItem.scale * 100)}%</span>
            <input
              type="range"
              min={60}
              max={160}
              value={Math.round(selectedItem.scale * 100)}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  [selectedId]: { ...prev[selectedId], scale: Number(e.target.value) / 100 },
                }))
              }
              className="w-16 accent-amber-400 desktop:w-24"
            />
          </label>
          <label className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            <span className="text-[10px] text-slate-400">
              Alpha {Math.round((selectedItem.opacity ?? 0.9) * 100)}%
            </span>
            <input
              type="range"
              min={15}
              max={100}
              value={Math.round((selectedItem.opacity ?? 0.9) * 100)}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  [selectedId]: { ...prev[selectedId], opacity: Number(e.target.value) / 100 },
                }))
              }
              className="w-16 accent-sky-400 desktop:w-24"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                [selectedId]: { ...prev[selectedId], visible: prev[selectedId].visible === false },
              }))
            }
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-slate-200 desktop:py-1 desktop:text-[11px]"
          >
            {selectedItem.visible === false ? (
              <>
                <EyeOff className="h-3 w-3 text-rose-400" /> Hidden
              </>
            ) : (
              <>
                <Eye className="h-3 w-3 text-emerald-400" /> Visible
              </>
            )}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <input
            type="text"
            value={shareCode}
            onChange={(e) => setShareCode(e.target.value)}
            placeholder="HR-HUD-... code"
            className="w-28 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-200 desktop:w-36 desktop:py-1 desktop:text-[11px]"
          />
          <button
            type="button"
            onClick={handleExport}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-slate-700 desktop:px-2.5 desktop:py-1 desktop:text-[11px]"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            Share
          </button>
          <button
            type="button"
            onClick={handleImport}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-sky-300 hover:bg-slate-700 desktop:px-2.5 desktop:py-1 desktop:text-[11px]"
          >
            <Upload className="h-3 w-3" />
            Import
          </button>
          {shareMsg && <span className="whitespace-nowrap text-[10px] font-semibold text-emerald-300">{shareMsg}</span>}
        </div>
      </div>

      {/* Interactive Drag Canvas */}
      <div
        ref={stageRef}
        onPointerMove={handleStagePointerMove}
        onPointerUp={() => {
          dragIdRef.current = null;
        }}
        onPointerCancel={() => {
          dragIdRef.current = null;
        }}
        className="relative flex-1 touch-none select-none overflow-hidden bg-gradient-to-b from-[#1e2d3b] via-[#1b2920] to-[#121922]"
      >
        {/* Reference Horizon & Grid */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-white/10" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-white/10" />
        <div className="pointer-events-none absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-slate-300 desktop:left-4 desktop:top-3 desktop:text-[11px]">
          Drag any button to reposition · Preview: {previewMode.toUpperCase()}
        </div>

        {(Object.values(draft) as ControlLayoutItem[]).map((item) => {
          const isSelected = selectedId === item.id;
          const isHidden = item.visible === false;
          const isFire = item.id === 'fire_left' || item.id === 'fire_right';
          const isJoy = item.id === 'joystick';
          const basePx = isJoy ? 92 : isFire ? 62 : 48;
          const rawPx = Math.round(basePx * item.scale * mobileScale);
          const sizePx = isJoy ? Math.max(58, rawPx) : isFire ? Math.max(44, rawPx) : Math.max(38, rawPx);
          const halfPx = Math.ceil(sizePx / 2) + 4;
          return (
            <button
              key={item.id}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                dragIdRef.current = item.id;
                setSelectedId(item.id);
              }}
              style={{
                left: `clamp(${halfPx}px, ${item.xPct}%, calc(100% - ${halfPx}px))`,
                top: `clamp(${halfPx}px, ${item.yPct}%, calc(100% - ${halfPx}px))`,
                width: `${sizePx}px`,
                height: `${sizePx}px`,
                transform: 'translate(-50%, -50%)',
                opacity: isHidden ? 0.25 : item.opacity ?? 0.9,
              }}
              className={`absolute flex cursor-grab flex-col items-center justify-center rounded-full border-2 text-center active:cursor-grabbing ${
                isSelected
                  ? 'z-20 border-[#f5b922] bg-amber-500/30 text-white shadow-[0_0_16px_rgba(245,185,34,0.55)] ring-2 ring-amber-400/70'
                  : isFire || isJoy
                  ? 'z-10 border-amber-400/90 bg-slate-950/82 text-amber-200 shadow-[0_0_14px_rgba(245,158,11,0.35)] ring-2 ring-amber-300/30'
                  : 'z-10 border-slate-200/80 bg-slate-950/80 text-white'
              }`}
              title={item.label}
            >
              {isJoy ? (
                <>
                  <div className="pointer-events-none absolute inset-2 rounded-full border border-slate-400/40" />
                  <span className="pointer-events-none absolute top-1 text-[7px] leading-none text-amber-300">
                    ▲
                  </span>
                  <span className="pointer-events-none absolute bottom-1 text-[7px] leading-none text-amber-300">
                    ▼
                  </span>
                  <span className="pointer-events-none absolute left-1 text-[7px] leading-none text-amber-300">
                    ◄
                  </span>
                  <span className="pointer-events-none absolute right-1 text-[7px] leading-none text-amber-300">
                    ►
                  </span>
                  <div className="h-8 w-8 rounded-full border-2 border-amber-200/80 bg-slate-900/90" />
                </>
              ) : isFire ? (
                <>
                  <span className="pointer-events-none absolute inset-1 rounded-full border border-amber-200/50" />
                  <ControlButtonIcon id={item.id} className="h-[64%] w-[64%]" />
                </>
              ) : (
                <>
                  <ControlButtonIcon id={item.id} className="h-[48%] w-[48%]" />
                  <span className="mt-0.5 whitespace-nowrap px-0.5 text-[6.5px] font-black uppercase leading-none tracking-tighter text-slate-200">
                    {item.label}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
