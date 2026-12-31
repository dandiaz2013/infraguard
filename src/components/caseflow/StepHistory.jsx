import React from 'react';
import { AlertTriangle, Gavel } from 'lucide-react';
import QuestionCard from '@/components/caseflow/QuestionCard';
import { valueOf } from '@/lib/caseflowSteps';

// Step 8: has a judge already decided this point? A point already decided is relitigation
// unless something is different, and an appeal is a separate route.

export default function StepHistory({ points, answers, onAnswer }) {
  const kept = points.filter((point) => point.status === 'Kept');

  if (!kept.length) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
        Keep at least one point in step 7 and come back. Nothing is assumed here.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        A point a judge has already decided is hard to argue again. Tell us what happened last time.
      </p>

      {kept.map((point) => {
        const decided = valueOf(answers, `history.decided.${point.id}`) === 'Yes';
        return (
          <div key={point.id} className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <p className="flex items-start gap-2 text-sm font-semibold text-slate-900">
              <Gavel className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              {point.title}
            </p>

            <QuestionCard
              question={{ id: `history.decided.${point.id}`, label: 'Has a judge already decided this point?', type: 'yesno' }}
              entry={answers[`history.decided.${point.id}`]}
              onChange={(entry) => onAnswer(`history.decided.${point.id}`, entry)}
            />

            {decided ? (
              <>
                <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Already decided. Arguing it again is relitigation. It can only be raised again if
                    something is different now, and an appeal against that decision is a separate route
                    with its own deadline.
                  </span>
                </div>
                <QuestionCard
                  question={{ id: `history.case.${point.id}`, label: 'Which case and paragraph decided it?', type: 'text', placeholder: 'Case name and paragraph' }}
                  entry={answers[`history.case.${point.id}`]}
                  onChange={(entry) => onAnswer(`history.case.${point.id}`, entry)}
                />
              </>
            ) : null}

            <QuestionCard
              question={{ id: `history.pleaded.${point.id}`, label: 'Was it argued but never pleaded?', type: 'yesno' }}
              entry={answers[`history.pleaded.${point.id}`]}
              onChange={(entry) => onAnswer(`history.pleaded.${point.id}`, entry)}
            />

            <QuestionCard
              question={{ id: `history.appeal.${point.id}`, label: 'Is that decision under appeal?', type: 'yesno' }}
              entry={answers[`history.appeal.${point.id}`]}
              onChange={(entry) => onAnswer(`history.appeal.${point.id}`, entry)}
            />
          </div>
        );
      })}

      <QuestionCard
        question={{
          id: 'history.notes',
          label: 'Anything else about what happened last time?',
          type: 'text',
          multiline: true,
          optional: true,
          placeholder: 'In your own words',
        }}
        entry={answers['history.notes']}
        onChange={(entry) => onAnswer('history.notes', entry)}
      />
    </div>
  );
}