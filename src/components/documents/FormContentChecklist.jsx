import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { CheckCircle2, CircleAlert, PencilLine } from 'lucide-react';

const STATE = {
  found: { Icon: CheckCircle2, className: 'text-green-700' },
  missing: { Icon: CircleAlert, className: 'text-red-700' },
  briefing: { Icon: PencilLine, className: 'text-slate-500' }
};

// What the chosen form needs, before anything is generated.
export default function FormContentChecklist({ items = [], type = '' }) {
  if (items.length === 0) return null;
  const missing = items.filter((row) => row.state === 'missing').length;

  return (
    <Card className="shadow-sm border-l-4 border-l-slate-700">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">What {type} needs</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {items.map((row) => {
          const style = STATE[row.state] || STATE.briefing;
          const Icon = style.Icon;
          return (
            <div key={row.label} className="flex items-start gap-2">
              <Icon className={`h-3.5 w-3.5 mt-0.5 flex-shrink-0 ${style.className}`} />
              <div className="min-w-0">
                <p className="text-xs text-slate-900">
                  {row.label}
                  {row.state === 'briefing' && <span className="text-slate-500"> — you supply this</span>}
                </p>
                {row.note && <p className="text-[11px] text-slate-600">{row.note}</p>}
              </div>
            </div>
          );
        })}
        <p className="pt-1 text-[11px] text-slate-700">
          {missing === 0
            ? 'Nothing is missing from the record for this form. Anything the briefing notes must supply is marked above.'
            : `${missing} item${missing === 1 ? '' : 's'} still missing. The draft will mark ${missing === 1 ? 'it' : 'them'} [FACT NEEDED: …] rather than invent anything.`}
        </p>
        {type === "Appellant's Notice Content" && (
          <p className="text-[11px] font-medium text-slate-800">
            Use N161, or N164 for a small claims appeal. Check the current form on GOV.UK.
          </p>
        )}
      </CardContent>
    </Card>
  );
}