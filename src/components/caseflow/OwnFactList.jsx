import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Loader2, Plus } from 'lucide-react';

// Facts typed by the user. They are "stated by me" until a document supports them, and
// saving them uses no credits.

export default function OwnFactList({ ownFacts = [], onAdd }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setError('');
    try {
      await onAdd({ id: crypto.randomUUID(), text: text.trim(), created_at: new Date().toISOString() });
      setText('');
      setOpen(false);
    } catch (err) {
      setError(err.message || 'That fact could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <p className="text-sm font-semibold text-slate-900">Facts written by me</p>
      <p className="mt-1 text-xs text-slate-500">
        These are stated by you. They stay marked that way until a document in the case file supports them.
      </p>

      {ownFacts.length ? (
        <ul className="mt-2 space-y-1">
          {ownFacts.map((fact) => (
            <li key={fact.id} className="rounded-lg bg-slate-50 p-2 text-sm text-slate-800">
              <Badge variant="outline" className="mr-1 text-[10px]">
                Written by me
              </Badge>
              {fact.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-500">Nothing added yet.</p>
      )}

      {open ? (
        <div className="mt-2">
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="The fact, in your own words"
            className="min-h-20 text-sm"
          />
          <div className="mt-2 flex gap-2">
            <Button className="h-10 flex-1 bg-slate-900 text-sm" onClick={save} disabled={busy}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save fact
            </Button>
            <Button variant="outline" className="h-10 flex-1 text-sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
          {error ? <p className="mt-1 text-[11px] text-red-700">{error}</p> : null}
        </div>
      ) : (
        <Button variant="outline" className="mt-2 h-10 w-full text-sm" onClick={() => setOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add my own fact
        </Button>
      )}
      <p className="mt-2 text-[11px] text-slate-500">No AI credits are used by saving your own fact.</p>
    </div>
  );
}