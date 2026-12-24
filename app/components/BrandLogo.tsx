import React from 'react';
import Image from 'next/image';

interface BrandLogoProps {
  variant?: 'full' | 'icon';
  size?: number;
}

export function BrandLogo({ variant = 'full', size = 34 }: BrandLogoProps) {
  const icon = (
    <Image
      src="/icons/icon-192.png"
      alt=""
      width={size}
      height={size}
      unoptimized
      aria-hidden="true"
      style={{ flexShrink: 0, display: 'block', borderRadius: '8px' }}
    />
  );

  if (variant === 'icon') {
    return icon;
  }

  return (
    <span className="brandLockup">
      {icon}
      <span className="brandWordmark" aria-label="Vaultmark">
        <span className="brandVault">Vault</span><span className="brandMark">mark</span>
      </span>
    </span>
  );
}
