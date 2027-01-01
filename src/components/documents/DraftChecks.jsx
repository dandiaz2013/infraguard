import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle2, Info, Loader2, RefreshCw, Wrench } from 'lucide-react';
import { MUST, SHOULD, SEVERITY_LABEL } from '@/lib/draftCheck';

const ORDER = [MUST, SHOULD, 'info'];

const STYLE = {
  [MUST]: { badge: 'bg-red-600 text-white', border: 'border-red-300 bg-red-50/40', icon: AlertTriangle, iconClass: 'text-red-700' },
  [SHOULD]: { badge: 'bg-amber-500 text-white', border: 'border-amber-300 bg-amber-50/40', icon: AlertTriangle, iconClass: 'text-amber-700' },
  info: { badge: 'bg-slate-500 text-white', border: 'border-slate-200 bg-white', icon: Info, iconClass: 'text-slate-600' },
};

// Every problem with the draft, once each, as Must fix / Should fix / Info. A Must fix
// offers the suggested wording, a box for the user's own words, and a redo of its section.
export default function DraftChecks({ items = [], onFix, onKeepOwn, onRedo, busy = false }) {
  const [openFor, setOpenFor] = useState('');
  const [ownText, setOwnText] = useState('');

  const counts = ORDER.reduce((acc, key) => {
    acc[key] = items.filter((item) => (item.severity || 'info') === key).length;
    return acc;
  }, {});

  const startOwn = (id, existing = '') => {
    setOpenFor(openFor === id ? '' : id);
    setOwnText(existing || '');
  };

  return (
    <Card className="shadow-md">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Wrench className="h-5 w-5 text-slate-700" />
            Problems in this draft
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1">
            {ORDER.map((key) => (
              <Badge key={key} className={`text-[10px] ${STYLE[key].badge}`}>
                {SEVERITY_LABEL[key]}: {counts[key]}
              </Badge>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-600">
          Checked in code against the ticked documents and the stored extracts. Nothing here was written by a model.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-green-800">
            <CheckCircle2 className="h-4 w-4" />
            No problems found in the material supplied. This does not prove the document is right.
          </p>
        ) : (
          items.map((item, index) => {
            const severity = item.severity || 'info';
            const style = STYLE[severity] || STYLE.info;
            const Icon = style.icon;
            const id = `${item.kind || 'item'}-${index}`;
            return (
              <div key={id} className={`rounded border px-3 py-2 ${style.border}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={`text-[10px] ${style.badge}`}>{SEVERITY_LABEL[severity]}</Badge>
                  <Icon className={`h-4 w-4 ${style.iconClass}`} />
                  {item.section ? <span className="text-[11px] font-medium text-slate-600">{item.section}</span> : null}
                </div>

                {item.passage ? (
                  <p className="mt-1 border-l-2 border-slate-300 pl-2 text-[11px] italic text-slate-700">
                    “{item.passage}”
                  </p>
                ) : null}

                <p className="mt-1 text-xs text-slate-800">{item.problem}</p>
                {item.fix ? <p className="mt-1 text-[11px] text-slate-600">Suggested: {item.fix}</p> : null}

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {item.fix ? (
                    <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => onFix(item)}>
                      Fix this
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => startOwn(id, item.own_words || '')}
                  >
                    {openFor === id ? 'Close' : 'Write my own words'}
                  </Button>
                  {item.section ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[11px]"
                      disabled={busy}
                      onClick={() => onRedo(item)}
                    >
                      {busy ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <RefreshCw className="mr-1 h-3 w-3" />}
                      Redo this section
                    </Button>
                  ) : null}
                </div>

                {openFor === id ? (
                  <div className="mt-2 space-y-1">
                    <Textarea
                      value={ownText}
                      onChange={(event) => setOwnText(event.target.value)}
                      rows={3}
                      placeholder="What this should say, in your words. It is kept as written by you and used in the next draft."
                      className="text-xs"
                    />
                    <Button
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => {
                        onKeepOwn(item, ownText);
                        setOpenFor('');
                      }}
                    >
                      Keep my words
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}