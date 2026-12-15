import React, { useState } from 'react';
import { Globe } from 'lucide-react';
import { extractDomain, getFaviconUrl } from '../lib/browserData';

interface SiteFaviconProps {
  url: string;
  explicitSrc?: string | null;
  title?: string;
  size?: 'sm' | 'md';
  inverted?: boolean;
}

export const SiteFavicon: React.FC<SiteFaviconProps> = ({
  url,
  explicitSrc,
  title,
  size = 'sm',
  inverted = false,
}) => {
  const [failed, setFailed] = useState(false);
  const src = explicitSrc || getFaviconUrl(url);
  const dimClass = size === 'md' ? 'w-9 h-9 rounded-xl text-sm' : 'w-4 h-4 rounded text-[10px]';

  if (!src || failed) {
    if (size === 'sm') {
      return <Globe className="w-3.5 h-3.5 opacity-65 shrink-0" />;
    }
    const letter = (title || extractDomain(url) || 'W').charAt(0).toUpperCase();
    return (
      <div
        className={`${dimClass} flex items-center justify-center font-display font-semibold shrink-0 ${
          inverted
            ? 'bg-white/15 text-white'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
        }`}
      >
        {letter}
      </div>
    );
  }

  if (size === 'md') {
    return (
      <div
        className={`${dimClass} flex items-center justify-center shrink-0 overflow-hidden p-1.5 ${
          inverted
            ? 'bg-white/15 backdrop-blur-sm'
            : 'bg-slate-100 dark:bg-slate-800'
        }`}
      >
        <img
          src={src}
          alt={title || extractDomain(url)}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain rounded-sm"
        />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-3.5 h-3.5 rounded-xs object-contain shrink-0"
    />
  );
};
