import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Scale, Search } from 'lucide-react';
import FlowAuthorityRow from '@/components/caseflow/FlowAuthorityRow';
import OwnCases from '@/components/caseflow/OwnCases';
import { latestResult } from '@/lib/caseflow';
import { sortAuthorities } from '@/lib/judgmentAuthority';
import { valueOf } from '@/lib/caseflowSteps';

// Step 9: the law for each point, for us and against us, highest court first. Only cases
// proved on the official page can be used. "Find law" is the only thing here that uses
// credits.

function mergeAuthorities(point, incoming) {
  const merged = [...(point.authorities || [])];
  incoming.forEach((authority) => {
    const index = merged.findIndex(
      (existing) => String(existing.citation || '').toLowerCase() === String(authority.citation || '').toLowerCase()
    );
    if (index === -1) merged.push(authority);
    else merged[index] = { ...merged[index], ...authority, lead: merged[index].lead };
  });
  return merged;
}

export default function StepLaw({
  matter,
  answers,
  points,
  onAnswer,
  flow,
  pushAi,
  invalidate,
  onReloadPoints,
  ownCases = [],
  onAddOwnCase,
}) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const lawResult = latestResult(flow?.ai_results, 'law');
  const kept = points.filter((point) => point.status === 'Kept');

  const runFindLaw = async (targetPoints) => {
    setBusy(targetPoints.length === 1 ? targetPoints[0].id : 'all');
    setError('');
    try {
      if (!targetPoints.length) throw new Error('Keep at least one point in step 7 first.');
      const response = await base44.functions.invoke('caseFlowLaw', {
        our_side: valueOf(answers, 'matter.side'),
        court: matter?.court || valueOf(answers, 'matter.court'),
        goal: valueOf(answers, 'wanted.goal'),
        points: targetPoints.slice(0, 6).map((point) => ({
          id: point.id,
          title: point.title,
          what_is_wrong: point.what_is_wrong,
          why_it_matters: point.why_it_matters,
          already_decided: valueOf(answers, `history.decided.${point.id}`) || 'not sure',
        })),
      });
      if (response.data?.error) throw new Error(response.data.error);
      const items = response.data.items || [];

      for (const item of items) {
        const point = targetPoints.find((row) => row.id === item.point_id);
        if (!point || !item.authorities?.length) continue;
        await base44.entities.JudgmentPoint.update(point.id, {
          authorities: mergeAuthorities(point, item.authorities),
        });
      }

      await pushAi('law', {
        at: new Date().toISOString(),
        points: targetPoints.map((point) => point.id),
        checked: response.data.checked || 0,
        found: response.data.found || 0,
      });
      await onReloadPoints();
      await invalidate('law');
    } catch (err) {
      setError(err.message || 'The law could not be found.');
    } finally {
      setBusy('');
    }
  };

  if (!kept.length) {
    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Keep at least one point in step 7 and come back. The law is found for the points you keep.
        </div>
        <OwnCases
          ownCases={ownCases}
          answers={answers}
          onAnswer={onAnswer}
          onAdd={onAddOwnCase}
          ourSide={valueOf(answers, 'matter.side')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        Every case is checked against its official page in code. A case that cannot be checked is never used.
      </p>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900">Find law</p>
            <p className="text-xs text-slate-500">Uses credits. Finds authorities for and against us on each kept point.</p>
          </div>
          {lawResult?.stale ? <Badge className="bg-amber-100 text-amber-800">Out of date</Badge> : null}
        </div>
        <Button
          className="mt-3 h-12 w-full bg-slate-900 text-base"
          onClick={() => runFindLaw(kept)}
          disabled={Boolean(busy)}
        >
          {busy === 'all' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
          Find law
        </Button>
        {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
        {lawResult ? (
          <p className="mt-2 text-[11px] text-slate-500">
            Run {lawResult.version} · {lawResult.found} of {lawResult.checked} cases proved on the official page
          </p>
        ) : null}
      </div>

      {kept.map((point) => {
        const sorted = sortAuthorities(point.authorities || []);
        const forUs = sorted.filter((authority) => authority.stance !== 'against');
        const against = sorted.filter((authority) => authority.stance === 'against');
        return (
          <div key={point.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <p className="flex items-start gap-2 text-sm font-semibold text-slate-900">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              {point.title}
            </p>

            {!sorted.length ? (
              <p className="mt-2 text-xs text-slate-600">No authority found yet for this point.</p>
            ) : null}

            {forUs.length ? (
              <div className="mt-2 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">For us</p>
                {forUs.map((authority) => (
                  <FlowAuthorityRow
                    key={`${authority.citation}-for`}
                    authority={authority}
                    decision={valueOf(answers, `law.${point.id}.${authority.citation}`)}
                    onDecide={(decision) =>
                      onAnswer(`law.${point.id}.${authority.citation}`, {
                        value: decision,
                        source: 'You',
                        confirmed: true,
                        unsure: false,
                        notes: '',
                      })
                    }
                  />
                ))}
              </div>
            ) : null}

            {against.length ? (
              <div className="mt-2 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Against us</p>
                {against.map((authority) => (
                  <FlowAuthorityRow
                    key={`${authority.citation}-against`}
                    authority={authority}
                    decision={valueOf(answers, `law.${point.id}.${authority.citation}`)}
                    onDecide={(decision) =>
                      onAnswer(`law.${point.id}.${authority.citation}`, {
                        value: decision,
                        source: 'You',
                        confirmed: true,
                        unsure: false,
                        notes: '',
                      })
                    }
                  />
                ))}
              </div>
            ) : null}

            <Button
              variant="outline"
              className="mt-3 h-10 w-full text-xs"
              onClick={() => runFindLaw([point])}
              disabled={Boolean(busy)}
            >
              {busy === point.id ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Search className="mr-2 h-3 w-3" />}
              Find more for this point
            </Button>
          </div>
        );
      })}

      <OwnCases
        ownCases={ownCases}
        answers={answers}
        onAnswer={onAnswer}
        onAdd={onAddOwnCase}
        ourSide={valueOf(answers, 'matter.side')}
      />
    </div>
  );
}