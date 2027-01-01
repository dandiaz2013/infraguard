import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, CheckCircle2, Gavel } from 'lucide-react';

// Every ground of appeal in the user's own order, all included by default. The first
// ground is the main one; leaving it out is warned about, never done silently.
export default function GroundsPanel({ grounds = [], selected = [], onToggle, onSelectAll }) {
  if (grounds.length === 0) return null;

  const mainIndex = 0;
  const mainLeftOut = grounds.length > 0 && !selected.includes(mainIndex);
  const allOn = selected.length === grounds.length;

  return (
    <Card className="shadow-md border-l-4 border-l-purple-600">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Gavel className="h-5 w-5 text-purple-600" />
            Grounds of appeal to include
          </CardTitle>
          <Button size="sm" variant="outline" onClick={() => onSelectAll(!allOn)}>
            {allOn ? 'Include none' : 'Include all'}
          </Button>
        </div>
        <p className="text-xs text-slate-600">
          All {grounds.length} ground{grounds.length === 1 ? '' : 's'} are included by default, in the order you entered
          them. Untick any you do not want in this document.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        {mainLeftOut && (
          <p className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            The main ground (ground 1) is left out of this document.
          </p>
        )}

        {grounds.map((ground, index) => {
          const on = selected.includes(index);
          return (
            <label
              key={index}
              className={`flex cursor-pointer items-start gap-3 rounded border px-3 py-2 ${
                on ? 'border-purple-300 bg-purple-50/40' : 'border-slate-200 bg-white'
              }`}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => onToggle(index)}
                className="mt-1 h-4 w-4"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">Ground {index + 1}</span>
                  {index === mainIndex && (
                    <Badge variant="secondary" className="text-[10px]">
                      Main ground
                    </Badge>
                  )}
                  {ground.type && (
                    <Badge variant="outline" className="text-[10px]">
                      {ground.type}
                    </Badge>
                  )}
                  {ground.lawyer_reviewed && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-green-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Reviewed by a lawyer
                    </span>
                  )}
                </span>
                {ground.passage_quote ? (
                  <span className="mt-1 block text-[11px] italic text-slate-700">“{ground.passage_quote}”</span>
                ) : null}
                {ground.error ? <span className="mt-1 block text-xs text-slate-700">{ground.error}</span> : null}
              </span>
            </label>
          );
        })}
      </CardContent>
    </Card>
  );
}