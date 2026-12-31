import React from 'react';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle2, CircleAlert, CircleSlash } from 'lucide-react';

// The AI has to answer every point the user kept: Agree, Partly or Disagree, with the
// reason, the authority and the evidence still needed.

const VERDICT = {
  Agree: { className: 'bg-green-100 text-green-800', Icon: CheckCircle2 },
  Partly: { className: 'bg-amber-100 text-amber-800', Icon: CircleAlert },
  Disagree: { className: 'bg-red-100 text-red-800', Icon: AlertTriangle },
};

export default function PointAnswerList({ answers = [], keptPoints = [] }) {
  if (!keptPoints.length) return null;

  const byTitle = new Map((answers || []).map((row) => [String(row.point_title || '').toLowerCase(), row]));

  return (
    <div className="space-y-2">
      {keptPoints.map((point) => {
        const answer = byTitle.get(String(point.title || '').toLowerCase());
        const style = VERDICT[answer?.verdict] || { className: 'bg-slate-200 text-slate-700', Icon: CircleSlash };
        const Icon = style.Icon;
        return (
          <div key={point.id} className="rounded-xl border border-slate-200 p-3">
            <p className="text-sm font-semibold text-slate-900">{point.title}</p>
            <div className="mt-1 flex items-center gap-2">
              <Badge className={`text-[10px] ${style.className}`}>
                <Icon className="mr-1 h-3 w-3" />
                {answer?.verdict || 'Not answered'}
              </Badge>
              {point.source === 'Manual' ? (
                <Badge variant="outline" className="text-[10px]">
                  Written by me
                </Badge>
              ) : null}
            </div>
            {answer?.why ? <p className="mt-2 text-xs text-slate-700">{answer.why}</p> : null}
            {answer?.authority ? (
              <p className="mt-1 text-[11px] text-slate-600">Authority: {answer.authority}</p>
            ) : (
              <p className="mt-1 text-[11px] text-amber-800">No authority given.</p>
            )}
            {answer?.evidence_needed ? (
              <p className="mt-1 text-[11px] text-slate-600">Evidence needed: {answer.evidence_needed}</p>
            ) : null}
            {!answer ? (
              <p className="mt-1 text-[11px] text-red-700">
                This point was not answered. Rebuild the solution so it is dealt with.
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}