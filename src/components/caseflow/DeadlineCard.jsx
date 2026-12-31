import React from 'react';
import { CalendarClock } from 'lucide-react';
import { daysLeftText, formatDate } from '@/lib/caseflow';

// The deadline the app can see, and where it came from. A deadline is never assumed: it is
// either written in the order or worked out for an appeal.

export default function DeadlineCard({ deadline }) {
  if (!deadline?.deadline) {
    return (
      <div className="mb-3 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <CalendarClock className="h-4 w-4" />
          No deadline recorded
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Check the order for a deadline. We do not guess one.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`mb-3 rounded-2xl border p-4 ${
        deadline.passed
          ? 'border-red-400 bg-red-50'
          : deadline.urgent
            ? 'border-red-300 bg-red-50'
            : 'border-slate-200 bg-white'
      }`}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <CalendarClock className="h-4 w-4" />
        Deadline: {formatDate(deadline.deadline)}
      </p>
      <p className={`mt-1 text-sm ${deadline.urgent ? 'text-red-800' : 'text-slate-700'}`}>
        {daysLeftText(deadline)}
        {deadline.source ? ` · ${deadline.source}` : ''}
      </p>
    </div>
  );
}