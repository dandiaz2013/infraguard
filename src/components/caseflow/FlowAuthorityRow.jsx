import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExternalLink, Check, X } from 'lucide-react';
import { VALIDITY_NOTE } from '@/lib/judgmentAuthority';

// One authority on a point, with Use and Reject. Nothing is called good law: the user is
// always told to check whether it has been overruled or appealed.

export default function FlowAuthorityRow({ authority, decision, onDecide }) {
  const verified = authority.check_status === 'Found on official source';

  return (
    <div className={`rounded-xl border p-3 ${verified ? 'border-slate-200 bg-white' : 'border-amber-200 bg-amber-50'}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-snug text-slate-900">
          {authority.name} <span className="font-normal text-slate-600">{authority.citation}</span>
        </p>
        <Badge
          className={`shrink-0 text-[10px] ${
            verified ? 'bg-green-100 text-green-800' : 'bg-amber-200 text-amber-900'
          }`}
        >
          {authority.check_status || 'Added by me - not checked'}
        </Badge>
      </div>

      <p className="mt-1 text-[11px] text-slate-500">
        {authority.court_level || 'Court level not confirmed'}
        {authority.paragraph_ref ? ` · paragraph ${authority.paragraph_ref}` : ''}
        {authority.stance ? ` · ${authority.stance === 'against' ? 'against us' : authority.stance === 'supports' ? 'for us' : 'neutral'}` : ''}
      </p>

      {authority.principle ? <p className="mt-2 text-xs text-slate-700">{authority.principle}</p> : null}
      {authority.quote ? (
        <p className="mt-2 border-l-2 border-slate-200 pl-2 text-xs italic text-slate-700">“{authority.quote}”</p>
      ) : null}

      <p className="mt-2 text-[11px] text-amber-800">{VALIDITY_NOTE}</p>

      <div className="mt-2 flex items-center gap-2">
        {authority.official_url ? (
          <a
            href={authority.official_url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[11px] text-blue-700 underline"
          >
            <ExternalLink className="h-3 w-3" />
            Official page
          </a>
        ) : null}
        <div className="ml-auto flex gap-1">
          <Button
            size="sm"
            className={`h-9 text-xs ${decision === 'use' ? 'bg-green-700 hover:bg-green-800' : 'bg-slate-900'}`}
            onClick={() => onDecide(decision === 'use' ? '' : 'use')}
            disabled={!verified}
          >
            <Check className="mr-1 h-3 w-3" />
            Use
          </Button>
          <Button
            size="sm"
            variant="outline"
            className={`h-9 text-xs ${decision === 'reject' ? 'border-slate-900' : ''}`}
            onClick={() => onDecide(decision === 'reject' ? '' : 'reject')}
          >
            <X className="mr-1 h-3 w-3" />
            Reject
          </Button>
        </div>
      </div>
    </div>
  );
}