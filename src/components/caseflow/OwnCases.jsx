import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, ExternalLink, Loader2, Search } from 'lucide-react';
import { buildCaseLink } from '@/lib/citationUrl';
import { VALIDITY_NOTE } from '@/lib/judgmentAuthority';
import { valueOf } from '@/lib/caseflowSteps';

// Cases the user names. The Precedents library is searched first, then the official sites.
// Nothing is accepted on the AI's word: every case is checked in code, and a later appeal
// is shown with a red warning.

export default function OwnCases({ ownCases = [], answers, onAnswer, onAdd, ourSide }) {
  const [term, setTerm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const addFromLibrary = async (searchTerm) => {
    const page = await base44.entities.CaseLaw.filter(
      { name: { $regex: searchTerm, $options: 'i' } },
      { sort: '-created_date', limit: 5 }
    );
    let found = (page.items || [])[0];
    if (!found) {
      const byCitation = await base44.entities.CaseLaw.filter(
        { neutral_citation: { $regex: searchTerm, $options: 'i' } },
        { sort: '-created_date', limit: 5 }
      );
      found = (byCitation.items || [])[0];
    }
    return found || null;
  };

  const add = async () => {
    const searchTerm = term.trim();
    if (!searchTerm) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const saved = await addFromLibrary(searchTerm);
      if (saved) {
        await onAdd({
          id: crypto.randomUUID(),
          name: saved.name,
          citation: saved.neutral_citation || '',
          check_status: saved.check_status || 'Added by me - not checked',
          official_url: saved.official_url || buildCaseLink(saved.neutral_citation || ''),
          court_level: saved.court || '',
          source: 'Precedents',
          note: 'Found in Precedents.',
          created_at: new Date().toISOString(),
        });
        setMessage('Found in Precedents and added.');
        setTerm('');
        return;
      }

      const response = await base44.functions.invoke('caseFlowLaw', {
        our_side: ourSide || valueOf(answers, 'matter.side'),
        named_cases: [{ name: searchTerm }],
      });
      if (response.data?.error) throw new Error(response.data.error);
      const found = (response.data?.named || [])[0];
      if (!found) {
        setMessage('No case with that name was found. Check the spelling, or add the citation.');
        return;
      }
      await onAdd({
        id: crypto.randomUUID(),
        name: found.name,
        citation: found.citation,
        check_status: found.check_status,
        official_url: found.official_url,
        court_level: found.court_level,
        source: 'Official search',
        overturned: Boolean(found.overturned),
        later_case: found.later_case || '',
        later_citation: found.later_citation || '',
        note: found.note || '',
        created_at: new Date().toISOString(),
      });
      if (found.later_citation) {
        await onAdd({
          id: crypto.randomUUID(),
          name: found.later_case || 'Later decision',
          citation: found.later_citation,
          check_status: found.later_check_status || 'Could not check',
          official_url: found.later_official_url || '',
          source: 'Official search',
          note: `Later decision on ${found.citation}`,
          created_at: new Date().toISOString(),
        });
      }
      setMessage('Added and checked against the official page.');
      setTerm('');
    } catch (err) {
      setError(err.message || 'That case could not be looked up.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <p className="text-sm font-semibold text-slate-900">Add a case by name</p>
      <p className="mt-1 text-xs text-slate-500">
        Precedents is searched first. If it is not saved there, the official sites are searched. Uses credits only when
        the official sites are searched.
      </p>
      <div className="mt-2 flex gap-2">
        <Input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Case name or citation"
          className="h-11 text-sm"
        />
        <Button className="h-11 shrink-0 bg-slate-900 text-sm" onClick={add} disabled={busy || !term.trim()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        </Button>
      </div>
      {message ? <p className="mt-2 text-[11px] text-slate-600">{message}</p> : null}
      {error ? <p className="mt-2 text-[11px] text-red-700">{error}</p> : null}

      {ownCases.length ? (
        <div className="mt-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Cases I named</p>
          {ownCases.map((record) => {
            const decision = valueOf(answers, `law.own.${record.citation || record.id}`);
            return (
              <div
                key={record.id}
                className={`rounded-xl border p-2 ${record.overturned ? 'border-red-300 bg-red-50' : 'border-slate-200'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">
                    {record.name} <span className="font-normal text-slate-600">{record.citation}</span>
                  </p>
                  <Badge
                    className={`shrink-0 text-[10px] ${
                      record.check_status === 'Found on official source'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-amber-200 text-amber-900'
                    }`}
                  >
                    {record.check_status || 'Added by me - not checked'}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {record.source}
                  {record.court_level ? ` · ${record.court_level}` : ''}
                </p>

                {record.overturned ? (
                  <div className="mt-2 flex items-start gap-1 rounded-lg bg-red-100 p-2 text-[11px] text-red-900">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>
                      Overturned{record.later_case ? ` by ${record.later_case}` : ''}. Use the later decision, not this
                      one.
                    </span>
                  </div>
                ) : null}

                {record.note ? <p className="mt-1 text-[11px] text-slate-600">{record.note}</p> : null}
                <p className="mt-1 text-[10px] text-amber-800">{VALIDITY_NOTE}</p>

                <div className="mt-2 flex items-center gap-2">
                  {record.official_url ? (
                    <a
                      href={record.official_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-[10px] text-blue-700 underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Official page
                    </a>
                  ) : null}
                  <div className="ml-auto flex gap-1">
                    <button
                      type="button"
                      disabled={record.overturned || record.check_status !== 'Found on official source'}
                      onClick={() =>
                        onAnswer(`law.own.${record.citation || record.id}`, {
                          value: decision === 'use' ? '' : 'use',
                          source: 'You',
                          confirmed: true,
                          unsure: false,
                          notes: '',
                        })
                      }
                      className={`h-8 rounded-lg px-2 text-[11px] font-medium ${
                        decision === 'use' ? 'bg-green-700 text-white' : 'bg-slate-900 text-white'
                      } disabled:opacity-40`}
                    >
                      Use
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onAnswer(`law.own.${record.citation || record.id}`, {
                          value: decision === 'reject' ? '' : 'reject',
                          source: 'You',
                          confirmed: true,
                          unsure: false,
                          notes: '',
                        })
                      }
                      className={`h-8 rounded-lg border px-2 text-[11px] font-medium ${
                        decision === 'reject' ? 'border-slate-900 bg-slate-100' : 'border-slate-300 bg-white'
                      }`}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}