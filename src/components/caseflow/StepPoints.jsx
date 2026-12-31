import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, AlertTriangle } from 'lucide-react';
import FlowPointRow from '@/components/caseflow/FlowPointRow';
import AddFlowPoint from '@/components/caseflow/AddFlowPoint';
import OwnFactList from '@/components/caseflow/OwnFactList';
import { latestResult } from '@/lib/caseflow';
import { valueOf } from '@/lib/caseflowSteps';

// Step 7: the points found in the documents, plus the facts. Reading the documents is the
// only thing on this step that uses credits, and it only runs when the button is tapped.

const PRIORITY = ['Judgments', 'Orders', 'Witness statements', 'Application notices', 'Transcripts', 'Skeleton arguments'];

function pickDocuments(documents) {
  return [...documents]
    .filter((document) => document.text)
    .sort((a, b) => {
      const left = PRIORITY.indexOf(a.category);
      const right = PRIORITY.indexOf(b.category);
      return (left === -1 ? 99 : left) - (right === -1 ? 99 : right);
    })
    .slice(0, 6);
}

export default function StepPoints({
  matterId,
  documents,
  points,
  answers,
  flow,
  onReloadPoints,
  pushAi,
  invalidate,
  ownFacts = [],
  onAddOwnFact,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const read = latestResult(flow?.ai_results, 'read');

  const readDocuments = async () => {
    setBusy(true);
    setError('');
    try {
      const chosen = pickDocuments(documents);
      if (!chosen.length) throw new Error('Upload at least one document with readable text first.');
      const response = await base44.functions.invoke('caseFlowReadDocuments', {
        our_side: valueOf(answers, 'matter.side'),
        goal: valueOf(answers, 'wanted.goal'),
        documents: chosen.map((document) => ({
          id: document.id,
          file_name: document.file_name,
          category: document.category,
          text: document.text,
        })),
      });
      if (response.data?.error) throw new Error(response.data.error);
      const data = response.data;

      if (Array.isArray(data.points) && data.points.length) {
        await base44.entities.JudgmentPoint.bulkCreate(
          data.points.map((point) => ({
            matter_id: matterId,
            document_id: point.document_id || chosen[0].id,
            title: point.title,
            point_type: point.point_type,
            paragraph_ref: point.paragraph_ref,
            exact_quote: point.exact_quote,
            what_is_wrong: point.what_is_wrong,
            why_it_matters: point.why_it_matters,
            source: 'AI',
            status: 'Open',
            run_number: 1,
          }))
        );
      }

      await pushAi('read', {
        at: new Date().toISOString(),
        facts: data.facts || [],
        added: data.points?.length || 0,
        dropped: data.dropped || [],
        documents_read: data.documents_read || [],
      });
      await onReloadPoints();
      await invalidate('points');
    } catch (err) {
      setError(err.message || 'The documents could not be read.');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (point, status) => {
    await base44.entities.JudgmentPoint.update(point.id, { status });
    await onReloadPoints();
    await invalidate('points');
  };

  const visible = [...points].sort((a, b) => {
    const order = { Kept: 0, Open: 1, Dismissed: 2 };
    return (order[a.status] ?? 1) - (order[b.status] ?? 1);
  });
  const kept = points.filter((point) => point.status === 'Kept').length;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        Keep the points that matter. Nothing is deleted, and the AI never changes a point you have kept.
      </p>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900">Read my documents</p>
            <p className="text-xs text-slate-500">Uses credits. Reads the case file and lists the facts and points.</p>
          </div>
          {read?.stale ? <Badge className="bg-amber-100 text-amber-800">Out of date</Badge> : null}
        </div>
        <Button className="mt-3 h-12 w-full bg-slate-900 text-base" onClick={readDocuments} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          Read my documents
        </Button>
        {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
        {read ? (
          <p className="mt-2 text-[11px] text-slate-500">
            Run {read.version} · {read.added} point{read.added === 1 ? '' : 's'} added
            {read.dropped?.length ? ` · ${read.dropped.length} dropped because the passage was not word for word` : ''}
          </p>
        ) : null}
      </div>

      {read?.facts?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Facts from the documents</p>
          <ul className="mt-2 space-y-1">
            {read.facts.map((fact, index) => (
              <li key={`${fact.text}-${index}`} className="text-sm text-slate-700">
                <span className="block">{fact.text}</span>
                <span className="block text-[11px] text-slate-500">
                  {fact.document_name}
                  {fact.date ? ` · ${fact.date}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Points ({points.length}) · {kept} kept
        </p>
      </div>

      {points.length === 0 ? (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          No points yet. Read the documents, or add your own.
        </div>
      ) : null}

      {visible.map((point) => (
        <FlowPointRow key={point.id} point={point} onStatus={setStatus} />
      ))}

      <AddFlowPoint matterId={matterId} documents={documents} onSaved={onReloadPoints} />

      <OwnFactList ownFacts={ownFacts} onAdd={onAddOwnFact} />
    </div>
  );
}