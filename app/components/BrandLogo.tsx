import React from 'react';

interface BrandLogoProps {
  variant?: 'full' | 'icon';
  size?: number;
}

export function BrandLogo({ variant = 'full', size = 34 }: BrandLogoProps) {
  const icon = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect width="40" height="40" rx="11" fill="var(--primary)" />
      <path
        d="M20 8.5L11.5 12V19.2C11.5 24.75 15.12 29.9 20 31.5C24.88 29.9 28.5 24.75 28.5 19.2V12L20 8.5Z"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M16.4 20.1L18.9 22.6L23.8 17.5"
        stroke="#CCFBF1"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (variant === 'icon') {
    return icon;
  }

  return (
    <span className="brandLockup">
      {icon}
      <span className="brandWordmark">
        BuktiTagih <span className="brandAccent">AI</span>
      </span>
    </span>
  );
}
