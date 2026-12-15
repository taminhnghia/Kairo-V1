import React from 'react';

export const KairoLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="28" height="28" rx="8" className="fill-slate-900 dark:fill-white" />
    <path
      d="M9.5 7.5V20.5M9.5 14L17.8 7.5M12.8 11.5L18.8 20.5"
      className="stroke-white dark:stroke-slate-950"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="19.5" cy="8.5" r="2" className="fill-blue-400 dark:fill-blue-600" />
  </svg>
);
