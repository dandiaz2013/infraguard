import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExternalLink, Star, ShieldCheck } from 'lucide-react';
import { VALIDITY_NOTE, statusClass } from '@/lib/judgmentAuthority';

export default function AuthorityRow({ authority, onCheck, onLead, checking }) {
  return (
    <div className="rounded-md border bg-white p-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900">
            {authority.lead ? <Star className="mr-1 inline h-3.5 w-3.5 text-amber-500" /> : null}
            {authority.name}
          </p>
          <p className="font-mono text-xs text-slate-600">{authority.citation}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Badge variant="outline" className={statusClass(authority.check_status)}>
            {authority.check_status || 'Added by me - not checked'}
          </Badge>
          {authority.court_level && <Badge variant="outline">{authority.court_level}</Badge>}
          {authority.fit && <Badge variant="outline">Fit: {authority.fit}</Badge>}
          {authority.part_of_decision && <Badge variant="outline">{authority.part_of_decision}</Badge>}
          {authority.stance === 'neutral' && <Badge variant="outline">Neutral</Badge>}
        </div>
      </div>

      {authority.principle && <p className="mt-1 text-xs text-slate-700">{authority.principle}</p>}
      {authority.paragraph_ref && <p className="text-xs text-slate-500">Paragraph {authority.paragraph_ref}</p>}
      {authority.quote && <p className="mt-1 border-l-2 border-slate-300 pl-2 text-xs italic text-slate-700">"{authority.quote}"</p>}
      {authority.check_note && <p className="mt-1 text-xs text-slate-500">{authority.check_note}</p>}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {authority.official_url && (
          <a
            href={authority.official_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-700 underline"
          >
            Official page <ExternalLink className="h-3 w-3" />
          </a>
        )}
        <Button size="sm" variant="outline" onClick={() => onCheck(authority)} disabled={checking}>
          <ShieldCheck className="mr-1 h-3.5 w-3.5" /> Check it
        </Button>
        {onLead && (
          <Button size="sm" variant="ghost" onClick={() => onLead(authority)}>
            {authority.lead ? 'Remove as lead' : 'Make lead case'}
          </Button>
        )}
        <span className="text-xs text-slate-500">{VALIDITY_NOTE}</span>
      </div>
    </div>
  );
}