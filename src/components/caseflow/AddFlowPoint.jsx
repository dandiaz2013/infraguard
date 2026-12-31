import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Loader2 } from 'lucide-react';

// "Add my own point". The title is the only thing needed. This writes straight to the
// database from the browser: no AI and no credits.

export default function AddFlowPoint({ matterId, documents, onSaved }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [quote, setQuote] = useState('');
  const [documentId, setDocumentId] = useState(documents[0]?.id || 'no-document');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    if (!title.trim()) {
      setError('Give the point a title.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await base44.entities.JudgmentPoint.create({
        matter_id: matterId,
        document_id: documentId,
        title: title.trim(),
        exact_quote: quote.trim(),
        source: 'Manual',
        status: 'Open',
        point_type: 'Other',
      });
      setTitle('');
      setQuote('');
      setOpen(false);
      await onSaved();
    } catch (err) {
      setError(err.message || 'That point could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <Button variant="outline" className="h-12 w-full text-base" onClick={() => setOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        Add my own point
      </Button>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-300 bg-white p-3">
      <p className="text-sm font-semibold text-slate-900">Add my own point</p>
      <div className="mt-2 space-y-2">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="One line: what is wrong"
          className="h-11 text-sm"
        />
        <Textarea
          value={quote}
          onChange={(event) => setQuote(event.target.value)}
          placeholder="The passage, word for word (optional)"
          className="min-h-20 text-sm"
        />
        <Select value={documentId} onValueChange={setDocumentId}>
          <SelectTrigger className="h-11 text-sm">
            <SelectValue placeholder="Which document" />
          </SelectTrigger>
          <SelectContent>
            {documents.map((document) => (
              <SelectItem key={document.id} value={document.id}>
                {document.file_name}
              </SelectItem>
            ))}
            <SelectItem value="no-document">No document</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
      <div className="mt-3 flex gap-2">
        <Button className="h-11 flex-1 bg-slate-900" onClick={save} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Save point
        </Button>
        <Button variant="outline" className="h-11 flex-1" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">No AI credits are used by adding your own point.</p>
    </div>
  );
}