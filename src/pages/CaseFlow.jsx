import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ChevronDown, Loader2 } from 'lucide-react';
import FlowHeader from '@/components/caseflow/FlowHeader';
import FlowNav from '@/components/caseflow/FlowNav';
import UrgentBanner from '@/components/caseflow/UrgentBanner';
import StepQuestions from '@/components/caseflow/StepQuestions';
import StepDocuments from '@/components/caseflow/StepDocuments';
import StepPoints from '@/components/caseflow/StepPoints';
import StepHistory from '@/components/caseflow/StepHistory';
import StepLaw from '@/components/caseflow/StepLaw';
import StepSolution from '@/components/caseflow/StepSolution';
import useCaseFlow from '@/hooks/useCaseFlow';
import { STEPS, STEP_COUNT, stepById, valueOf } from '@/lib/caseflowSteps';
import {
  caseRating,
  deadlineInfo,
  flattenAuthorities,
  hasRestraintOrder,
  needList,
  stepState,
} from '@/lib/caseflow';
import { buildCaseFlowReport, downloadCaseFlowWord } from '@/lib/caseFlowSummary';

// "Run my case": ten steps from the matter record to a plan, saving after every tap.
// The AI only runs from the three labelled buttons inside steps 7, 9 and 10.

export default function CaseFlow() {
  const params = new URLSearchParams(window.location.search);
  const matterId = params.get('matter') || params.get('id') || '';
  const [showNeed, setShowNeed] = useState(false);
  const [note, setNote] = useState('');

  const { data: matter, isLoading: loadingMatter } = useQuery({
    queryKey: ['matter', matterId],
    queryFn: async () => {
      const rows = await base44.entities.Matter.filter({ id: matterId });
      return rows[0] || null;
    },
    enabled: Boolean(matterId),
  });

  const { data: documents = [], refetch: refetchDocuments } = useQuery({
    queryKey: ['caseFileDocuments', matterId, 'flow'],
    queryFn: async () => {
      const page = await base44.entities.CaseFileDocument.filter(
        { matter_id: matterId },
        { sort: '-created_date', limit: 100 }
      );
      return page.items || [];
    },
    enabled: Boolean(matterId),
  });

  const { data: points = [], refetch: refetchPoints } = useQuery({
    queryKey: ['judgmentPoints', matterId, 'flow'],
    queryFn: async () => {
      const page = await base44.entities.JudgmentPoint.filter(
        { matter_id: matterId },
        { sort: '-created_date', limit: 200 }
      );
      return page.items || [];
    },
    enabled: Boolean(matterId),
  });

  const { flow, loading, error, setAnswer, setStep, setStepStatus, pushAi, invalidate } = useCaseFlow({
    matterId,
    matter,
    documents,
  });

  const answers = flow?.answers || {};
  const stepStatus = flow?.step_status || {};
  const current = Math.min(Math.max(Number(flow?.current_step) || 1, 1), STEP_COUNT);
  const step = stepById(STEPS[current - 1].id);

  const deadline = useMemo(() => deadlineInfo(answers, matter), [answers, matter]);
  const authorities = useMemo(() => flattenAuthorities(points, answers), [points, answers]);
  const rating = useMemo(
    () => caseRating({ answers, points, authorities, deadline }),
    [answers, points, authorities, deadline]
  );
  const need = useMemo(() => needList(answers), [answers]);
  const states = useMemo(
    () => Object.fromEntries(STEPS.map((row) => [row.id, stepState(row, answers, stepStatus)])),
    [answers, stepStatus]
  );

  const goNext = async () => {
    if (step.custom) await setStepStatus(step.id, 'Done');
    if (current < STEP_COUNT) {
      await setStep(current + 1);
      setNote('');
    } else {
      await setStepStatus('solution', 'Done');
      setNote('That is all ten steps. Draft your documents, or download the summary.');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = async () => {
    if (current <= 1) return;
    await setStep(current - 1);
    setNote('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jump = async (number) => {
    await setStep(number);
    setNote('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const download = async () => {
    const report = buildCaseFlowReport({ matter, flow, points, authorities, rating, deadline, documents });
    await downloadCaseFlowWord(report);
  };

  const runAgain = async () => {
    await setStep(1);
    setNote('Back to step 1. Your answers and the earlier AI results are kept.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!matterId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-slate-700">Open this from a matter.</p>
        <Link to="/Matters">
          <Button className="mt-4">Go to Matters</Button>
        </Link>
      </div>
    );
  }

  if (loadingMatter) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
      </div>
    );
  }

  if (!matter) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-slate-700">Matter not found.</p>
          <Link to="/Matters">
            <Button className="mt-4" variant="outline">
              Back to Matters
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (loading || !flow) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
      </div>
    );
  }

  const renderStep = () => {
    if (step.custom) {
      if (step.id === 'documents') {
        return (
          <StepDocuments
            answers={answers}
            onAnswer={setAnswer}
            matterId={matterId}
            ourSide={valueOf(answers, 'matter.side') || matter.our_side}
            documents={documents}
            onReloadDocuments={async () => {
              await refetchDocuments();
            }}
          />
        );
      }
      if (step.id === 'points') {
        return (
          <StepPoints
            matterId={matterId}
            documents={documents}
            points={points}
            answers={answers}
            flow={flow}
            onReloadPoints={refetchPoints}
            pushAi={pushAi}
            invalidate={invalidate}
          />
        );
      }
      if (step.id === 'history') {
        return <StepHistory points={points} answers={answers} onAnswer={setAnswer} />;
      }
      if (step.id === 'law') {
        return (
          <StepLaw
            matter={matter}
            answers={answers}
            points={points}
            onAnswer={setAnswer}
            flow={flow}
            pushAi={pushAi}
            invalidate={invalidate}
            onReloadPoints={refetchPoints}
          />
        );
      }
      return (
        <StepSolution
          matter={matter}
          flow={flow}
          answers={answers}
          points={points}
          documents={documents}
          deadline={deadline}
          rating={rating}
          pushAi={pushAi}
          onRunAgain={runAgain}
          onDownload={download}
        />
      );
    }

    return <StepQuestions step={step} answers={answers} onAnswer={setAnswer} deadline={deadline} />;
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      <div className="mx-auto max-w-2xl px-4 pb-2 pt-16 lg:pt-4">
        <FlowHeader
          matterId={matterId}
          matterName={matter.matter_name}
          current={current}
          states={states}
          onJump={jump}
        />

        <UrgentBanner
          deadline={deadline}
          showAction={step.id === 'dates'}
          onUrgentAction={() => jump(10)}
        />

        {hasRestraintOrder(answers) ? (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Permission may be needed before any draft claim or application. {valueOf(answers, 'restrictions.cro')} is in
              place.
            </span>
          </div>
        ) : null}

        <div className="mb-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Step {step.number} of {STEP_COUNT}
          </p>
          <h1 className="text-xl font-bold text-slate-900">{step.title}</h1>
        </div>

        {error ? <p className="mb-3 text-sm text-red-700">{error}</p> : null}
        {note ? <p className="mb-3 rounded-xl bg-slate-900 p-3 text-sm text-white">{note}</p> : null}

        {renderStep()}

        {need.length ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3">
            <button
              type="button"
              onClick={() => setShowNeed((value) => !value)}
              className="flex w-full items-center justify-between text-sm font-semibold text-amber-900"
            >
              Need from you ({need.length})
              <ChevronDown className={`h-4 w-4 transition-transform ${showNeed ? 'rotate-180' : ''}`} />
            </button>
            {showNeed ? (
              <ul className="mt-2 space-y-1">
                {need.map((item) => (
                  <li key={item.id} className="text-xs text-amber-900">
                    Step {item.step}: {item.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[11px] text-amber-800">
                Questions you answered Not sure. They are never guessed.
              </p>
            )}
          </div>
        ) : null}
      </div>

      <FlowNav
        onBack={goBack}
        onNext={goNext}
        backDisabled={current <= 1}
        nextLabel={current === STEP_COUNT ? 'Finish' : 'Next'}
      />
    </div>
  );
}