import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Loader2 } from 'lucide-react';
import ApplicationMatrix from './ApplicationMatrix';

const OUTCOMES = ['Current', 'Granted', 'Refused', 'Struck out', 'Withdrawn'];

const EMPTY = {
  title: '',
  date_made: '',
  decision_date: '',
  court: '',
  judge: '',
  order_sought: '',
  outcome: 'Current',
  totally_without_merit: false,
  reasons_given: '',
};

export default function ApplicationsPanel({ matterId, applications, points, onReload }) {
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const startNew = () => {
    setEditingId('new');
    setForm(EMPTY);
  };

  const startEdit = (application) => {
    setEditingId(application.id);
    setForm({ ...EMPTY, ...application });
  };

  const save = async () => {
    if (!form.title.trim()) return;
    setBusy(true);
    const payload = {
      ...form,
      matter_id: matterId,
      title: form.title.trim(),
      date_made: form.date_made || undefined,
      decision_date: form.decision_date || undefined,
    };
    try {
      if (editingId === 'new') await base44.entities.ApplicationRecord.create(payload);
      else await base44.entities.ApplicationRecord.update(editingId, payload);
      setEditingId('');
      setForm(EMPTY);
      onReload?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Applications</CardTitle>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">No AI credits used</span>
          <Button size="sm" variant="outline" onClick={startNew}>
            <Plus className="mr-1 h-4 w-4" /> Add application
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {editingId && (
          <div className="grid grid-cols-1 gap-2 rounded-lg border bg-slate-50 p-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Title (required)</Label>
              <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Application to set aside, 3 March 2025" />
            </div>
            <div>
              <Label>Date made</Label>
              <Input type="date" value={form.date_made || ''} onChange={(event) => setForm({ ...form, date_made: event.target.value })} />
            </div>
            <div>
              <Label>Decision date</Label>
              <Input type="date" value={form.decision_date || ''} onChange={(event) => setForm({ ...form, decision_date: event.target.value })} />
            </div>
            <div>
              <Label>Court</Label>
              <Input value={form.court} onChange={(event) => setForm({ ...form, court: event.target.value })} />
            </div>
            <div>
              <Label>Judge</Label>
              <Input value={form.judge} onChange={(event) => setForm({ ...form, judge: event.target.value })} />
            </div>
            <div>
              <Label>Outcome</Label>
              <Select value={form.outcome} onValueChange={(value) => setForm({ ...form, outcome: value })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {OUTCOMES.map((outcome) => <SelectItem key={outcome} value={outcome}>{outcome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2 pb-1">
              <Checkbox
                checked={Boolean(form.totally_without_merit)}
                onCheckedChange={(checked) => setForm({ ...form, totally_without_merit: Boolean(checked) })}
              />
              <span className="text-xs text-slate-700">Found totally without merit</span>
            </div>
            <div className="sm:col-span-2">
              <Label>Order sought</Label>
              <Textarea rows={2} value={form.order_sought} onChange={(event) => setForm({ ...form, order_sought: event.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <Label>Reasons given</Label>
              <Textarea rows={2} value={form.reasons_given} onChange={(event) => setForm({ ...form, reasons_given: event.target.value })} />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button size="sm" onClick={save} disabled={busy || !form.title.trim()}>
                {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
                Save application
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditingId('')}>Cancel</Button>
            </div>
          </div>
        )}

        {applications.length > 0 && (
          <div className="space-y-2">
            {applications.map((application) => (
              <div key={application.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">{application.title}</p>
                  <div className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                    <Badge variant="outline">{application.outcome}</Badge>
                    {application.date_made && <span>Made {application.date_made}</span>}
                    {application.decision_date && <span>Decided {application.decision_date}</span>}
                    {application.court && <span>{application.court}</span>}
                    {application.judge && <span>{application.judge}</span>}
                    {application.totally_without_merit && (
                      <Badge variant="outline" className="border-red-200 bg-red-100 text-red-800">Totally without merit</Badge>
                    )}
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => startEdit(application)}>
                  <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="border-t pt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Points and applications</p>
          <ApplicationMatrix points={points} applications={applications} />
        </div>
      </CardContent>
    </Card>
  );
}