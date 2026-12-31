import React from 'react';
import { AlertTriangle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { daysLeftText, formatDate } from '@/lib/caseflow';

// Shown on every step while a deadline is within seven days or has passed.

export default function UrgentBanner({ deadline, onUrgentAction, showAction = false }) {
  if (!deadline?.urgent) return null;

  return (
    <div className={`mb-4 rounded-2xl border-2 p-4 ${deadline.passed ? 'border-red-400 bg-red-50' : 'border-red-300 bg-red-50'}`}>
      <div className="flex items-start gap-2">
        {deadline.passed ? (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
        ) : (
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-red-900">
            {deadline.passed ? 'The deadline has passed' : 'Deadline is close'}
          </p>
          <p className="mt-1 text-sm text-red-800">
            {formatDate(deadline.deadline)} · {daysLeftText(deadline)}
            {deadline.source ? ` · ${deadline.source}` : ''}
          </p>
          {deadline.passed ? (
            <p className="mt-1 text-xs text-red-800">
              Nothing is filed late without an extension of time. Deal with this before anything else.
            </p>
          ) : null}
          {showAction && onUrgentAction ? (
            <Button className="mt-3 h-11 w-full bg-red-700 hover:bg-red-800" onClick={onUrgentAction}>
              Go to urgent action
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}