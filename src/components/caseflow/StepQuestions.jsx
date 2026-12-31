import React from 'react';
import QuestionCard from '@/components/caseflow/QuestionCard';
import DeadlineCard from '@/components/caseflow/DeadlineCard';
import { questionsFor } from '@/lib/caseflowSteps';

// Steps 1 to 5 are plain questions. A question that does not apply to the answers so far is
// not shown at all.

export default function StepQuestions({ step, answers, onAnswer, deadline }) {
  const questions = questionsFor(step, answers);

  return (
    <div className="space-y-3">
      {step.intro ? <p className="text-sm text-slate-600">{step.intro}</p> : null}
      {step.id === 'dates' ? <DeadlineCard deadline={deadline} /> : null}

      {questions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Nothing to ask here for this case. Tap Next.
        </div>
      ) : null}

      {questions.map((question) => (
        <QuestionCard
          key={question.id}
          question={question}
          entry={answers[question.id]}
          onChange={(entry) => onAnswer(question.id, entry)}
        />
      ))}
    </div>
  );
}