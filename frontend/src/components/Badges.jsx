import React from 'react';

const PRIORITY_STYLES = {
  CRITICAL: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  HIGH: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  MEDIUM: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  LOW: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
};

const STATUS_STYLES = {
  OPEN: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  IN_PROGRESS: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  RESOLVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  CLOSED: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
};

export function PriorityBadge({ priority }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${PRIORITY_STYLES[priority] || PRIORITY_STYLES.MEDIUM}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {priority}
    </span>
  );
}

export function StatusBadge({ status }) {
  const label = status?.replace('_', ' ') || 'OPEN';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[status] || STATUS_STYLES.OPEN}`}
    >
      {label}
    </span>
  );
}

export function CategoryBadge({ category }) {
  return (
    <span className="inline-flex items-center rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-slate-300">
      {category}
    </span>
  );
}
