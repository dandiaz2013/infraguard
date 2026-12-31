import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Check, Loader2, Pencil, Plus, Target } from 'lucide-react';
import QuestionCard from '@/components/caseflow/QuestionCard';
import { questionsFor, stepById } from '@/lib/caseflowSteps';
import { ORDER_STATUSES, chooseTarget, ensureOrders, orderLabel, targetOrder } from '@/lib/caseOrders';

// Step 2: every order and judgment on the matter, and the one being challenged now. The
// target is only ever chosen by the user, and choosing it costs nothing.

const EMPTY = { judge: '', order_date: '', court: '', result: '' };

export default function StepOrders({
  answers,
  onAnswer,
  matter,
  documents,
  orders,
  onReloadOrders,
  invalidate,
  onJump,
}) {
  const [busy, setBusy] = useState('');
  const [editing, setEditing] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [adding, setAdding] = useState(false);
  const [newOrder, setNewOrder] = useState({ ...EMPTY, court: matter?.court || '' });
  const [error, setError] = useState('');

  const step = stepById('events');
  const target = targetOrder(orders);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!documents.length) return;
      const next = await ensureOrders({ matter, documents, existing: orders });
      if (!cancelled && next.length !== orders.length) await onReloadOrders();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents.length, orders.length]);

  const startEdit = (order) => {
    setEditing(order.id);
    setForm({
      judge: order.judge || '',
      order_date: order.order_date || '',
      court: order.court || '',
      result: order.result || '',
    });
  };

  const saveEdit = async () => {
    setBusy(editing);
    setError('');
    try {
      await base44.entities.CaseOrder.update(editing, { ...form, order_date: form.order_date || undefined });
      setEditing('');
      await onReloadOrders();
      await invalidate('events');
    } catch (err) {
      setError(err.message || 'That order could not be saved.');
    } finally {
      setBusy('');
    }
  };

  const addOrder = async () => {
    setBusy('add');
    setError('');
    try {
      await base44.entities.CaseOrder.create({
        matter_id: matter.id,
        file_name: 'Added by me',
        judge: newOrder.judge,
        order_date: newOrder.order_date || undefined,
        court: newOrder.court,
        result: newOrder.result,
        status: 'Not set',
        source: 'Added by me',
      });
      setNewOrder({ ...EMPTY, court: matter?.court || '' });
      setAdding(false);
      await onReloadOrders();
      await invalidate('events');
    } catch (err) {
      setError(err.message || 'That order could not be added.');
    } finally {
      setBusy('');
    }
  };

  const setTarget = async (order) => {
    setBusy(order.id);
    setError('');
    try {
      await chooseTarget(orders, order.id);
      await onReloadOrders();
      await invalidate('events');
      await invalidate('dates');
    } catch (err) {
      setError(err.message || 'The target order could not be saved.');
    } finally {
      setBusy('');
    }
  };

  const setStatus = async (order, status) => {
    setBusy(order.id);
    setError('');
    try {
      await base44.entities.CaseOrder.update(order.id, { status });
      await onReloadOrders();
      await invalidate('events');
    } catch (err) {
      setError(err.message || 'That order could not be saved.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-3">
      {questionsFor(step, answers).map((question) => (
        <QuestionCard
          key={question.id}
          question={question}
          entry={answers[question.id]}
          onChange={(entry) => onAnswer(question.id, entry)}
        />
      ))}

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-900">Orders and judgments on this matter</p>
          <Badge variant="outline">{orders.length}</Badge>
        </div>

        {target ? (
          <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">Target order</p>
            <p className="mt-1 text-sm font-medium text-slate-900">{orderLabel(target)}</p>
            <p className="mt-1 text-[11px] text-amber-900">
              Deadline, route, grounds and evidence use this order only. The other orders are history.
            </p>
          </div>
        ) : (
          <div className="mt-2 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>No target order chosen yet. Pick the order you are challenging. Nothing is chosen for you.</span>
          </div>
        )}

        {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}

        <div className="mt-3 space-y-2">
          {orders.map((order) => {
            const isTarget = order.status === 'Target';
            return (
              <div
                key={order.id}
                className={`rounded-xl border p-3 ${isTarget ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-white'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {order.judge || 'Judge not recorded'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {[order.order_date || 'date not recorded', order.court].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {isTarget ? (
                      <Badge className="bg-amber-600 text-white">Target</Badge>
                    ) : order.status !== 'Not set' ? (
                      <Badge variant="outline">{order.status}</Badge>
                    ) : null}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => startEdit(order)}
                      aria-label="Edit order"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {editing === order.id ? (
                  <div className="mt-2 space-y-2">
                    <Input
                      value={form.judge}
                      onChange={(event) => setForm({ ...form, judge: event.target.value })}
                      placeholder="Judge"
                      className="h-10 text-sm"
                    />
                    <Input
                      type="date"
                      value={form.order_date}
                      onChange={(event) => setForm({ ...form, order_date: event.target.value })}
                      className="h-10 text-sm"
                    />
                    <Input
                      value={form.court}
                      onChange={(event) => setForm({ ...form, court: event.target.value })}
                      placeholder="Court"
                      className="h-10 text-sm"
                    />
                    <Input
                      value={form.result}
                      onChange={(event) => setForm({ ...form, result: event.target.value })}
                      placeholder="What the order did"
                      className="h-10 text-sm"
                    />
                    <div className="flex gap-2">
                      <Button className="h-10 flex-1 bg-slate-900" onClick={saveEdit} disabled={Boolean(busy)}>
                        {busy === editing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                        Save
                      </Button>
                      <Button variant="outline" className="h-10 flex-1" onClick={() => setEditing('')}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {order.result ? <p className="mt-2 text-xs text-slate-700">{order.result}</p> : null}
                    <p className="mt-1 text-[11px] text-slate-500">
                      {order.source === 'Added by me' ? 'Added by me' : order.file_name}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {!isTarget ? (
                        <Button
                          size="sm"
                          className="h-9 bg-slate-900 text-xs"
                          onClick={() => setTarget(order)}
                          disabled={Boolean(busy)}
                        >
                          {busy === order.id ? (
                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          ) : (
                            <Target className="mr-1 h-3 w-3" />
                          )}
                          Challenge this one
                        </Button>
                      ) : null}
                      {!isTarget
                        ? ORDER_STATUSES.map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => setStatus(order, order.status === status ? 'Not set' : status)}
                              className={`h-9 rounded-lg border px-2 text-[11px] ${
                                order.status === status
                                  ? 'border-slate-900 bg-slate-900 text-white'
                                  : 'border-slate-300 bg-white text-slate-700'
                              }`}
                            >
                              {status}
                            </button>
                          ))
                        : null}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {adding ? (
          <div className="mt-3 space-y-2 rounded-xl border border-slate-300 p-3">
            <p className="text-sm font-semibold text-slate-900">Add an order by hand</p>
            <Input
              value={newOrder.judge}
              onChange={(event) => setNewOrder({ ...newOrder, judge: event.target.value })}
              placeholder="Judge"
              className="h-10 text-sm"
            />
            <Input
              type="date"
              value={newOrder.order_date}
              onChange={(event) => setNewOrder({ ...newOrder, order_date: event.target.value })}
              className="h-10 text-sm"
            />
            <Input
              value={newOrder.court}
              onChange={(event) => setNewOrder({ ...newOrder, court: event.target.value })}
              placeholder="Court"
              className="h-10 text-sm"
            />
            <Input
              value={newOrder.result}
              onChange={(event) => setNewOrder({ ...newOrder, result: event.target.value })}
              placeholder="What the order did"
              className="h-10 text-sm"
            />
            <div className="flex gap-2">
              <Button className="h-10 flex-1 bg-slate-900" onClick={addOrder} disabled={Boolean(busy)}>
                {busy === 'add' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Add the order
              </Button>
              <Button variant="outline" className="h-10 flex-1" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" className="mt-3 h-11 w-full text-sm" onClick={() => setAdding(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add an order by hand
          </Button>
        )}

        <p className="mt-2 text-[11px] text-slate-500">No AI credits are used on this step.</p>
      </div>

      {target ? (
        <Button variant="ghost" className="h-10 w-full text-xs" onClick={() => onJump(3)}>
          Next: the dates for this order
        </Button>
      ) : null}
    </div>
  );
}