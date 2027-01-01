import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Gavel, Link2 } from 'lucide-react';

// One main order is tapped by the user, plus any order linked to it. Every other order
// and judgment is background. Where the same order exists twice, the latest sealed or
// corrected version is the one to use.
export default function OrderPicker({
  choices = [],
  orderId = '',
  onOrderChange,
  linkedIds = [],
  onLinkedChange,
}) {
  if (choices.length === 0) return null;

  const chosen = choices.find((choice) => choice.id === orderId) || null;
  const linked = linkedIds.filter((id) => id !== orderId);

  const toggleLinked = (id) => {
    if (linked.includes(id)) onLinkedChange(linked.filter((entry) => entry !== id));
    else onLinkedChange([...linked, id]);
  };

  return (
    <Card className="shadow-md border-l-4 border-l-blue-700">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Gavel className="h-5 w-5 text-blue-700" />
          The order you are challenging
        </CardTitle>
        <p className="text-xs text-slate-600">
          Tap one main order. Any order linked to it, such as a restraint order form, can be added. Everything else is
          background.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {chosen?.superseded_by && (
          <p className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            This is an earlier version of the order. The version to use is {chosen.superseded_by}.
          </p>
        )}

        <div className="space-y-1">
          {choices.map((choice) => {
            const isMain = choice.id === orderId;
            const isLinked = linked.includes(choice.id);
            return (
              <div
                key={choice.id}
                className={`rounded border px-3 py-2 ${
                  isMain ? 'border-blue-400 bg-blue-50/50' : isLinked ? 'border-slate-400 bg-slate-50' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-900">
                      {choice.judge ? `${choice.judge} — ` : ''}
                      {choice.name}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {choice.category}
                      {choice.date_text ? `, ${choice.date_text}` : ' (date not entered)'}
                      {choice.sealed ? ' · sealed' : ''}
                    </p>
                    {choice.version_note ? (
                      <p className="text-[11px] text-slate-500">{choice.version_note}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {isMain && (
                      <Badge variant="secondary" className="text-[10px] text-blue-800">
                        Target order
                      </Badge>
                    )}
                    <button
                      type="button"
                      onClick={() => onOrderChange(choice.id)}
                      className={`rounded border px-2 py-1 text-[11px] font-medium ${
                        isMain
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isMain ? 'Challenging this' : 'Challenge this'}
                    </button>
                    {!isMain && (
                      <button
                        type="button"
                        onClick={() => toggleLinked(choice.id)}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                          isLinked
                            ? 'border-slate-600 bg-slate-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Link2 className="h-3 w-3" />
                        {isLinked ? 'Linked' : 'Link'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {choices.some((choice) => choice.id !== orderId && !linked.includes(choice.id)) && (
          <p className="text-[11px] text-slate-500">
            The other {choices.filter((choice) => choice.id !== orderId && !linked.includes(choice.id)).length} order or
            judgment{choices.length === 2 ? '' : 's'} stay in the record as background.
          </p>
        )}
      </CardContent>
    </Card>
  );
}