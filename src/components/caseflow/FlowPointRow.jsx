import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, RotateCcw, X } from 'lucide-react';

// One point, with Keep, Dismiss and Restore. Points are never deleted.

export default function FlowPointRow({ point, onStatus }) {
  const dismissed = point.status === 'Dismissed';

  return (
    <div className={`rounded-2xl border bg-white p-3 ${dismissed ? 'border-slate-200 opacity-70' : 'border-slate-200'}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-snug text-slate-900">{point.title}</p>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge variant="outline" className="text-[10px]">
            {point.source === 'Manual' ? 'Added by me' : 'Found by AI'}
          </Badge>
          {point.status === 'Kept' ? (
            <Badge className="bg-green-100 text-[10px] text-green-800">Kept</Badge>
          ) : dismissed ? (
            <Badge className="bg-slate-200 text-[10px] text-slate-700">Dismissed</Badge>
          ) : null}
        </div>
      </div>

      {point.exact_quote ? (
        <p className="mt-2 border-l-2 border-slate-200 pl-2 text-xs italic text-slate-700">“{point.exact_quote}”</p>
      ) : (
        <p className="mt-2 text-xs text-amber-800">No passage quoted. Read the document to make sure.</p>
      )}

      <p className="mt-2 text-[11px] text-slate-500">
        {point.document_name || 'Document'}
        {point.paragraph_ref ? ` · paragraph ${point.paragraph_ref}` : ''}
      </p>
      {point.possible_duplicate ? (
        <p className="mt-1 text-[11px] text-amber-700">Possible duplicate: this paragraph already has a point.</p>
      ) : null}

      <div className="mt-3 flex gap-2">
        {dismissed ? (
          <Button variant="outline" className="h-10 flex-1 text-xs" onClick={() => onStatus(point, 'Open')}>
            <RotateCcw className="mr-1 h-3 w-3" />
            Restore
          </Button>
        ) : (
          <>
            <Button
              className="h-10 flex-1 bg-green-700 text-xs hover:bg-green-800"
              onClick={() => onStatus(point, 'Kept')}
            >
              <Check className="mr-1 h-3 w-3" />
              Keep
            </Button>
            <Button variant="outline" className="h-10 flex-1 text-xs" onClick={() => onStatus(point, 'Dismissed')}>
              <X className="mr-1 h-3 w-3" />
              Dismiss
            </Button>
          </>
        )}
      </div>
    </div>
  );
}