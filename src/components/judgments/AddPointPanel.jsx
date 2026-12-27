import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, ListPlus, Loader2 } from 'lucide-react';
import { POINT_TYPES } from '@/lib/judgmentPoints';

// Adding points by hand only reads and writes the database from the browser. No AI and no
// backend function is called here.
export default function AddPointPanel({ matterId, documentId, onSaved }) {
  const [mode, setMode] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', point_type: 'Other', paragraph_ref: '', exact_quote: '', what_is_wrong: '', why_it_matters: '' });
  const [lines, setLines] = useState('');

  const save = async (records) => {
    setBusy(true);
    try {
      await base44.entities.JudgmentPoint.bulkCreate(
        records.map((record) => ({
          matter_id: matterId,
          document_id: documentId,
          source: 'Manual',
          status: 'Open',
          ...record,
        }))
      );
      setForm({ title: '', point_type: 'Other', paragraph_ref: '', exact_quote: '', what_is_wrong: '', why_it_matters: '' });
      setLines('');
      setMode('');
      onSaved?.();
    } finally {
      setBusy(false);
    }
  };

  const addOne = () => {
    if (!form.title.trim()) return;
    save([{ ...form, title: form.title.trim() }]);
  };

  const addSeveral = () => {
    const titles = lines.split('\n').map((line) => line.trim()).filter(Boolean);
    if (!titles.length) return;
    save(titles.map((title) => ({ title, point_type: 'Other' })));
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">My own points</CardTitle>
        <span className="text-xs text-slate-500">No AI credits used</span>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={mode === 'one' ? 'default' : 'outline'} onClick={() => setMode(mode === 'one' ? '' : 'one')}>
            <Plus className="mr-1 h-4 w-4" /> Add my own point
          </Button>
          <Button size="sm" variant={mode === 'several' ? 'default' : 'outline'} onClick={() => setMode(mode === 'several' ? '' : 'several')}>
            <ListPlus className="mr-1 h-4 w-4" /> Add several
          </Button>
        </div>

        {mode === 'one' && (
          <div className="space-y-2 rounded-lg border bg-slate-50 p-3">
            <div>
              <Label htmlFor="point-title">Title (required)</Label>
              <Input
                id="point-title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="e.g. The judge made no finding on the delivery date"
              />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label>Type</Label>
                <Select value={form.point_type} onValueChange={(value) => setForm({ ...form, point_type: value })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {POINT_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="point-paragraph">Paragraph (optional)</Label>
                <Input
                  id="point-paragraph"
                  value={form.paragraph_ref}
                  onChange={(event) => setForm({ ...form, paragraph_ref: event.target.value })}
                  placeholder="e.g. 12"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="point-quote">Quote from the judgment (optional)</Label>
              <Textarea
                id="point-quote"
                rows={2}
                value={form.exact_quote}
                onChange={(event) => setForm({ ...form, exact_quote: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="point-wrong">What is wrong (optional)</Label>
              <Textarea
                id="point-wrong"
                rows={2}
                value={form.what_is_wrong}
                onChange={(event) => setForm({ ...form, what_is_wrong: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="point-matters">Why it matters (optional)</Label>
              <Textarea
                id="point-matters"
                rows={2}
                value={form.why_it_matters}
                onChange={(event) => setForm({ ...form, why_it_matters: event.target.value })}
              />
            </div>
            <Button size="sm" onClick={addOne} disabled={busy || !form.title.trim()}>
              {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
              Save point
            </Button>
          </div>
        )}

        {mode === 'several' && (
          <div className="space-y-2 rounded-lg border bg-slate-50 p-3">
            <Label htmlFor="several-points">One point per line. Only the title is needed.</Label>
            <Textarea
              id="several-points"
              rows={5}
              value={lines}
              onChange={(event) => setLines(event.target.value)}
              placeholder={'The judge made no finding on the delivery date\nThe costs order was made without a hearing'}
            />
            <Button size="sm" onClick={addSeveral} disabled={busy || !lines.trim()}>
              {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
              Save points
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}