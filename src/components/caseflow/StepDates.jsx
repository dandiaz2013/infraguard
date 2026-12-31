import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, Check, Loader2 } from 'lucide-react';
import QuestionCard from '@/components/caseflow/QuestionCard';
import DeadlineCard from '@/components/caseflow/DeadlineCard';
import { questionsFor } from '@/lib/caseflowSteps';
import { PERMISSION_STATUSES, orderLabel } from '@/lib/caseOrders';

// Step 3: the dates. The deadline runs from the Target Order; the judgment date is a
// separate field. Where an appeal is pending, its details are asked for here.

export default function StepDates({ step, answers, onAnswer, deadline, targetOrder, matter, onUpdateOrder, onJump }) {
  const appealPending =
    targetOrder?.status === 'Under appeal' ||
    matter?.status === 'Appeal Pending' ||
    matter?.matter_route === 'First appeal' ||
    matter?.matter_route === 'Second appeal';

  const [appeal, setAppeal] = useState({ appeal_filed_date: '', appeal_number: '', permission_status: '' });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setAppeal({
      appeal_filed_date: targetOrder?.appeal_filed_date || '',
      appeal_number: targetOrder?.appeal_number || '',
      permission_status: targetOrder?.permission_status || '',
    });
    setSaved(false);
  }, [targetOrder?.id, targetOrder?.appeal_filed_date, targetOrder?.appeal_number, targetOrder?.permission_status]);

  const saveAppeal = async () => {
    if (!targetOrder) return;
    setSaving(true);
    try {
      await onUpdateOrder({
        appeal_filed_date: appeal.appeal_filed_date || undefined,
        appeal_number: appeal.appeal_number,
        permission_status: appeal.permission_status || undefined,
      });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {targetOrder ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">Target order</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{orderLabel(targetOrder)}</p>
              {targetOrder.result ? <p className="mt-1 text-xs text-slate-700">{targetOrder.result}</p> : null}
            </div>
            <Button variant="outline" size="sm" className="h-9 shrink-0 text-xs" onClick={() => onJump(2)}>
              Change
            </Button>
          </div>
          <p className="mt-1 text-[11px] text-amber-900">The deadline below runs from this order.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-red-900">
            <AlertTriangle className="h-4 w-4" />
            No target order chosen
          </p>
          <p className="mt-1 text-xs text-red-800">
            Choose the order you are challenging in step 2 first. Without it there is no deadline to work out.
          </p>
          <Button className="mt-2 h-10 w-full bg-red-700 text-sm hover:bg-red-800" onClick={() => onJump(2)}>
            Choose the target order
          </Button>
        </div>
      )}

      <DeadlineCard deadline={deadline} />

      {appealPending && targetOrder ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="text-sm font-semibold text-slate-900">The appeal that is pending</p>
          <p className="mt-1 text-xs text-slate-500">
            These belong to the target order and are kept with it. No AI credits are used.
          </p>
          <div className="mt-2 space-y-2">
            <div>
              <p className="text-[11px] font-medium text-slate-600">Date the appeal was filed</p>
              <Input
                type="date"
                value={appeal.appeal_filed_date}
                onChange={(event) => setAppeal({ ...appeal, appeal_filed_date: event.target.value })}
                className="mt-1 h-11 text-sm"
              />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-600">Appeal number</p>
              <Input
                value={appeal.appeal_number}
                onChange={(event) => setAppeal({ ...appeal, appeal_number: event.target.value })}
                placeholder="As shown on the appeal notice"
                className="mt-1 h-11 text-sm"
              />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-600">Permission to appeal</p>
              <Select
                value={appeal.permission_status}
                onValueChange={(value) => setAppeal({ ...appeal, permission_status: value })}
              >
                <SelectTrigger className="mt-1 h-11 text-sm">
                  <SelectValue placeholder="Where permission stands" />
                </SelectTrigger>
                <SelectContent>
                  {PERMISSION_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button className="mt-2 h-11 w-full bg-slate-900 text-sm" onClick={saveAppeal} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            Save appeal details
          </Button>
          {saved ? <p className="mt-1 text-[11px] text-green-700">Saved.</p> : null}
        </div>
      ) : null}

      {questionsFor(step, answers).map((question) => (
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