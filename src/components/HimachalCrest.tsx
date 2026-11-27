import React from 'react';

interface HimachalCrestProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const HimachalCrest: React.FC<HimachalCrestProps> = ({ size = 'md', className = '' }) => {
  const dims =
    size === 'sm'
      ? 'h-12 w-24'
      : size === 'lg'
      ? 'h-40 w-72 sm:h-48 sm:w-88'
      : 'h-24 w-44 sm:h-28 sm:w-52';

  return (
    <svg
      viewBox="0 0 320 190"
      className={`${dims} drop-shadow-[0_10px_24px_rgba(0,0,0,0.8)] select-none ${className}`}
      aria-label="Himachal Royale Lite Emblem"
    >
      <defs>
        <linearGradient id="hrShieldBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f2942" />
          <stop offset="55%" stopColor="#0b1829" />
          <stop offset="100%" stopColor="#1e1b2e" />
        </linearGradient>
        <linearGradient id="hrAmberGlow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="hrPeakSnow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#bae6fd" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>

      {/* Outer Glowing Shield */}
      <path
        d="M42 52 L160 12 L278 52 L254 140 L160 182 L66 140 Z"
        fill="url(#hrShieldBg)"
        stroke="url(#hrAmberGlow)"
        strokeWidth="5"
        strokeLinejoin="round"
      />

      {/* Snow-Capped Himalayan Peaks Crown */}
      <polygon points="74,58 118,22 146,48 160,14 176,48 206,20 248,58" fill="url(#hrPeakSnow)" />
      <polygon points="118,22 132,48 102,54" fill="#0c4a6e" fillOpacity="0.45" />
      <polygon points="160,14 175,48 148,48" fill="#0284c7" fillOpacity="0.35" />
      <polygon points="206,20 222,52 192,48" fill="#0c4a6e" fillOpacity="0.45" />

      {/* Top Sky-Blue Banner Plate */}
      <rect
        x="24"
        y="52"
        width="272"
        height="46"
        rx="6"
        fill="#0b1f38"
        stroke="#38bdf8"
        strokeWidth="2.5"
      />
      <text
        x="160"
        y="86"
        textAnchor="middle"
        fill="#f8fafc"
        fontSize="36"
        fontWeight="800"
        letterSpacing="3"
        style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
      >
        HIMACHAL
      </text>

      {/* Center Gold ROYALE Banner */}
      <rect
        x="48"
        y="100"
        width="224"
        height="40"
        rx="4"
        fill="#1e1510"
        stroke="url(#hrAmberGlow)"
        strokeWidth="2.5"
      />
      <text
        x="160"
        y="130"
        textAnchor="middle"
        fill="#facc15"
        fontSize="31"
        fontWeight="800"
        letterSpacing="4"
        style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
      >
        ROYALE
      </text>

      {/* Bottom Pahadi Crimson-Orange LITE Crest */}
      <path
        d="M112 142 L208 142 L192 170 L160 180 L128 170 Z"
        fill="#9a3412"
        stroke="#fbbf24"
        strokeWidth="2.5"
      />
      <text
        x="160"
        y="165"
        textAnchor="middle"
        fill="#fef08a"
        fontSize="19"
        fontWeight="800"
        letterSpacing="4"
        style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
      >
        LITE
      </text>
    </svg>
  );
};
