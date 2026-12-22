'use client';

export default function InningsTabs({
  inningsList = [1],
  selectedInnings,
  onSelectInnings,
}) {
  if (inningsList.length <= 1) return null;

  return (
    <div
      role="tablist"
      aria-label="Innings selector"
      className="flex items-center gap-2 overflow-x-auto pb-1"
    >
      {inningsList.map((inn) => {
        const active = selectedInnings === inn;
        return (
          <button
            key={inn}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelectInnings(inn)}
            className={`min-h-[44px] shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              active
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-slate-800 bg-[#111827] text-slate-300 hover:bg-slate-800'
            }`}
          >
            Innings {inn}
          </button>
        );
      })}
    </div>
  );
}
