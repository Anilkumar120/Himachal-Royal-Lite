import React from 'react';
import { WEAPON_SPECS, type WeaponId } from '../shared/types.ts';

interface WeaponSilhouetteProps {
  weaponId: WeaponId;
  className?: string;
}

export const WeaponSilhouette: React.FC<WeaponSilhouetteProps> = ({
  weaponId,
  className = 'h-7 w-24',
}) => {
  const spec = WEAPON_SPECS[weaponId];
  const accent = spec?.color ?? '#64748b';

  // Unique / Signature Silhouettes
  switch (weaponId) {
    case 'akm47':
    case 'beryl_m762':
    case 'ace32':
    case 'mk47':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M6 17 L28 14 L28 24 L8 29 Z" fill={weaponId === 'akm47' ? '#92400e' : '#1e293b'} stroke="#f59e0b" strokeOpacity="0.45" strokeWidth="0.8" />
          <rect x="28" y="13" width="38" height="9" rx="1.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="66" y="14" width="20" height="6" rx="1" fill={weaponId === 'akm47' ? '#b45309' : '#334155'} />
          <rect x="86" y="14.5" width="24" height="2.4" fill="#475569" />
          <rect x="68" y="12" width="18" height="2" fill="#334155" />
          <path d="M101 14.5 L103 9 L105 14.5 Z" fill="#64748b" />
          <rect x="110" y="14" width="5" height="3.2" fill="#94a3b8" />
          <path d="M34 22 L41 22 L38 33 L32 32 Z" fill={weaponId === 'akm47' ? '#78350f' : '#0f172a'} />
          <path d="M52 22 L61 22 C63 29 66 34 71 37 L63 39 C58 35 54 29 52 22 Z" fill={weaponId === 'akm47' ? '#d97706' : '#334155'} stroke="#fde68a" strokeOpacity="0.35" strokeWidth="0.7" />
        </svg>
      );

    case 'groza':
    case 'aug':
    case 'qbz':
    case 'famas':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          {/* Bullpup compact rear receiver/stock */}
          <path d="M12 13 L48 12 L48 23 L14 25 Z" fill={accent} stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="30" y="9" width="44" height="3.5" rx="1" fill="#334155" />
          {/* Carry handle / optic */}
          <path d="M36 9 L40 5 L64 5 L68 9" stroke="#94a3b8" strokeWidth="1.6" />
          <rect x="48" y="12.5" width="32" height="8" rx="1" fill="#1e293b" stroke="#64748b" strokeWidth="0.7" />
          <rect x="80" y="14.5" width="28" height="2.6" fill="#64748b" />
          <rect x="108" y="13.8" width="6" height="4" fill="#94a3b8" />
          {/* Forward grip */}
          <path d="M56 20.5 L62 20.5 L60 32 L54 32 Z" fill="#0f172a" />
          {/* Rear bullpup magazine */}
          <path d="M22 23 L30 23 L32 36 L24 36.5 Z" fill="#475569" stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="0.7" />
        </svg>
      );

    case 'm416lite':
    case 'm16a4':
    case 'scarl':
    case 'g36c':
    case 'honey_badger':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <rect x="24" y="14.5" width="12" height="4" fill="#334155" />
          <path d="M7 13 L25 14 L25 23 L10 28 L7 25 Z" fill={accent} stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="35" y="13" width="32" height="9" rx="1" fill={accent} stroke="#cbd5e1" strokeOpacity="0.6" strokeWidth="0.8" />
          <rect x="36" y="10.8" width="54" height="2" fill="#475569" />
          {weaponId === 'm16a4' ? (
            <path d="M40 10.8 L43 6 L61 6 L63 10.8" stroke="#64748b" strokeWidth="1.8" />
          ) : (
            <rect x="45" y="6.5" width="12" height="4.2" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
          )}
          <rect x="67" y="13" width="24" height="6.5" rx="1" fill="#1e293b" stroke="#64748b" strokeWidth="0.7" />
          {weaponId === 'honey_badger' ? (
            <rect x="86" y="13.2" width="26" height="5.6" rx="1.2" fill="#0f172a" stroke="#eab308" strokeWidth="0.7" />
          ) : (
            <>
              <rect x="91" y="14.6" width="20" height="2.4" fill="#64748b" />
              <rect x="111" y="13.8" width="5" height="4" rx="0.5" fill="#94a3b8" />
            </>
          )}
          <path d="M38 22 L44 22 L41 33 L35 32 Z" fill="#0f172a" />
          <path d="M55 22 L63 22 L65 35 L57 36 Z" fill="#475569" stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="0.7" />
        </svg>
      );

    case 'uzi':
    case 'vector':
    case 'mp5k':
    case 'js9':
    case 'ump45':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M12 14 L32 13 L32 21 L14 23 Z" fill="none" stroke="#64748b" strokeWidth="2.2" />
          <rect x="32" y="12" width="42" height="9.5" rx="1.5" fill={accent} stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="45" y="7.5" width="9" height="3.2" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.7" />
          <rect x="74" y="14" width="16" height="4.2" fill="#334155" />
          <rect x="90" y="13.2" width="12" height="5.5" rx="1" fill="#0f172a" stroke="#64748b" strokeWidth="0.7" />
          <path d="M35 21.5 L41 21.5 L38 33 L32 32 Z" fill="#0f172a" />
          <path d="M51 21.5 L57 21.5 L58.5 38 L52.5 38.5 Z" fill="#334155" stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="0.7" />
        </svg>
      );

    case 'thompson':
    case 'pp19_bizon':
    case 'p90':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M8 15 L30 13 L30 22 L10 27 Z" fill={weaponId === 'thompson' ? '#78350f' : '#1e293b'} stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="30" y="12" width="46" height="9" rx="1.5" fill={accent} stroke="#cbd5e1" strokeOpacity="0.6" strokeWidth="0.8" />
          <rect x="76" y="14" width="26" height="3.2" fill="#475569" />
          {weaponId === 'thompson' ? (
            <circle cx="56" cy="28" r="8" fill="#1e293b" stroke="#fbbf24" strokeOpacity="0.55" strokeWidth="0.9" />
          ) : weaponId === 'pp19_bizon' ? (
            <rect x="52" y="21" width="32" height="6" rx="3" fill="#334155" stroke="#94a3b8" strokeWidth="0.7" />
          ) : (
            <rect x="32" y="9" width="38" height="3.5" rx="1" fill="#38bdf8" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="0.7" />
          )}
          <path d="M35 21 L41 21 L38 33 L32 32 Z" fill="#0f172a" />
        </svg>
      );

    case 'kar98k':
    case 'm24':
    case 'awm':
    case 'win94':
    case 'mosin_nagant':
    case 'amr':
    case 'dsr':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M5 16 L26 14 L26 24 L9 27 L5 24 Z" fill={accent} stroke="#cbd5e1" strokeOpacity="0.45" strokeWidth="0.8" />
          <rect x="26" y="13.5" width="52" height="7.5" rx="1.2" fill={accent} stroke="#94a3b8" strokeWidth="0.7" />
          <rect x="32" y="6" width="36" height="4.2" rx="1" fill="#0f172a" stroke={weaponId === 'amr' || weaponId === 'awm' ? '#f59e0b' : '#38bdf8'} strokeWidth="0.75" />
          <rect x="64" y="5" width="9" height="6.2" rx="1" fill="#1e293b" stroke="#38bdf8" strokeWidth="0.75" />
          <rect x="38" y="10.2" width="3" height="3.4" fill="#64748b" />
          <rect x="54" y="10.2" width="3" height="3.4" fill="#64748b" />
          <rect x="62" y="13.8" width="49" height="2.6" fill="#475569" />
          <rect x="110" y="12.5" width="7" height="5" rx="0.6" fill="#94a3b8" />
          <line x1="78" y1="21" x2="88" y2="33" stroke="#94a3b8" strokeWidth="1.6" />
          <line x1="78" y1="21" x2="72" y2="33" stroke="#64748b" strokeWidth="1.4" />
          <rect x="46" y="21" width="11" height="7" rx="1" fill="#334155" />
        </svg>
      );

    case 'sks':
    case 'mini14':
    case 'slr':
    case 'vss':
    case 'mk14':
    case 'qbu':
    case 'mk12':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M6 16 L28 14 L28 23 L9 28 L6 24 Z" fill={accent} stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="28" y="13" width="46" height="8" rx="1.2" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="35" y="7" width="26" height="4" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.75" />
          <rect x="74" y={weaponId === 'vss' ? '12.5' : '14'} width={weaponId === 'vss' ? '34' : '38'} height={weaponId === 'vss' ? '6' : '2.8'} rx="1" fill={weaponId === 'vss' ? '#0f172a' : '#475569'} stroke="#64748b" strokeWidth="0.6" />
          <path d="M33 21 L39 21 L36 32 L31 31 Z" fill="#0f172a" />
          <path d="M52 21 L60 21 L61 32 L53 32.5 Z" fill="#475569" stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="0.7" />
        </svg>
      );

    case 's686':
    case 's1897':
    case 's12k':
    case 'dbs':
    case 'm1014':
    case 'ns2000':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M6 16 L28 14 L28 22 L10 28 L6 24 Z" fill={accent} stroke="#cbd5e1" strokeOpacity="0.45" strokeWidth="0.8" />
          <rect x="28" y="13" width="38" height="9" rx="1.2" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="66" y="13.5" width="38" height="3.2" fill="#64748b" />
          <rect x="66" y="17.2" width="28" height="3.4" rx="1" fill={accent} />
          {weaponId === 's12k' && (
            <path d="M51 22 L62 22 L64 36 L52 36.5 Z" fill="#7f1d1d" stroke="#fca5a5" strokeOpacity="0.45" strokeWidth="0.8" />
          )}
          <path d="M32 22 L38 22 L35 33 L30 32 Z" fill="#0f172a" />
        </svg>
      );

    case 'm249':
    case 'dp28':
    case 'mg3':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M6 15 L26 14 L26 23 L10 27 L6 24 Z" fill={accent} stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="0.8" />
          <rect x="26" y="12.5" width="44" height="10" rx="1.2" fill={accent} stroke="#94a3b8" strokeWidth="0.8" />
          {weaponId === 'dp28' ? (
            <ellipse cx="52" cy="10" rx="13" ry="3.2" fill="#1e293b" stroke="#fbbf24" strokeWidth="0.8" />
          ) : (
            <rect x="46" y="22.5" width="17" height="12.5" rx="1.5" fill="#1e293b" stroke="#fbbf24" strokeOpacity="0.6" strokeWidth="0.8" />
          )}
          <rect x="70" y="13.5" width="26" height="6" rx="1" fill="#1e293b" stroke="#64748b" strokeWidth="0.7" />
          <rect x="96" y="14.5" width="18" height="2.6" fill="#64748b" />
          <line x1="88" y1="20" x2="96" y2="33" stroke="#94a3b8" strokeWidth="1.6" />
          <line x1="88" y1="20" x2="82" y2="33" stroke="#64748b" strokeWidth="1.4" />
          <path d="M29 22.5 L35 22.5 L32 33 L27 32 Z" fill="#0f172a" />
        </svg>
      );

    case 'p92':
    case 'p1911':
    case 'p18c':
    case 'r1895':
    case 'r45':
    case 'deagle':
    case 'skorpion':
    case 'sawed_off':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <rect x="30" y="10" width={weaponId === 'deagle' ? '60' : '52'} height="8.5" rx="1.4" fill={accent} stroke="#cbd5e1" strokeOpacity="0.65" strokeWidth="0.9" />
          <rect x="32" y="8" width="4" height="2" fill="#cbd5e1" />
          <rect x="76" y="8" width="3" height="2" fill="#38bdf8" />
          {(weaponId === 'r1895' || weaponId === 'r45') && (
            <circle cx="54" cy="15.5" r="5" fill="#1e293b" stroke="#fbbf24" strokeWidth="0.8" />
          )}
          <rect x="32" y="18.5" width="46" height="4.2" rx="1" fill="#334155" />
          <path d="M33 22.5 L45 22.5 L41 36 L29 34 Z" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          {weaponId === 'skorpion' && (
            <path d="M56 22.5 L62 22.5 L64 35 L58 35 Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.7" />
          )}
        </svg>
      );

    case 'flare_gun':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <rect x="34" y="10" width="44" height="10" rx="2" fill="#dc2626" stroke="#fecaca" strokeWidth="0.9" />
          <rect x="78" y="11" width="12" height="8" rx="1" fill="#991b1b" />
          <path d="M34 20 L46 20 L40 35 L29 33 Z" fill="#18181b" stroke="#fca5a5" strokeWidth="0.8" />
          <circle cx="88" cy="15" r="2.2" fill="#fde047" />
        </svg>
      );

    case 'crossbow':
    case 'tactical_crossbow':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M10 18 L86 15 L86 21 L12 24 Z" fill={accent} stroke="#94a3b8" strokeWidth="0.8" />
          <path d="M76 4 C92 10 92 28 76 35" stroke="#f59e0b" strokeWidth="2.4" fill="none" />
          <line x1="76" y1="5" x2="54" y2="18" stroke="#cbd5e1" strokeWidth="1" />
          <line x1="76" y1="34" x2="54" y2="18" stroke="#cbd5e1" strokeWidth="1" />
          <line x1="54" y1="18" x2="108" y2="18" stroke="#38bdf8" strokeWidth="1.6" />
          <rect x="38" y="9" width="18" height="4" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.7" />
        </svg>
      );

    case 'dual_mp7':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <rect x="20" y="7" width="46" height="8" rx="1.2" fill="#1e293b" stroke="#38bdf8" strokeWidth="0.8" />
          <path d="M28 15 L34 15 L32 23 L26 23 Z" fill="#0f172a" />
          <rect x="46" y="18" width="48" height="8" rx="1.2" fill="#334155" stroke="#94a3b8" strokeWidth="0.8" />
          <path d="M54 26 L60 26 L58 35 L52 35 Z" fill="#0f172a" />
          <rect x="94" y="20" width="12" height="3.2" fill="#64748b" />
        </svg>
      );

    case 'pan':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <ellipse cx="76" cy="20" rx="22" ry="13" fill="#18181b" stroke="#94a3b8" strokeWidth="1.4" />
          <ellipse cx="76" cy="20" rx="16" ry="9" fill="#0f172a" stroke="#475569" strokeWidth="0.9" />
          <rect x="22" y="17.5" width="33" height="5" rx="2" fill="#334155" stroke="#94a3b8" strokeWidth="0.8" />
          <circle cx="27" cy="20" r="1.4" fill="#cbd5e1" />
        </svg>
      );

    case 'machete':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M44 16 L104 10 L108 18 L96 24 L44 22 Z" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="0.9" />
          <rect x="16" y="15.5" width="28" height="6.5" rx="1.5" fill="#451a03" stroke="#d97706" strokeWidth="0.8" />
        </svg>
      );

    case 'crowbar':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M18 22 L92 22 C104 22 106 11 94 10 L86 14" stroke="#b91c1c" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M12 18 L24 22 L12 26" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      );

    case 'sickle':
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M46 21 C64 6 98 8 102 27 C90 16 66 15 48 25 Z" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="0.9" />
          <rect x="18" y="19" width="28" height="6" rx="1.5" fill="#78350f" stroke="#d97706" strokeWidth="0.8" />
        </svg>
      );

    case 'dagger':
    case 'knife':
    default:
      return (
        <svg viewBox="0 0 120 40" className={className} fill="none">
          <path d="M48 14 L96 14 L106 18.5 L92 22 L48 22 Z" fill="#cbd5e1" stroke="#f8fafc" strokeOpacity="0.65" strokeWidth="0.9" />
          <line x1="53" y1="16.8" x2="88" y2="16.8" stroke="#475569" strokeWidth="1.4" />
          <rect x="44" y="10" width="4.5" height="16" rx="1" fill="#d97706" stroke="#fde68a" strokeOpacity="0.5" strokeWidth="0.7" />
          <rect x="18" y="14.5" width="26" height="7" rx="1.8" fill="#1e293b" stroke="#64748b" strokeWidth="0.8" />
          <rect x="14" y="13.5" width="4.5" height="9" rx="1" fill="#94a3b8" />
        </svg>
      );
  }
};
