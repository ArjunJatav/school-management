import React from 'react';

export function RouteLoadingFallback(): React.ReactElement {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading workspace module">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 w-56 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-80 max-w-full rounded bg-slate-100 dark:bg-slate-800/80" />
        </div>
        <div className="h-9 w-28 rounded-md bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-7 w-28 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-36 rounded bg-slate-100 dark:bg-slate-800/80" />
          </div>
        ))}
      </div>

      <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <div className="h-9 w-72 max-w-full rounded bg-slate-100 dark:bg-slate-800" />
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="h-11 rounded bg-slate-100 dark:bg-slate-800/70" />
        ))}
      </div>
    </div>
  );
}
