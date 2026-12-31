// Loading and saving one matter's guided flow. Every change is written straight away, so
// closing the app never loses an answer. No AI is called from here.

import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { addVersion, markStale, mergePrefill, prefillAnswers } from '@/lib/caseflow';

export default function useCaseFlow({ matterId, matter, documents = [] }) {
  const [flow, setFlow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const flowRef = useRef(null);

  flowRef.current = flow;

  const load = useCallback(async () => {
    if (!matterId || !matter?.id) return;
    setLoading(true);
    setError('');
    try {
      const page = await base44.entities.CaseFlow.filter(
        { matter_id: matterId },
        { sort: '-created_date', limit: 1 }
      );
      const existing = (page.items || [])[0] || null;
      const prefilled = mergePrefill(existing?.answers || {}, prefillAnswers(matter, documents));

      if (!existing) {
        const created = await base44.entities.CaseFlow.create({
          matter_id: matterId,
          current_step: 1,
          answers: prefilled,
          step_status: {},
          ai_results: {},
          updated_at: new Date().toISOString(),
        });
        setFlow(created);
      } else if (Object.keys(prefilled).length !== Object.keys(existing.answers || {}).length) {
        const updated = await base44.entities.CaseFlow.update(existing.id, {
          answers: prefilled,
          updated_at: new Date().toISOString(),
        });
        setFlow(updated);
      } else {
        setFlow(existing);
      }
    } catch (err) {
      setError(err.message || 'The flow could not be loaded.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matterId, matter?.id, documents.length]);

  useEffect(() => {
    load();
  }, [load]);

  const persist = useCallback(async (patch) => {
    const current = flowRef.current;
    if (!current?.id) return;
    const payload = { ...patch, updated_at: new Date().toISOString() };
    const next = { ...current, ...payload };
    // The ref is updated before the write so a second tap or keystroke never reads a stale
    // copy and drops the change before it is saved.
    flowRef.current = next;
    setFlow(next);
    await base44.entities.CaseFlow.update(current.id, payload);
  }, []);

  const setAnswer = useCallback(
    async (qid, entry) => {
      const current = flowRef.current;
      if (!current) return;
      const stepId = String(qid).split('.')[0];
      const before = current.answers?.[qid];
      const changed =
        String(before?.value ?? '') !== String(entry?.value ?? '') ||
        Boolean(before?.unsure) !== Boolean(entry?.unsure);
      const answers = { ...(current.answers || {}), [qid]: entry };
      const aiResults = changed ? markStale(current.ai_results || {}, stepId) : current.ai_results || {};
      await persist({ answers, ai_results: aiResults });
    },
    [persist]
  );

  const setStep = useCallback(
    async (step) => {
      await persist({ current_step: step });
    },
    [persist]
  );

  const setStepStatus = useCallback(
    async (stepId, status) => {
      const current = flowRef.current;
      await persist({ step_status: { ...(current?.step_status || {}), [stepId]: status } });
    },
    [persist]
  );

  const pushAi = useCallback(
    async (key, payload) => {
      const current = flowRef.current;
      await persist({ ai_results: addVersion(current?.ai_results || {}, key, payload) });
    },
    [persist]
  );

  const invalidate = useCallback(
    async (stepId) => {
      const current = flowRef.current;
      await persist({ ai_results: markStale(current?.ai_results || {}, stepId) });
    },
    [persist]
  );

  // Anything that is not a question answer: corrections, own facts, own cases.
  const update = useCallback(
    async (patch) => {
      await persist(patch);
    },
    [persist]
  );

  return { flow, loading, error, reload: load, setAnswer, setStep, setStepStatus, pushAi, invalidate, update };
}