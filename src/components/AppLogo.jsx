import React, { useId } from 'react';

export default function AppLogo({ className = 'w-9 h-9' }) {
  const uid = useId().replace(/:/g, '');
  const g1 = `sonarGradA_${uid}`;
  const g2 = `sonarGradB_${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      aria-label="SonarSync"
    >
      <defs>
        <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={{ stopColor: 'var(--accent-primary)' }} />
          <stop offset="55%" style={{ stopColor: 'var(--accent-secondary)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--accent-tertiary)' }} />
        </linearGradient>
        <linearGradient id={g2} x1="100%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" style={{ stopColor: 'var(--accent-tertiary)' }} />
          <stop offset="50%" style={{ stopColor: 'var(--accent-secondary)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--accent-primary)' }} />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="112"
        height="112"
        rx="26"
        style={{ fill: 'var(--bg-primary)' }}
        stroke={`url(#${g1})`}
        strokeWidth="3"
        strokeOpacity="0.65"
      />
      <path
        d="M 21 44 A 42 42 0 0 1 97 40"
        stroke={`url(#${g1})`}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <polygon points="101,46 89,42 98,32" style={{ fill: 'var(--accent-secondary)' }} />
      <path
        d="M 99 76 A 42 42 0 0 1 23 80"
        stroke={`url(#${g2})`}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <polygon points="19,74 31,78 22,88" style={{ fill: 'var(--accent-primary)' }} />
      <circle
        cx="60"
        cy="60"
        r="28"
        style={{ stroke: 'var(--accent-secondary)' }}
        strokeOpacity="0.65"
        strokeWidth="2.2"
      />
      <circle
        cx="60"
        cy="60"
        r="21"
        style={{ stroke: 'var(--accent-primary)' }}
        strokeOpacity="0.65"
        strokeWidth="2.2"
      />
      <circle
        cx="60"
        cy="60"
        r="14"
        style={{ stroke: 'var(--accent-tertiary)' }}
        strokeOpacity="0.85"
        strokeWidth="2.4"
      />
      <circle cx="60" cy="60" r="7.5" fill={`url(#${g1})`} />
      <circle cx="60" cy="60" r="3" style={{ fill: 'var(--bg-primary)' }} />
    </svg>
  );
}
