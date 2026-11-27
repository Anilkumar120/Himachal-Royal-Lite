import React from 'react';
import type { WeaponId } from '../shared/types.ts';

interface WeaponSilhouetteProps {
  weaponId: WeaponId;
  className?: string;
}

export const WeaponSilhouette: React.FC<WeaponSilhouetteProps> = ({
  weaponId,
  className = 'h-7 w-24',
}) => {
  switch (weaponId) {
    case 'akm47':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Wooden angled stock */}
          <path d="M6 17 L28 14 L28 24 L8 29 Z" fill="#92400e" stroke="#f59e0b" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* Receiver & dust cover */}
          <rect x="28" y="13" width="38" height="9" rx="1.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
          {/* Wood handguard */}
          <rect x="66" y="14" width="20" height="6" rx="1" fill="#b45309" />
          {/* Exposed barrel, gas block & front sight post */}
          <rect x="86" y="14.5" width="24" height="2.4" fill="#475569" />
          <rect x="68" y="12" width="18" height="2" fill="#334155" />
          <path d="M101 14.5 L103 9 L105 14.5 Z" fill="#64748b" />
          {/* Slant muzzle brake */}
          <rect x="110" y="14" width="5" height="3.2" fill="#94a3b8" />
          {/* Pistol grip */}
          <path d="M34 22 L41 22 L38 33 L32 32 Z" fill="#78350f" />
          {/* Trigger guard */}
          <path d="M41 22 L49 22 L47 26 L40 26" stroke="#64748b" strokeWidth="1.2" />
          {/* Iconic curved 7.62 banana magazine */}
          <path d="M52 22 L61 22 C63 29 66 34 71 37 L63 39 C58 35 54 29 52 22 Z" fill="#d97706" stroke="#fde68a" strokeOpacity="0.4" strokeWidth="0.7" />
        </svg>
      );

    case 'm416lite':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Collapsible tactical buttstock & buffer tube */}
          <rect x="24" y="14.5" width="12" height="4" fill="#334155" />
          <path d="M7 13 L25 14 L25 23 L10 28 L7 25 Z" fill="#1e293b" stroke="#64748b" strokeWidth="0.8" />
          {/* Upper/Lower AR receiver & top Picatinny rail */}
          <rect x="35" y="13" width="32" height="9" rx="1" fill="#334155" stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="36" y="11" width="54" height="2" fill="#475569" />
          {/* Holographic / Red-dot optic */}
          <rect x="44" y="6.5" width="12" height="4.5" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
          <circle cx="50" cy="8.7" r="1.1" fill="#ef4444" />
          {/* Quad-rail handguard */}
          <rect x="67" y="13" width="25" height="6.5" rx="1" fill="#1e293b" stroke="#64748b" strokeWidth="0.7" />
          <line x1="70" y1="15" x2="89" y2="15" stroke="#64748b" strokeDasharray="2 2" strokeWidth="1" />
          {/* Barrel + tactical muzzle comp */}
          <rect x="92" y="14.6" width="19" height="2.4" fill="#64748b" />
          <rect x="111" y="13.8" width="5" height="4" rx="0.5" fill="#94a3b8" />
          {/* Angled vertical grip & pistol grip */}
          <path d="M38 22 L44 22 L41 33 L35 32 Z" fill="#0f172a" />
          <path d="M75 19.5 L80 19.5 L78 28 L74 28 Z" fill="#0f172a" />
          {/* 5.56 curved STANAG magazine */}
          <path d="M55 22 L63 22 L65 35 L57 36 Z" fill="#475569" stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="0.7" />
        </svg>
      );

    case 'scarl':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Ugg-boot folding tan stock */}
          <path d="M6 14 L29 13 L29 22 L15 27 L6 27 Z" fill="#ca8a04" stroke="#fde047" strokeOpacity="0.4" strokeWidth="0.8" />
          {/* Monolithic heavy SCAR upper receiver */}
          <rect x="29" y="12" width="56" height="9.5" rx="1.2" fill="#eab308" stroke="#fef08a" strokeOpacity="0.4" strokeWidth="0.8" />
          <rect x="30" y="10.2" width="55" height="1.8" fill="#713f12" />
          {/* Flip sights + Holo */}
          <rect x="45" y="6.5" width="11" height="3.8" rx="0.8" fill="#1e293b" stroke="#fbbf24" strokeWidth="0.7" />
          {/* Lower receiver */}
          <rect x="36" y="21.5" width="29" height="3.2" fill="#a16207" />
          {/* Barrel + tri-prong flash hider */}
          <rect x="85" y="14.5" width="23" height="2.6" fill="#334155" />
          <rect x="108" y="13.8" width="6" height="4" fill="#64748b" />
          <rect x="81" y="8.5" width="3" height="3.5" fill="#334155" />
          {/* Pistol grip & magazine */}
          <path d="M37 24.5 L43 24.5 L40 34 L34 33 Z" fill="#1e293b" />
          <path d="M55 24.5 L63 24.5 L64 36 L56 36.5 Z" fill="#854d0e" stroke="#fde047" strokeOpacity="0.35" strokeWidth="0.7" />
        </svg>
      );

    case 'ump45':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Folding skeleton SMG stock */}
          <path d="M10 14 L32 13 L32 21 L12 24 Z" fill="none" stroke="#64748b" strokeWidth="2.4" />
          <line x1="11" y1="14" x2="11" y2="24" stroke="#94a3b8" strokeWidth="3" />
          {/* Compact polymer receiver */}
          <rect x="32" y="12" width="44" height="10" rx="1.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="34" y="10.2" width="40" height="1.8" fill="#475569" />
          {/* Red dot */}
          <rect x="46" y="7" width="9" height="3.2" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.7" />
          {/* Shrouded barrel + suppressor/brake */}
          <rect x="76" y="14" width="16" height="4.5" fill="#334155" />
          <rect x="92" y="13" width="15" height="6.2" rx="1" fill="#0f172a" stroke="#64748b" strokeWidth="0.7" />
          {/* Pistol grip & angled foregrip */}
          <path d="M35 22 L41 22 L38 33 L32 32 Z" fill="#0f172a" />
          <path d="M65 22 L70 22 L68 28 L64 28 Z" fill="#334155" />
          {/* Long straight .45 ACP stick mag */}
          <path d="M51 22 L57 22 L59 38 L53 38.5 Z" fill="#334155" stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="0.7" />
        </svg>
      );

    case 'm249':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Heavy tubular LMG stock */}
          <path d="M6 15 L26 14 L26 23 L10 27 L6 24 Z" fill="#15803d" stroke="#86efac" strokeOpacity="0.35" strokeWidth="0.8" />
          {/* Long SAW feed-tray receiver + top carry handle */}
          <rect x="26" y="12.5" width="42" height="10" rx="1.2" fill="#166534" stroke="#86efac" strokeOpacity="0.45" strokeWidth="0.8" />
          <path d="M40 12.5 L42 7 L56 7 L58 12.5" stroke="#94a3b8" strokeWidth="1.8" />
          {/* Vented barrel heat shroud */}
          <rect x="68" y="13.5" width="26" height="6.5" rx="1" fill="#1e293b" stroke="#64748b" strokeWidth="0.7" />
          <circle cx="74" cy="16.5" r="1.2" fill="#0f172a" />
          <circle cx="80" cy="16.5" r="1.2" fill="#0f172a" />
          <circle cx="86" cy="16.5" r="1.2" fill="#0f172a" />
          {/* Heavy fluted LMG barrel & muzzle */}
          <rect x="94" y="14.5" width="18" height="2.6" fill="#64748b" />
          <rect x="112" y="13.8" width="5" height="4" fill="#94a3b8" />
          {/* Folded/Deployed front bipod */}
          <line x1="88" y1="20" x2="96" y2="33" stroke="#94a3b8" strokeWidth="1.6" />
          <line x1="88" y1="20" x2="82" y2="33" stroke="#64748b" strokeWidth="1.4" />
          {/* 100-round ammo box drum + brass ammo belt */}
          <rect x="46" y="22.5" width="17" height="12.5" rx="1.5" fill="#14532d" stroke="#fbbf24" strokeOpacity="0.55" strokeWidth="0.8" />
          <rect x="48" y="18" width="8" height="4.5" fill="#fbbf24" />
          {/* Pistol grip */}
          <path d="M29 22.5 L35 22.5 L32 33 L27 32 Z" fill="#0f172a" />
        </svg>
      );

    case 's12k':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Tactical buttstock */}
          <path d="M6 15 L28 14 L28 22 L10 27 L6 24 Z" fill="#450a0a" stroke="#f87171" strokeOpacity="0.35" strokeWidth="0.8" />
          {/* Heavy AK-style shotgun receiver */}
          <rect x="28" y="13" width="38" height="9.5" rx="1.2" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
          {/* Ribbed polymer handguard */}
          <rect x="66" y="13.5" width="22" height="6.5" rx="1" fill="#7f1d1d" />
          {/* Thick 12-gauge barrel + duckbill choke */}
          <rect x="88" y="14" width="22" height="3.8" fill="#475569" />
          <rect x="110" y="13.2" width="5" height="5.2" fill="#94a3b8" />
          {/* Pistol grip */}
          <path d="M32 22.5 L38 22.5 L35 33 L30 32 Z" fill="#0f172a" />
          {/* Wide 12-gauge box magazine */}
          <path d="M51 22.5 L62 22.5 L64 36 L52 36.5 Z" fill="#7f1d1d" stroke="#fca5a5" strokeOpacity="0.45" strokeWidth="0.8" />
        </svg>
      );

    case 'kar98k':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Classic Mauser walnut full-length stock */}
          <path d="M5 18 L28 15 L44 15 L84 15 L84 19 L46 21 L28 24 L8 28 Z" fill="#78350f" stroke="#d97706" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* Steel bolt-action receiver + turned-down bolt knob */}
          <rect x="34" y="12.5" width="22" height="3.2" fill="#475569" />
          <circle cx="42" cy="17.5" r="2.2" fill="#cbd5e1" />
          {/* 8x Sniper Scope */}
          <rect x="32" y="6.5" width="32" height="4" rx="1" fill="#0f172a" stroke="#fbbf24" strokeWidth="0.7" />
          <rect x="61" y="5.5" width="7" height="6" rx="0.8" fill="#1e293b" stroke="#fbbf24" strokeWidth="0.7" />
          <rect x="38" y="10.5" width="2.5" height="2.2" fill="#64748b" />
          <rect x="52" y="10.5" width="2.5" height="2.2" fill="#64748b" />
          {/* Long precision steel barrel */}
          <rect x="56" y="13.2" width="59" height="2.2" fill="#64748b" />
          <path d="M108 13.2 L110 9.5 L112 13.2 Z" fill="#94a3b8" />
        </svg>
      );

    case 'awm':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Olive AI thumbhole sniper chassis */}
          <path d="M5 15 L26 14 L26 24 L10 27 L5 24 Z" fill="#166534" stroke="#4ade80" strokeOpacity="0.45" strokeWidth="0.8" />
          <rect x="12" y="17.5" width="9" height="4.5" rx="1.5" fill="#0f172a" />
          <rect x="26" y="13.5" width="54" height="8" rx="1.2" fill="#15803d" stroke="#86efac" strokeOpacity="0.4" strokeWidth="0.8" />
          {/* Precision 8x sniper scope with sunshade */}
          <rect x="32" y="6" width="36" height="4.2" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.75" />
          <rect x="64" y="5" width="9" height="6.2" rx="1" fill="#1e293b" stroke="#38bdf8" strokeWidth="0.75" />
          <rect x="38" y="10.2" width="3" height="3.4" fill="#64748b" />
          <rect x="54" y="10.2" width="3" height="3.4" fill="#64748b" />
          {/* Free-floating long fluted barrel + slotted muzzle brake */}
          <rect x="62" y="13.8" width="48" height="2.6" fill="#475569" />
          <rect x="110" y="12.5" width="7" height="5" rx="0.6" fill="#94a3b8" />
          {/* Front deployed bipod */}
          <line x1="78" y1="21.5" x2="88" y2="33" stroke="#94a3b8" strokeWidth="1.6" />
          <line x1="78" y1="21.5" x2="72" y2="33" stroke="#64748b" strokeWidth="1.4" />
          {/* .300 Mag short box mag & grip */}
          <path d="M31 21.5 L37 21.5 L34 32 L29 31 Z" fill="#0f172a" />
          <rect x="46" y="21.5" width="11" height="7.5" rx="1" fill="#334155" stroke="#fbbf24" strokeOpacity="0.45" strokeWidth="0.7" />
        </svg>
      );

    case 'p92':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Machined 9mm slide */}
          <rect x="30" y="10" width="54" height="8" rx="1.4" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.9" />
          {/* Rear & front iron sights */}
          <rect x="32" y="8" width="4" height="2" fill="#cbd5e1" />
          <rect x="78" y="8" width="3" height="2" fill="#38bdf8" />
          {/* Exposed barrel */}
          <rect x="84" y="12" width="10" height="3.5" rx="0.6" fill="#64748b" />
          {/* Polymer frame & rail */}
          <rect x="32" y="18" width="46" height="4.5" rx="1" fill="#334155" />
          {/* Trigger guard & trigger */}
          <path d="M46 22.5 L60 22.5 L57 29 L46 28 Z" fill="none" stroke="#94a3b8" strokeWidth="1.4" />
          <path d="M52 22.5 L51 27" stroke="#cbd5e1" strokeWidth="1.2" />
          {/* Textured pistol grip */}
          <path d="M33 22.5 L45 22.5 L41 36 L29 34 Z" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          {/* Magazine floorplate */}
          <rect x="28" y="34.5" width="13" height="2.4" rx="0.6" fill="#f59e0b" />
        </svg>
      );

    case 'knife':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Tapered steel combat blade & spine */}
          <path d="M48 14 L96 14 L106 18.5 L92 22 L48 22 Z" fill="#cbd5e1" stroke="#f8fafc" strokeOpacity="0.65" strokeWidth="0.9" />
          {/* Hollow fuller & serrated spine */}
          <line x1="53" y1="16.8" x2="88" y2="16.8" stroke="#475569" strokeWidth="1.4" />
          <path d="M52 14 L56 12 L60 14 L64 12 L68 14" stroke="#94a3b8" strokeWidth="1" />
          {/* Brass tactical crossguard */}
          <rect x="44" y="10" width="4.5" height="16" rx="1" fill="#d97706" stroke="#fde68a" strokeOpacity="0.5" strokeWidth="0.7" />
          {/* Ribbed handle & pommel */}
          <rect x="18" y="14.5" width="26" height="7" rx="1.8" fill="#1e293b" stroke="#64748b" strokeWidth="0.8" />
          <line x1="24" y1="14.5" x2="24" y2="21.5" stroke="#475569" strokeWidth="1.2" />
          <line x1="30" y1="14.5" x2="30" y2="21.5" stroke="#475569" strokeWidth="1.2" />
          <line x1="36" y1="14.5" x2="36" y2="21.5" stroke="#475569" strokeWidth="1.2" />
          <rect x="14" y="13.5" width="4.5" height="9" rx="1" fill="#94a3b8" />
        </svg>
      );
  }
};
