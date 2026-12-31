import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle2, CircleAlert, Download, FileText, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import DeadlineCard from '@/components/caseflow/DeadlineCard';
import { STALE, answerRows, daysLeftText, flattenAuthorities, formatDate, latestResult } from '@/lib/caseflow';
import { DOC_CHECKLIST, valueOf } from '@/lib/caseflowSteps';

// Step 10: the plan, the rating and the finish buttons. Building the solution is the only
// thing here that uses credits.

const RATING_STYLE = {
  Strong: { className: 'border-green-300 bg-green-50 text-green-900', Icon: CheckCircle2 },
  Reasonable: { className: 'border-lime-300 bg-lime-50 text-lime-900', Icon: CheckCircle2 },
  Arguable: { className: 'border-amber-300 bg-amber-50 text-amber-900', Icon: CircleAlert },
  Weak: { className: 'border-red-300 bg-red-50 text-red-900', Icon: AlertTriangle },
};

function Section({ title, lines }) {
  if (!lines?.length) return null;
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      <ul className="mt-1 space-y-1">
        {lines.map((line, index) => (
          <li key={`${title}-${index}`} className="text-sm text-slate-800">
            {index + 1}. {line}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function StepSolution({
  matter,
  flow,
  answers,
  points,
  documents,
  deadline,
  rating,
  pushAi,
  invalidate,
  onRunAgain,
  onDownload,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const solution = latestResult(flow?.ai_results, 'solution');
  const style = RATING_STYLE[rating.rating] || RATING_STYLE.Weak;
  const Icon = style.Icon;

  const build = async () => {
    setBusy(true);
    setError('');
    try {
      const kept = points.filter((point) => point.status === 'Kept');
      const authorities = flattenAuthorities(kept, answers);
      const response = await base44.functions.invoke('caseFlowSolution', {
        matter_name: matter?.matter_name || '',
        answers: answerRows(answers),
        points: kept.map((point) => ({
          title: point.title,
          status: point.status,
          what_is_wrong: point.what_is_wrong,
          why_it_matters: point.why_it_matters,
          already_decided: valueOf(answers, `history.decided.${point.id}`) || 'not sure',
          authority:
            (point.authorities || []).find(
              (authority) =>
                authority.check_status === 'Found on official source' &&
                valueOf(answers, `law.${point.id}.${authority.citation}`) === 'use'
            )?.citation || '',
        })),
        authorities: authorities.map((authority) => ({
          name: authority.name,
          citation: authority.citation,
          check_status: authority.check_status,
          paragraph_ref: authority.paragraph_ref,
          stance: authority.stance,
          use: authority.use,
        })),
        documents: DOC_CHECKLIST.map((item) => ({
          name: item.label,
          state: answers[`docs.${item.id}`]?.unsure ? 'Not sure' : answers[`docs.${item.id}`]?.value || 'Not answered',
        })),
        deadline: deadline?.deadline
          ? `${formatDate(deadline.deadline)} (${daysLeftText(deadline)})${deadline.source ? `, ${deadline.source}` : ''}`
          : 'no deadline recorded',
      });
      if (response.data?.error) throw new Error(response.data.error);
      await pushAi('solution', { at: new Date().toISOString(), data: response.data });
      await invalidate('solution');
    } catch (err) {
      setError(err.message || 'The solution could not be built.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <DeadlineCard deadline={deadline} />

      <div className={`rounded-2xl border-2 p-4 ${style.className}`}>
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="h-5 w-5" />
          Rating: {rating.rating}
        </p>
        <p className="mt-1 text-xs">
          Set by the weakest issue. It shows how prepared the case is, not whether it will win.
        </p>
        <ul className="mt-2 space-y-1">
          {rating.reasons.map((reason, index) => (
            <li key={index} className="text-xs">
              {reason.kind === 'blocker' ? 'Blocker: ' : reason.kind === 'gap' ? 'Gap: ' : ''}
              {reason.text}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900">Build solution</p>
            <p className="text-xs text-slate-500">
              Uses credits. Route, legal test, gaps, their best points and the next three actions.
            </p>
          </div>
          {solution?.stale ? <Badge className="bg-amber-100 text-amber-800">{STALE}</Badge> : null}
        </div>
        <Button className="mt-3 h-12 w-full bg-slate-900 text-base" onClick={build} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          Build solution
        </Button>
        {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
        {solution?.stale ? (
          <p className="mt-2 text-[11px] text-amber-800">
            An answer changed after this was built. Nothing is re-run automatically, and the earlier version is kept.
          </p>
        ) : null}
      </div>

      {solution ? (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3">
          {solution.data?.route ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Best route</p>
              <p className="text-sm font-semibold text-slate-900">{solution.data.route}</p>
              {solution.data.route_reason ? <p className="mt-1 text-sm text-slate-700">{solution.data.route_reason}</p> : null}
            </div>
          ) : null}
          {solution.data?.legal_test ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Legal test</p>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{solution.data.legal_test}</p>
            </div>
          ) : null}
          <Section title="Evidence gaps" lines={solution.data?.evidence_gaps} />
          <Section title="Their best points" lines={solution.data?.their_best_points} />
          <Section title="Our answers" lines={solution.data?.our_answers} />
          <Section title="Next 3 actions" lines={solution.data?.next_actions} />
          <Section title="Documents to draft" lines={solution.data?.documents_to_draft} />
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          No solution yet. Tap Build solution when you are ready.
        </div>
      )}

      <div className="space-y-2 pt-1">
        <Link to={`/DocumentGenerator?matter=${matter?.id || ''}`}>
          <Button className="h-12 w-full bg-amber-600 text-base hover:bg-amber-700">
            <FileText className="mr-2 h-4 w-4" />
            Draft documents
          </Button>
        </Link>
        <Button variant="outline" className="h-12 w-full text-base" onClick={onDownload}>
          <Download className="mr-2 h-4 w-4" />
          Download full case summary (Word)
        </Button>
        <Button variant="ghost" className="h-12 w-full text-base" onClick={onRunAgain}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Run again
        </Button>
      </div>
    </div>
  );
}