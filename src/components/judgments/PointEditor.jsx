import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { POINT_TYPES } from '@/lib/judgmentPoints';

export default function PointEditor({ point, onSaved, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: point.title || '',
    point_type: point.point_type || 'Other',
    paragraph_ref: point.paragraph_ref || '',
    exact_quote: point.exact_quote || '',
    what_is_wrong: point.what_is_wrong || '',
    why_it_matters: point.why_it_matters || '',
  });

  const save = async () => {
    if (!form.title.trim()) return;
    setBusy(true);
    try {
      await base44.entities.JudgmentPoint.update(point.id, { ...form, title: form.title.trim() });
      onSaved?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-3">
      <div>
        <Label>Title</Label>
        <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <Label>Type</Label>
          <Select value={form.point_type} onValueChange={(value) => setForm({ ...form, point_type: value })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {[...new Set([...POINT_TYPES, form.point_type])].filter(Boolean).map((type) => (
                <SelectItem key={type} value={type}>{type}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Paragraph</Label>
          <Input value={form.paragraph_ref} onChange={(event) => setForm({ ...form, paragraph_ref: event.target.value })} />
        </div>
      </div>
      <div>
        <Label>Quote</Label>
        <Textarea rows={2} value={form.exact_quote} onChange={(event) => setForm({ ...form, exact_quote: event.target.value })} />
      </div>
      <div>
        <Label>What is wrong</Label>
        <Textarea rows={2} value={form.what_is_wrong} onChange={(event) => setForm({ ...form, what_is_wrong: event.target.value })} />
      </div>
      <div>
        <Label>Why it matters</Label>
        <Textarea rows={2} value={form.why_it_matters} onChange={(event) => setForm({ ...form, why_it_matters: event.target.value })} />
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={busy || !form.title.trim()}>
          {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
          Save changes
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}