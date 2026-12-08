import React from 'react';

interface BrandLogoProps {
  variant?: 'full' | 'icon';
  size?: number;
}

export function BrandLogo({ variant = 'full', size = 32 }: BrandLogoProps) {
  const icon = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        fill="var(--logo-primary)"
        fillRule="evenodd"
        d="M44 24 H174 A38 38 0 0 0 222 82 C222 104 206 119 186 126 C212 134 228 153 228 180 C228 214 198 232 154 232 H44 A16 16 0 0 1 28 216 V40 A16 16 0 0 1 44 24 Z M84 68 V106 H128 C142 106 150 99 150 87 C150 75 142 68 128 68 H84 Z M84 148 V190 H148 C166 190 176 182 176 169 C176 156 166 148 148 148 H84 Z"
      />
      <circle cx="204" cy="48" r="24" fill="var(--logo-seal)" />
    </svg>
  );

  if (variant === 'icon') {
    return icon;
  }

  return (
    <span className="brandLockup">
      {icon}
      <span className="brandWordmark">
        Bukti<span className="brandAccent">Tagih</span>
        <span className="brandTag">AI</span>
      </span>
    </span>
  );
}
