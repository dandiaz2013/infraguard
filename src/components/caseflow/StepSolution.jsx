import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import DeadlineCard from '@/components/caseflow/DeadlineCard';
import SectionActions from '@/components/caseflow/SectionActions';
import SolutionNoteBox from '@/components/caseflow/SolutionNoteBox';
import RedoConfirm from '@/components/caseflow/RedoConfirm';
import VersionHistory from '@/components/caseflow/VersionHistory';
import PointAnswerList from '@/components/caseflow/PointAnswerList';
import {
  STALE,
  answerRows,
  daysLeftText,
  diffSolution,
  flattenAuthorities,
  formatDate,
  latestResult,
  ownAuthorities,
} from '@/lib/caseflow';
import { DOC_CHECKLIST, valueOf } from '@/lib/caseflowSteps';
import { orderLabel } from '@/lib/caseOrders';

// Step 10: the plan, built from the Target Order and everything the user wrote. Building or
// redoing it is the only thing here that uses credits, and it always asks first.

const RATING_STYLE = {
  Strong: { className: 'border-green-300 bg-green-50 text-green-900', Icon: CheckCircle2 },
  Reasonable: { className: 'border-lime-300 bg-lime-50 text-lime-900', Icon: CheckCircle2 },
  Arguable: { className: 'border-amber-300 bg-amber-50 text-amber-900', Icon: CircleAlert },
  Weak: { className: 'border-red-300 bg-red-50 text-red-900', Icon: AlertTriangle },
};

const SECTIONS = [
  { key: 'route', title: 'Best route' },
  { key: 'legal_test', title: 'Legal test' },
  { key: 'evidence_gaps', title: 'Evidence gaps' },
  { key: 'their_best_points', title: 'Their best points' },
  { key: 'our_answers', title: 'Our answers' },
  { key: 'next_actions', title: 'Next actions' },
  { key: 'documents_to_draft', title: 'Documents to draft' },
  { key: 'point_answers', title: 'My points, answered' },
];

const SECTION_FIELDS = {
  route: ['route', 'route_reason'],
  legal_test: ['legal_test'],
  evidence_gaps: ['evidence_gaps'],
  their_best_points: ['their_best_points'],
  our_answers: ['our_answers'],
  next_actions: ['next_actions'],
  documents_to_draft: ['documents_to_draft'],
  point_answers: ['point_answers', 'corrections_answered'],
};

function mergeSection(previous, next, section) {
  if (!previous || section === 'all') return next;
  const merged = { ...previous };
  (SECTION_FIELDS[section] || []).forEach((field) => {
    merged[field] = next[field];
  });
  merged.checks = next.checks;
  return merged;
}

function SectionBlock({ section, data, corrections, onAddCorrection, onRedo, busy }) {
  const value = data?.[section.key];
  const lines = Array.isArray(value) ? value : [];
  const text = Array.isArray(value) ? '' : value;
  const own = corrections.filter((correction) => correction.section === section.key);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{section.title}</p>
        <button
          type="button"
          onClick={() => onRedo(section.key)}
          disabled={busy}
          className="shrink-0 rounded-lg border border-slate-300 px-2 py-1 text-[10px] text-slate-700"
        >
          Redo this section
        </button>
      </div>

      {section.key === 'route' && data?.route ? (
        <>
          <p className="mt-1 text-sm font-semibold text-slate-900">{data.route}</p>
          {data.route_reason ? <p className="mt-1 text-sm text-slate-700">{data.route_reason}</p> : null}
        </>
      ) : null}

      {section.key === 'legal_test' && text ? (
        <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{text}</p>
      ) : null}

      {lines.length ? (
        <ul className="mt-1 space-y-1">
          {lines.map((line, index) => (
            <li key={index} className="text-sm text-slate-800">
              <span className="flex gap-1">
                <span className="shrink-0 text-slate-400">{index + 1}.</span>
                <span className="min-w-0">{line}</span>
              </span>
              <SectionActions
                section={section.key}
                targetText={line}
                compact
                onAdd={(correction) => onAddCorrection({ ...correction, section: section.key })}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {section.key === 'point_answers' ? (
        <div className="mt-1">
          <PointAnswerList answers={data?.point_answers || []} keptPoints={data?.kept_points || []} />
        </div>
      ) : null}

      {!lines.length && !text && section.key !== 'point_answers' ? (
        <p className="mt-1 text-xs text-slate-500">Nothing here yet.</p>
      ) : null}

      {section.key !== 'point_answers' ? (
        <SectionActions
          section={section.key}
          targetText={text || ''}
          onAdd={(correction) => onAddCorrection({ ...correction, section: section.key })}
        />
      ) : null}

      {own.length ? (
        <div className="mt-2 space-y-1 rounded-lg bg-slate-50 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Written by me</p>
          {own.map((correction) => (
            <p key={correction.id} className="text-[11px] text-slate-800">
              <Badge variant="outline" className="mr-1 text-[10px]">
                {correction.kind}
              </Badge>
              {correction.target_text ? <span className="text-slate-500">“{correction.target_text}” </span> : null}
              {correction.text || 'marked as correct'}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function StepSolution({
  matter,
  flow,
  answers,
  points,
  documents = [],
  corrections = [],
  ownCases = [],
  orders = [],
  targetOrder,
  deadline,
  rating,
  pushAi,
  onAddCorrection,
  onRestoreVersion,
  onJump,
  onDownload,
  onRunAgain,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState({ open: false, section: 'all' });

  const versions = flow?.ai_results?.solution || [];
  const latest = latestResult(flow?.ai_results, 'solution');
  const previous = versions.length > 1 ? versions[versions.length - 2] : null;
  const kept = points.filter((point) => point.status === 'Kept');

  const authorities = useMemo(
    () => [...flattenAuthorities(kept, answers), ...ownAuthorities(ownCases, answers)],
    [kept, answers, ownCases]
  );
  const usedVerified = authorities.filter(
    (authority) => authority.use === 'use' && authority.check_status === 'Found on official source'
  );
  const style = RATING_STYLE[rating.rating] || RATING_STYLE.Weak;
  const Icon = style.Icon;

  const blocked = !targetOrder || !kept.length || !usedVerified.length;
  const changes = previous && latest ? diffSolution(previous.data, latest.data) : [];

  const runRedo = async (section) => {
    if (!targetOrder) return;
    setBusy(true);
    setError('');
    try {
      const targetDocument = documents.find((document) => document.id === targetOrder.document_id);
      const response = await base44.functions.invoke('caseFlowSolution', {
        matter_name: matter?.matter_name || '',
        our_side: valueOf(answers, 'matter.side'),
        court: matter?.court,
        goal: valueOf(answers, 'wanted.goal'),
        section,
        previous: section === 'all' ? null : latest?.data || null,
        target_order: {
          judge: targetOrder.judge || '',
          order_date: targetOrder.order_date || '',
          court: targetOrder.court || '',
          result: targetOrder.result || '',
          file_name: targetOrder.file_name || '',
          text: targetDocument?.text || '',
          appeal_filed_date: targetOrder.appeal_filed_date || '',
          appeal_number: targetOrder.appeal_number || '',
          permission_status: targetOrder.permission_status || '',
        },
        background_orders: orders
          .filter((order) => order.id !== targetOrder.id)
          .map((order) => ({
            judge: order.judge || '',
            order_date: order.order_date || '',
            result: order.result || '',
            status: order.status || 'Not set',
          })),
        answers: answerRows(answers),
        points: kept.map((point) => ({
          id: point.id,
          title: point.title,
          source: point.source,
          exact_quote: point.exact_quote,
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
        own_facts: (flow?.own_facts || []).map((fact) => fact.text),
        corrections: corrections.map((correction) => ({
          id: correction.id,
          section: correction.section,
          kind: correction.kind,
          target_text: correction.target_text,
          text: correction.text,
        })),
        authorities: authorities.map((authority) => ({
          name: authority.name,
          citation: authority.citation,
          check_status: authority.check_status,
          paragraph_ref: authority.paragraph_ref,
          stance: authority.stance,
          use: authority.use,
          overturned: authority.overturned || false,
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
      const returned = response.data;
      const data = mergeSection(latest?.data, returned, section);
      data.kept_points = kept.map((point) => ({ id: point.id, title: point.title, source: point.source }));
      await pushAi('solution', {
        at: new Date().toISOString(),
        data,
        section,
        target_order_id: targetOrder.id,
        target_order_label: orderLabel(targetOrder),
      });
      setConfirm({ open: false, section: 'all' });
    } catch (err) {
      setError(err.message || 'The solution could not be built.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className={`rounded-2xl border-2 p-3 ${targetOrder ? 'border-amber-300 bg-amber-50' : 'border-red-300 bg-red-50'}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">Target order</p>
            {targetOrder ? (
              <>
                <p className="mt-1 text-sm font-semibold text-slate-900">{orderLabel(targetOrder)}</p>
                {targetOrder.result ? <p className="mt-1 text-xs text-slate-700">{targetOrder.result}</p> : null}
              </>
            ) : (
              <p className="mt-1 text-sm font-semibold text-red-900">No target order chosen yet</p>
            )}
          </div>
          <Button variant="outline" size="sm" className="h-9 shrink-0 text-xs" onClick={() => onJump(2)}>
            Change
          </Button>
        </div>
        <p className="mt-1 text-[11px] text-slate-600">
          Deadline, route, grounds and evidence use this order only. Other orders are background history.
        </p>
      </div>

      <DeadlineCard deadline={deadline} />

      <div className={`rounded-2xl border-2 p-4 ${style.className}`}>
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="h-5 w-5" />
          Rating: {rating.rating}
        </p>
        <p className="mt-1 text-xs">Set by the weakest issue. It shows how prepared the case is, not whether it will win.</p>
        <ul className="mt-2 space-y-1">
          {rating.reasons.map((reason, index) => (
            <li key={index} className="text-xs">
              {reason.kind === 'blocker' ? 'Blocker: ' : reason.kind === 'gap' ? 'Gap: ' : ''}
              {reason.text}
            </li>
          ))}
        </ul>
      </div>

      <SolutionNoteBox onAdd={onAddCorrection} />

      {blocked ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm font-semibold text-amber-900">Before you spend credits</p>
          <ul className="mt-1 space-y-1 text-xs text-amber-900">
            {!targetOrder ? (
              <li>
                No target order.{' '}
                <button type="button" className="underline" onClick={() => onJump(2)}>
                  Choose it in step 2
                </button>
              </li>
            ) : null}
            {!kept.length ? (
              <li>
                No point is kept.{' '}
                <button type="button" className="underline" onClick={() => onJump(7)}>
                  Keep a point in step 7
                </button>
              </li>
            ) : null}
            {!usedVerified.length ? (
              <li>
                No verified authority chosen.{' '}
                <button type="button" className="underline" onClick={() => onJump(9)}>
                  Choose a case in step 9
                </button>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {latest ? 'Redo whole solution' : 'Build solution'}
            </p>
            <p className="text-xs text-slate-500">
              Uses credits. Reads the target order, what you wrote, your kept points and the cases.
            </p>
          </div>
          {latest?.stale ? <Badge className="bg-amber-100 text-amber-800">{STALE}</Badge> : null}
        </div>
        <Button
          className="mt-3 h-12 w-full bg-slate-900 text-base"
          onClick={() => setConfirm({ open: true, section: 'all' })}
          disabled={busy || blocked}
        >
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          {latest ? 'Redo whole solution' : 'Build solution'}
        </Button>
        {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
        {latest?.stale ? (
          <p className="mt-2 text-[11px] text-amber-800">
            Something changed after this was built. Nothing is re-run automatically, and the earlier versions are kept.
          </p>
        ) : null}
        {latest?.data?.checks?.failures?.length ? (
          <p className="mt-2 text-[11px] text-red-700">
            The check still reports: {latest.data.checks.failures.join('; ')}
          </p>
        ) : null}
      </div>

      {latest ? (
        <>
          <div className="space-y-3">
            {SECTIONS.map((section) => (
              <SectionBlock
                key={section.key}
                section={section}
                data={latest.data}
                corrections={corrections}
                onAddCorrection={onAddCorrection}
                onRedo={(key) => setConfirm({ open: true, section: key })}
                busy={busy || blocked}
              />
            ))}
          </div>

          {changes.length ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <p className="text-sm font-semibold text-slate-900">What changed</p>
              <p className="text-[11px] text-slate-500">Against version {previous?.version}.</p>
              <div className="mt-2 space-y-2">
                {changes.map((change) => (
                  <div key={change.label} className="rounded-lg bg-slate-50 p-2">
                    <p className="text-[11px] font-semibold text-slate-700">{change.label}</p>
                    <p className="text-[11px] text-slate-500">Before: {change.before}</p>
                    <p className="text-[11px] text-slate-800">After: {change.after}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <VersionHistory versions={versions} onRestore={onRestoreVersion} busy={busy} />
        </>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          No solution yet. Write anything that is wrong or missing above, then build it.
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

      <RedoConfirm
        open={confirm.open}
        onOpenChange={(open) => setConfirm({ ...confirm, open })}
        targetOrder={targetOrder}
        corrections={corrections}
        points={points}
        authorities={authorities}
        section={confirm.section}
        busy={busy}
        onYes={() => runRedo(confirm.section)}
      />
    </div>
  );
}