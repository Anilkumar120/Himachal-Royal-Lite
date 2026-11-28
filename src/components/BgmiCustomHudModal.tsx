import React, { useRef, useState } from 'react';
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

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragIdRef = useRef<MobileControlId | null>(null);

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
    const xPct = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(8, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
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
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0b1118] text-slate-100">
      {/* Top BGMI Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#101720] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex overflow-hidden rounded border border-slate-700 bg-slate-950">
            {([0, 1, 2] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectSlot(idx)}
                className={`px-2.5 py-1 text-[11px] font-black uppercase ${
                  slotIndex === idx ? 'bg-[#e5a93c] text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Layout {idx + 1}
              </button>
            ))}
          </div>

          <div className="flex overflow-hidden rounded border border-slate-700 bg-slate-950">
            {(
              [
                { id: 'tpp', label: 'Classic TPP' },
                { id: 'fpp', label: 'Classic FPP' },
                { id: 'tdm', label: 'TDM Arena' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPreviewMode(m.id)}
                className={`px-2.5 py-1 text-[11px] font-bold ${
                  previewMode === m.id ? 'bg-[#bae6fd] text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            {FINGER_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => applyFingerPreset(f.id)}
                className={`rounded border px-2 py-1 text-[10px] font-black uppercase ${
                  preset === f.id
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => applyFingerPreset(preset)}
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(preset, slotIndex, draft);
              onClose();
            }}
            className="rounded bg-[#e5a93c] px-4 py-1 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
          >
            Save
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Exit Custom HUD"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Selected Control Inspector + Share Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#141c26] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-black uppercase text-amber-300">
            Selected: {selectedItem.label}
          </span>
          <label className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400">Size {Math.round(selectedItem.scale * 100)}%</span>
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
              className="w-24 accent-amber-400"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400">
              Opacity {Math.round((selectedItem.opacity ?? 0.9) * 100)}%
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
              className="w-24 accent-sky-400"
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
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-200"
          >
            {selectedItem.visible === false ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-rose-400" /> Hidden
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-emerald-400" /> Visible
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            value={shareCode}
            onChange={(e) => setShareCode(e.target.value)}
            placeholder="HR-HUD-... code"
            className="w-36 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-200"
          />
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-slate-700"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            Share
          </button>
          <button
            type="button"
            onClick={handleImport}
            className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:bg-slate-700"
          >
            <Upload className="h-3 w-3" />
            Import
          </button>
          {shareMsg && <span className="text-[11px] font-semibold text-emerald-300">{shareMsg}</span>}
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
        <div className="pointer-events-none absolute left-4 top-3 rounded bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-slate-300">
          Drag any button to reposition · Preview: {previewMode.toUpperCase()}
        </div>

        {(Object.values(draft) as ControlLayoutItem[]).map((item) => {
          const isSelected = selectedId === item.id;
          const isHidden = item.visible === false;
          const isFire = item.id === 'fire_left' || item.id === 'fire_right';
          const isJoy = item.id === 'joystick';
          const basePx = isJoy ? 92 : isFire ? 62 : 48;
          const rawPx = Math.round(basePx * item.scale);
          const sizePx = isJoy || isFire ? rawPx : Math.max(46, rawPx);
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
                left: `${item.xPct}%`,
                top: `${item.yPct}%`,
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
