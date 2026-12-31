import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Check, Pencil, Plus, X } from 'lucide-react';

// Beside every section and every bullet: Correct, Wrong, Edit, Add my point. Nothing here
// calls the AI. What is written is kept as the user's own words.

const PROMPTS = {
  Wrong: 'Why is this wrong?',
  Edit: 'How should it read?',
  'Add my point': 'What is your point?',
};

export default function SectionActions({ section, targetText = '', onAdd, compact = false }) {
  const [kind, setKind] = useState('');
  const [text, setText] = useState('');

  const start = (next) => {
    if (next === 'Correct') {
      onAdd({ section, kind: 'Correct', target_text: targetText, text: '' });
      return;
    }
    setKind(next);
    setText(next === 'Edit' ? targetText : '');
  };

  const submit = () => {
    if (!text.trim() && kind !== 'Correct') return;
    onAdd({ section, kind, target_text: targetText, text: text.trim() });
    setKind('');
    setText('');
  };

  return (
    <div className={compact ? 'mt-1' : 'mt-2'}>
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => start('Correct')}
          className="flex h-8 items-center gap-1 rounded-lg border border-green-300 bg-green-50 px-2 text-[11px] font-medium text-green-800"
        >
          <Check className="h-3 w-3" />
          Correct
        </button>
        <button
          type="button"
          onClick={() => start('Wrong')}
          className="flex h-8 items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2 text-[11px] font-medium text-red-800"
        >
          <X className="h-3 w-3" />
          Wrong
        </button>
        <button
          type="button"
          onClick={() => start('Edit')}
          className="flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-700"
        >
          <Pencil className="h-3 w-3" />
          Edit
        </button>
        <button
          type="button"
          onClick={() => start('Add my point')}
          className="flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-700"
        >
          <Plus className="h-3 w-3" />
          Add my point
        </button>
      </div>

      {kind ? (
        <div className="mt-2 rounded-xl border border-slate-300 bg-white p-2">
          <p className="text-[11px] font-medium text-slate-700">{PROMPTS[kind]}</p>
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="In your own words"
            className="mt-1 min-h-20 text-sm"
          />
          <div className="mt-2 flex gap-2">
            <Button size="sm" className="h-9 flex-1 bg-slate-900 text-xs" onClick={submit}>
              Save
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-9 flex-1 text-xs"
              onClick={() => {
                setKind('');
                setText('');
              }}
            >
              Cancel
            </Button>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">No AI credits are used by saving this.</p>
        </div>
      ) : null}
    </div>
  );
}