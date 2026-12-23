import React from 'react';

interface BrandLogoProps {
  variant?: 'full' | 'icon';
  size?: number;
}

export function BrandLogo({ variant = 'full', size = 28 }: BrandLogoProps) {
  const icon = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0, display: 'block', color: 'var(--text-primary)' }}
    >
      <path d="M2 10.5V2H10.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="square" />
      <path d="M21.5 2H30V10.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="square" />
      <path d="M30 21.5V30H21.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="square" />
      <path d="M10.5 30H2V21.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="square" />
      <circle cx="16" cy="16" r="5.2" fill="var(--primary)" />
    </svg>
  );

  if (variant === 'icon') {
    return icon;
  }

  return (
    <span className="brandLockup">
      {icon}
      <span className="brandWordmark">
        BuktiTagih<span className="brandAccent">.AI</span>
      </span>
    </span>
  );
}
