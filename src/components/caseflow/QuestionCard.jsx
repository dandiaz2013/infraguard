import React, { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, CircleHelp } from 'lucide-react';
import { formatDate } from '@/lib/caseflow';

// One question on its own screen. Large tap targets, "Not sure" on every question, and a
// box to type more. A pre-filled answer shows where it came from and asks for Correct or
// Change before it is treated as the user's own.

export default function QuestionCard({ question, entry, onChange }) {
  const base = entry || { value: '', source: '', confirmed: false, unsure: false, notes: '' };
  const [editing, setEditing] = useState(!entry?.confirmed);
  const value = base.unsure ? '' : String(base.value || '');

  const set = (changes) => onChange({ ...base, source: 'You', ...changes });

  // Typing is saved a moment after the last keystroke, so a long note is one save and not
  // one save per letter. Choices and dates save at once.
  const [typed, setTyped] = useState(value);
  const [notes, setNotes] = useState(base.notes || '');

  useEffect(() => {
    setTyped(value);
  }, [value]);

  useEffect(() => {
    if (typed === value) return undefined;
    const timer = setTimeout(() => set({ value: typed, confirmed: true, unsure: false }), 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  useEffect(() => {
    if (notes === (base.notes || '')) return undefined;
    const timer = setTimeout(() => set({ notes }), 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes]);

  const choose = (option) => {
    set({ value: option, confirmed: true, unsure: false });
    setEditing(false);
  };

  const notSure = () => {
    set({ value: '', unsure: true, confirmed: true });
    setEditing(false);
  };

  const editor = () => {
    if (question.type === 'choice') {
      return (
        <div className="mt-3 space-y-2">
          {(question.options || []).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => choose(option)}
              className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-base ${
                value === option
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-900'
              }`}
            >
              <span>{option}</span>
              {value === option ? <Check className="h-5 w-5" /> : null}
            </button>
          ))}
        </div>
      );
    }

    if (question.type === 'yesno') {
      return (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {['Yes', 'No'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => choose(option)}
              className={`rounded-xl border px-4 py-4 text-base font-medium ${
                value === option
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-900'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      );
    }

    if (question.type === 'date') {
      return (
        <div className="mt-3">
          <Input
            type="date"
            value={value}
            onChange={(event) => set({ value: event.target.value, confirmed: true, unsure: false })}
            className="h-12 text-base"
          />
        </div>
      );
    }

    if (question.multiline) {
      return (
        <div className="mt-3">
          <Textarea
            value={typed}
            placeholder={question.placeholder || ''}
            onChange={(event) => setTyped(event.target.value)}
            className="min-h-24 text-base"
          />
        </div>
      );
    }

    return (
      <div className="mt-3">
        <Input
          value={typed}
          placeholder={question.placeholder || ''}
          onChange={(event) => setTyped(event.target.value)}
          className="h-12 text-base"
        />
      </div>
    );
  };

  const readOnly = () => (
    <div className="mt-3 rounded-xl bg-slate-50 p-3">
      {base.unsure ? (
        <>
          <p className="text-base font-medium text-amber-800">Not sure yet</p>
          <p className="mt-1 text-xs text-slate-600">This goes on the Need from you list. Nothing is guessed.</p>
        </>
      ) : (
        <>
          <p className="text-lg font-medium text-slate-900">
            {question.type === 'date' ? formatDate(value) : value}
          </p>
          {base.source ? <p className="mt-1 text-xs text-slate-500">From {base.source}</p> : null}
        </>
      )}
      <div className="mt-3 flex gap-2">
        {!base.confirmed && !base.unsure && value ? (
          <Button
            className="h-11 flex-1 bg-slate-900 hover:bg-slate-800"
            onClick={() => {
              set({ confirmed: true });
              setEditing(false);
            }}
          >
            Correct
          </Button>
        ) : null}
        <Button variant="outline" className="h-11 flex-1" onClick={() => setEditing(true)}>
          {base.unsure ? 'Answer' : 'Change'}
        </Button>
      </div>
    </div>
  );

  return (
    <div className={`rounded-2xl border bg-white p-4 ${base.unsure ? 'border-amber-300' : 'border-slate-200'}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-semibold leading-snug text-slate-900">{question.label}</p>
        {base.unsure ? (
          <Badge className="shrink-0 bg-amber-100 text-amber-800">Need from you</Badge>
        ) : null}
      </div>
      {question.hint ? <p className="mt-1 text-xs text-slate-500">{question.hint}</p> : null}

      {editing ? editor() : readOnly()}

      {editing ? (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={notSure}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
          >
            <CircleHelp className="h-4 w-4" />
            Not sure
          </button>
          <Textarea
            value={notes}
            placeholder="Type more (optional)"
            onChange={(event) => setNotes(event.target.value)}
            className="min-h-16 text-sm"
          />
        </div>
      ) : base.notes ? (
        <p className="mt-2 text-xs text-slate-500">{base.notes}</p>
      ) : null}
    </div>
  );
}