import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, CheckCircle2, Users } from 'lucide-react';
import { PARTY_OPTIONS, partyConfirmed, partyProblem, suggestedParty } from '@/lib/caseFile';

const PARTY_LABEL = { Ours: 'Us', 'Other side': 'Other side', Court: 'Court' };

// Who wrote each document in this draft. Nothing is drafted until every document in the
// record has been confirmed, and a grounds of appeal, skeleton or application notice can
// never be a court document.
export default function PartyConfirmPanel({ documents = [], onSetParty, onConfirmAll, busy = false }) {
  if (documents.length === 0) return null;

  const unconfirmed = documents.filter((doc) => !partyConfirmed(doc));

  return (
    <Card className="shadow-md border-l-4 border-l-slate-700">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-5 w-5 text-slate-700" />
            Who wrote each document
          </CardTitle>
          {unconfirmed.length > 0 && (
            <Button size="sm" variant="outline" onClick={onConfirmAll} disabled={busy}>
              Confirm the ones already chosen
            </Button>
          )}
        </div>
        <p className="text-xs text-slate-600">
          Only a sealed order or judgment is shown as what the court says. Grounds, skeletons and application notices are
          never court documents.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        {unconfirmed.length > 0 ? (
          <p className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            {unconfirmed.length} document{unconfirmed.length === 1 ? '' : 's'} not confirmed yet. Drafting stays off until
            each one is confirmed.
          </p>
        ) : (
          <p className="flex items-center gap-2 text-xs font-medium text-green-700">
            <CheckCircle2 className="h-4 w-4" />
            Every document in this record is confirmed.
          </p>
        )}

        {documents.map((doc) => {
          const problem = partyProblem(doc);
          const done = partyConfirmed(doc);
          const shown = doc.party || suggestedParty(doc);
          return (
            <div key={doc.id} className="rounded border border-slate-200 bg-white px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-900">{doc.file_name}</p>
                  <p className="text-[11px] text-slate-500">{doc.category}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {done && (
                    <Badge variant="secondary" className="text-[10px] text-green-800">
                      Confirmed
                    </Badge>
                  )}
                  {PARTY_OPTIONS.map((option) => (
                    <Button
                      key={option}
                      size="sm"
                      variant={shown === option ? 'default' : 'outline'}
                      className="h-7 px-2 text-[11px]"
                      disabled={busy}
                      onClick={() => onSetParty(doc, option)}
                    >
                      {PARTY_LABEL[option] || option}
                    </Button>
                  ))}
                </div>
              </div>
              {problem ? <p className="mt-1 text-[11px] text-red-800">{problem}</p> : null}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}