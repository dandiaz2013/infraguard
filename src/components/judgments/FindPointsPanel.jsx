import React, { useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Loader2, Search, Play, Square, RotateCcw, Info } from 'lucide-react';
import { callPlan } from '@/lib/judgmentPoints';

const summarise = (point) => ({
  title: point.title,
  exact_quote: point.exact_quote,
  paragraph_ref: point.paragraph_ref,
  status: point.status,
  source: point.source,
});

export default function FindPointsPanel({ matterId, documentId, review, points, text, onReload }) {
  const [ourCase, setOurCase] = useState(review?.our_case || '');
  const [armed, setArmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [stopAfterSection, setStopAfterSection] = useState(false);
  const [summary, setSummary] = useState(null);
  const [progress, setProgress] = useState('');

  const stopRef = useRef(false);
  const reviewIdRef = useRef(review?.id || '');

  const plan = callPlan(text);

  const persist = async (run, failed) => {
    const existing = (review?.runs || []).filter((item) => item.run_number !== run.run_number);
    const patch = { runs: [...existing, run], failed_tasks: failed, status: 'In progress', our_case: ourCase };
    if (reviewIdRef.current) {
      await base44.entities.JudgmentReview.update(reviewIdRef.current, patch);
    } else {
      const created = await base44.entities.JudgmentReview.create({
        matter_id: matterId,
        document_id: documentId,
        ...patch,
      });
      reviewIdRef.current = created.id;
    }
  };

  const startRun = async (tasks, runNumber) => {
    setRunning(true);
    setArmed(false);
    setSummary(null);
    stopRef.current = false;

    const run = {
      run_number: runNumber,
      started_at: new Date().toISOString(),
      sections: [],
      counts: { found: 0, fresh: 0, already_listed: 0, rejected: 0 },
      already_listed: [],
      rejected: [],
      supports_manual: [],
      complete: false,
    };
    const failed = [];
    let live = [...points];
    let index = 0;

    for (const task of tasks) {
      if (index > 0 && stopRef.current) {
        run.stopped = true;
        break;
      }
      index += 1;
      setProgress(`${task.label} (${index} of ${tasks.length})`);

      try {
        const payload = {
          our_case: ourCase,
          section_label: task.label,
          existing_points: live.map(summarise),
          ...(task.kind === 'section'
            ? { mode: 'section', text: task.text }
            : { mode: 'whole', single_pass: plan.short, text }),
        };
        const response = await base44.functions.invoke('judgmentPoints', payload);
        const data = response.data || {};

        if (data.points?.length) {
          const created = await base44.entities.JudgmentPoint.bulkCreate(
            data.points.map((point) => ({
              matter_id: matterId,
              document_id: documentId,
              source: 'AI',
              status: 'Open',
              run_number: runNumber,
              title: point.title,
              point_type: point.point_type,
              paragraph_ref: point.paragraph_ref,
              exact_quote: point.exact_quote,
              what_is_wrong: point.what_is_wrong,
              why_it_matters: point.why_it_matters,
              possible_duplicate: point.possible_duplicate,
            }))
          );
          live = [...live, ...created];
        }

        const counts = data.counts || {};
        run.counts.found += counts.found || 0;
        run.counts.fresh += counts.fresh || 0;
        run.counts.already_listed += counts.already_listed || 0;
        run.counts.rejected += counts.rejected || 0;
        run.already_listed.push(...(data.already_listed || []));
        run.rejected.push(...(data.rejected || []));
        run.supports_manual.push(...(data.supports_manual || []));
        run.sections.push({ label: task.label, status: 'done', fresh: counts.fresh || 0 });
      } catch (error) {
        const message = error?.response?.data?.error || error.message;
        failed.push({ label: task.label, kind: task.kind, from: task.from, to: task.to });
        run.sections.push({ label: task.label, status: 'failed', error: message });
      }

      await persist(run, failed);
      onReload?.();
    }

    run.complete = !run.stopped && failed.length === 0;
    await persist(run, failed);
    setRunning(false);
    setProgress('');
    setSummary(run);
    onReload?.();
  };

  const tasksForRun = () =>
    plan.short
      ? [{ kind: 'whole', label: 'The whole judgment' }]
      : [
          ...plan.sections.map((section) => ({ kind: 'section', label: section.label, text: section.text, from: section.from, to: section.to })),
          { kind: 'whole', label: 'The whole judgment' },
        ];

  const retryFailed = () => {
    const tasks = (review?.failed_tasks || []).map((failedTask) =>
      failedTask.kind === 'section'
        ? { kind: 'section', label: failedTask.label, text: text.slice(failedTask.from, failedTask.to), from: failedTask.from, to: failedTask.to }
        : { kind: 'whole', label: failedTask.label }
    );
    if (tasks.length) startRun(tasks, (review?.runs?.length || 0) + 1);
  };

  const saveOurCase = async () => {
    if (reviewIdRef.current) {
      await base44.entities.JudgmentReview.update(reviewIdRef.current, { our_case: ourCase });
    } else {
      const created = await base44.entities.JudgmentReview.create({
        matter_id: matterId,
        document_id: documentId,
        status: 'In progress',
        our_case: ourCase,
      });
      reviewIdRef.current = created.id;
    }
    onReload?.();
  };

  const addAnyway = async (item) => {
    await base44.entities.JudgmentPoint.create({
      matter_id: matterId,
      document_id: documentId,
      source: 'AI',
      status: 'Open',
      title: item.title,
      point_type: item.point_type,
      paragraph_ref: item.paragraph_ref,
      exact_quote: item.exact_quote,
      what_is_wrong: item.what_is_wrong,
      why_it_matters: item.why_it_matters,
    });
    onReload?.();
  };

  const applyPassage = async (item) => {
    const manual = points.find(
      (point) => point.source === 'Manual' && point.title.trim().toLowerCase() === item.title.trim().toLowerCase()
    );
    if (!manual) return;
    await base44.entities.JudgmentPoint.update(manual.id, {
      exact_quote: item.quote,
      paragraph_ref: item.paragraph_ref,
    });
    onReload?.();
  };

  const shown = summary || (review?.runs || [])[(review?.runs || []).length - 1];

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Search className="h-4 w-4 text-blue-600" />
          Find points
        </CardTitle>
        <Badge variant="outline">{points.length} points already listed</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <Label htmlFor="our-case">What we argued (optional)</Label>
          <Textarea
            id="our-case"
            rows={2}
            value={ourCase}
            onChange={(event) => setOurCase(event.target.value)}
            onBlur={saveOurCase}
            placeholder="Sent to the AI to help it find arguments the judge never dealt with."
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3">
          <p className="text-xs text-slate-700">
            This run will make <span className="font-semibold">{plan.calls}</span> AI call{plan.calls === 1 ? '' : 's'}
            {plan.short ? ' (a short judgment needs one call in total).' : `: ${plan.sections.length} sections and one call over the whole judgment.`}
          </p>
          {!running && !armed && (
            <Button size="sm" onClick={() => setArmed(true)} disabled={!text}>
              <Play className="mr-1 h-4 w-4" /> Go ahead
            </Button>
          )}
          {armed && !running && (
            <Button size="sm" onClick={() => startRun(tasksForRun(), (review?.runs?.length || 0) + 1)}>
              <Play className="mr-1 h-4 w-4" /> Go ahead - start the run
            </Button>
          )}
          {running && (
            <Button size="sm" variant="outline" onClick={() => { stopRef.current = true; }}>
              <Square className="mr-1 h-4 w-4" /> Stop after this section
            </Button>
          )}
          {(review?.failed_tasks || []).length > 0 && !running && (
            <Button size="sm" variant="outline" onClick={retryFailed}>
              <RotateCcw className="mr-1 h-4 w-4" /> Retry failed sections ({(review?.failed_tasks || []).length})
            </Button>
          )}
          {running && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
        </div>

        {running && <p className="text-xs text-slate-600">Reading {progress}. Each section is saved as it finishes.</p>}

        {shown && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Last run: {shown.counts?.fresh || 0} new · {shown.counts?.already_listed || 0} already listed · {shown.counts?.rejected || 0} rejected
            </p>

            {shown.sections?.some((section) => section.status === 'failed') && (
              <div className="text-xs text-red-800">
                {shown.sections.filter((section) => section.status === 'failed').map((section) => (
                  <p key={section.label}>{section.label} failed: {section.error}</p>
                ))}
              </div>
            )}

            {shown.supports_manual?.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-700">Passages that support your own points</p>
                {shown.supports_manual.map((item, index) => (
                  <div key={`${item.title}-${index}`} className="rounded border p-2">
                    <p className="text-xs font-medium text-slate-900">{item.title}</p>
                    <p className="text-xs italic text-slate-700">"{item.quote}" (paragraph {item.paragraph_ref || 'not found'})</p>
                    <Button size="sm" variant="outline" className="mt-1" onClick={() => applyPassage(item)}>Use this passage</Button>
                  </div>
                ))}
              </div>
            )}

            {shown.already_listed?.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-700">Already listed - not added</p>
                {shown.already_listed.map((item, index) => (
                  <div key={`${item.title}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500">{item.reason}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => addAnyway(item)}>Add anyway</Button>
                  </div>
                ))}
              </div>
            )}

            {shown.rejected?.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-700">Rejected in code - not added</p>
                {shown.rejected.map((item, index) => (
                  <p key={`${item.title}-${index}`} className="text-xs text-slate-600">{item.title}: {item.reason}</p>
                ))}
              </div>
            )}

            <p className="flex items-start gap-1 border-t pt-2 text-xs text-slate-600">
              <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              No run can prove every point has been found. Read the judgment yourself.
            </p>
          </div>
        )}

        {running && (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <Checkbox checked={stopAfterSection} onCheckedChange={(checked) => { setStopAfterSection(Boolean(checked)); stopRef.current = Boolean(checked); }} />
            Stop after this section
          </label>
        )}
      </CardContent>
    </Card>
  );
}