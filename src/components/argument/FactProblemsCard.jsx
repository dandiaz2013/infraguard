import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, X } from 'lucide-react';

const TYPE_STYLE = {
  'fact not supported': 'bg-amber-100 text-amber-900 border-amber-300',
  'contradicts a document': 'bg-red-100 text-red-900 border-red-300',
  'law with no checked extract': 'bg-purple-100 text-purple-900 border-purple-300',
  logic: 'bg-slate-100 text-slate-800 border-slate-300',
};

// The list of problems found. The argument itself is never changed from here.
export default function FactProblemsCard({ problems = [], ran = false, found = 0, onDismiss }) {
  if (!ran) return null;

  const copy = async (fix) => {
    try {
      await navigator.clipboard.writeText(fix);
    } catch (_error) {
      alert(`Copy this fix: ${fix}`);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Problems found (the argument is not rewritten)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {found === 0 && (
          <p className="text-sm text-slate-700">
            No problems found in the material supplied. This does not prove the argument is right.
          </p>
        )}

        {found > 0 && problems.length === 0 && (
          <p className="text-sm text-slate-600">Every problem found has been dismissed.</p>
        )}

        {problems.map((problem, index) => (
          <div key={`${index}-${problem.passage.slice(0, 24)}`} className="rounded-lg border border-slate-200 p-3 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Badge variant="outline" className={TYPE_STYLE[problem.type] || TYPE_STYLE.logic}>
                {problem.type}
              </Badge>
              <div className="flex gap-1">
                {problem.fix && (
                  <Button type="button" size="sm" variant="outline" onClick={() => copy(problem.fix)}>
                    <Copy className="h-3.5 w-3.5 mr-1" />
                    Copy fix
                  </Button>
                )}
                <Button type="button" size="sm" variant="ghost" onClick={() => onDismiss(index)}>
                  <X className="h-3.5 w-3.5 mr-1" />
                  Dismiss
                </Button>
              </div>
            </div>

            <p className="text-xs text-slate-800 italic border-l-2 border-slate-300 pl-2">“{problem.passage}”</p>
            <p className="text-sm text-slate-900">{problem.problem}</p>
            {(problem.source_document || problem.source_paragraph) && (
              <p className="text-[11px] text-slate-600">
                Against: {[problem.source_document, problem.source_paragraph].filter(Boolean).join(', ')}
              </p>
            )}
            {problem.fix && <p className="text-xs text-slate-700">Fix: {problem.fix}</p>}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}