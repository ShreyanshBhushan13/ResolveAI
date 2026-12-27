import React from 'react';

export default function ResolveLogo({ subtitle = 'Smart Support. Faster Resolution.' }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-9 w-9 rounded-xl bg-[#171D42] border border-[#7C3AED]/40 flex items-center justify-center shadow-lg shadow-[#7C3AED]/20 shrink-0">
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 6.5C4 5.12 5.12 4 6.5 4h11C18.88 4 20 5.12 20 6.5v8c0 1.38-1.12 2.5-2.5 2.5H9l-4 3v-3.2A2.49 2.49 0 0 1 4 14.5v-8Z"
            stroke="#7C3AED"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="m8.8 10.6 2.1 2.1 4.3-4.3"
            stroke="#A78BFA"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold tracking-tight text-white">
          Resolve<span className="text-[#7C3AED]">AI</span>
        </div>
        {subtitle && (
          <div className="text-[10px] text-slate-400 truncate">{subtitle}</div>
        )}
      </div>
    </div>
  );
}
