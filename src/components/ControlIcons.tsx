import React from 'react';
import type { MobileControlId } from '../shared/types.ts';

interface ControlIconProps {
  id: MobileControlId;
  className?: string;
  count?: number;
}

export const ControlButtonIcon: React.FC<ControlIconProps> = ({
  id,
  className = 'h-6 w-6',
  count,
}) => {
  switch (id) {
    case 'fire_left':
    case 'fire_right':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <defs>
            <linearGradient id="bulletGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <linearGradient id="bulletSteel" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="50%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          {/* Left-top to Right-bottom bullet */}
          <g transform="rotate(45 32 32)">
            <rect x="27" y="18" width="10" height="30" rx="1.5" fill="url(#bulletSteel)" stroke="#0f172a" strokeWidth="1.2" />
            <path d="M27 18 C27 10 32 4 32 4 C32 4 37 10 37 18 Z" fill="url(#bulletGold)" stroke="#0f172a" strokeWidth="1.2" />
            <rect x="27" y="45" width="10" height="4" rx="1" fill="#475569" />
          </g>
          {/* Right-top to Left-bottom bullet */}
          <g transform="rotate(-45 32 32)">
            <rect x="27" y="18" width="10" height="30" rx="1.5" fill="url(#bulletSteel)" stroke="#0f172a" strokeWidth="1.2" />
            <path d="M27 18 C27 10 32 4 32 4 C32 4 37 10 37 18 Z" fill="url(#bulletGold)" stroke="#0f172a" strokeWidth="1.2" />
            <rect x="27" y="45" width="10" height="4" rx="1" fill="#475569" />
          </g>
        </svg>
      );

    case 'scope':
    case 'quick_scope':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="24" cy="24" r="4" stroke="currentColor" strokeWidth="2" />
          <path d="M24 5 V14 M24 34 V43 M5 24 H14 M34 24 H43" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'jump':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <circle cx="26" cy="10" r="4" />
          <path d="M24 15 L17 22 L12 20 L10 23 L18 26 L21 31 L14 39 L17 41 L25 33 L29 38 L37 35 L36 31 L30 33 L26 24 L33 21 L35 15 L31 14 L29 18 Z" />
        </svg>
      );

    case 'crouch':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <circle cx="24" cy="11" r="4" />
          <path d="M21 17 L15 24 L15 34 L19 34 L20 26 L26 25 L29 31 L22 39 L26 41 L34 31 L29 22 L35 20 L35 17 Z" />
        </svg>
      );

    case 'prone':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <circle cx="33" cy="24" r="3.6" />
          <path d="M8 31 L22 29 L30 29 L34 33 L42 33 L42 30 L35 30 L30 25 L20 26 L12 24 L7 27 Z" />
          <rect x="33" y="27.5" width="9" height="2" rx="0.8" />
        </svg>
      );

    case 'peek_left':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <circle cx="20" cy="13" r="4" />
          <path d="M18 19 L11 25 L14 28 L19 24 L23 36 L29 36 L26 23 L33 21 L31 18 Z" />
          <path d="M10 15 L5 20 L10 25" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'peek_right':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <circle cx="28" cy="13" r="4" />
          <path d="M30 19 L37 25 L34 28 L29 24 L25 36 L19 36 L22 23 L15 21 L17 18 Z" />
          <path d="M38 15 L43 20 L38 25" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'reload':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M18 14 H28 L30 33 L18 35 Z" fill="currentColor" fillOpacity="0.9" />
          <path d="M12 21 A13 13 0 0 1 34 14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M36 27 A13 13 0 0 1 14 34" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="35,10 37,17 30,15" fill="currentColor" />
          <polygon points="13,38 11,31 18,33" fill="currentColor" />
        </svg>
      );

    case 'medkit':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <rect x="20" y="10" width="8" height="28" rx="2" />
          <rect x="10" y="20" width="28" height="8" rx="2" />
          {count !== undefined && (
            <text x="39" y="42" fontSize="11" fontWeight="900" textAnchor="end">
              {count}
            </text>
          )}
        </svg>
      );

    case 'frag':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <rect x="20" y="9" width="8" height="5" rx="1" />
          <path d="M28 11 H34 V17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="24" cy="27" rx="9" ry="11" />
          <path d="M16 24 H32 M16 30 H32 M24 17 V37" stroke="#0f172a" strokeWidth="1.6" />
        </svg>
      );

    case 'smoke':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <rect x="18" y="16" width="12" height="22" rx="3" />
          <rect x="20" y="10" width="8" height="5" rx="1" />
          <circle cx="14" cy="14" r="3" fillOpacity="0.6" />
          <circle cx="34" cy="12" r="3.5" fillOpacity="0.6" />
        </svg>
      );

    case 'sprint_lock':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <circle cx="28" cy="10" r="3.8" />
          <path d="M25 15 L17 20 L13 18 L12 21 L18 24 L22 21 L20 30 L12 37 L15 40 L24 32 L28 40 L32 39 L27 28 L30 22 L36 25 L38 22 L29 17 Z" />
        </svg>
      );

    case 'backpack':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <path d="M19 13 V10 C19 8.5 29 8.5 29 10 V13" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <rect x="13" y="13" width="22" height="26" rx="5" />
          <rect x="17" y="24" width="14" height="10" rx="2" fill="#0f172a" fillOpacity="0.55" />
          <rect x="17" y="18" width="14" height="2.5" rx="1" fill="#0f172a" fillOpacity="0.55" />
        </svg>
      );

    case 'fpp_tpp':
    case 'canted':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M7 24 C13 14 35 14 41 24 C35 34 13 34 7 24 Z" stroke="currentColor" strokeWidth="2.6" />
          <circle cx="24" cy="24" r="5" fill="currentColor" />
        </svg>
      );

    case 'slide':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <circle cx="31" cy="15" r="3.5" />
          <path d="M10 34 L25 27 L31 21 L27 18 L20 24 L9 30 Z" />
          <path d="M12 38 H38" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'mark':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="currentColor">
          <path d="M24 8 C17 8 12 13 12 20 C12 29 24 41 24 41 C24 41 36 29 36 20 C36 13 31 8 24 8 Z M24 24 A4.5 4.5 0 1 1 24 15 A4.5 4.5 0 0 1 24 24 Z" />
        </svg>
      );

    case 'door':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="14" y="8" width="20" height="32" rx="2" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="29" cy="24" r="2.2" fill="currentColor" />
        </svg>
      );

    case 'drive':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="2.8" />
          <circle cx="24" cy="24" r="4" fill="currentColor" />
          <path d="M10 24 H38 M24 24 V38" stroke="currentColor" strokeWidth="2.6" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="24" cy="24" r="4" fill="currentColor" />
        </svg>
      );
  }
};
