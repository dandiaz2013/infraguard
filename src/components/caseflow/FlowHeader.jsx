import React from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft } from 'lucide-react';
import { STEPS, STEP_COUNT } from '@/lib/caseflowSteps';

// Progress bar and the finished steps, which can be tapped to go back and edit.

export default function FlowHeader({ matterId, matterName, current, states, onJump }) {
  const percent = Math.round(((current - 1) / (STEP_COUNT - 1)) * 100);

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          to={`/MatterDetail?id=${matterId}`}
          className="flex min-w-0 items-center text-xs text-slate-600"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" />
          <span className="truncate">{matterName}</span>
        </Link>
        <span className="shrink-0 text-xs font-medium text-slate-600">
          Step {current} of {STEP_COUNT}
        </span>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-amber-500 transition-all"
          style={{ width: `${Math.max(percent, 4)}%` }}
        />
      </div>

      <div className="-mx-1 mt-2 flex gap-1 overflow-x-auto pb-1">
        {STEPS.map((step) => {
          const state = states[step.id] || 'In progress';
          const done = state === 'Done' || state === 'Skipped';
          const canJump = done || step.number <= current;
          return (
            <button
              key={step.id}
              type="button"
              disabled={!canJump}
              onClick={() => onJump(step.number)}
              className={`flex h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] ${
                step.number === current
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : done
                    ? 'border-green-300 bg-green-50 text-green-800'
                    : canJump
                      ? 'border-slate-300 bg-white text-slate-700'
                      : 'border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              {done ? <Check className="h-3 w-3" /> : <span>{step.number}</span>}
              <span className="max-w-[5rem] truncate">{step.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}