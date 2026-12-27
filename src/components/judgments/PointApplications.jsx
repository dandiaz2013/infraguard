import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, Loader2 } from 'lucide-react';

export const APPLICATION_STATES = [
  'Not raised',
  'Raised and decided',
  'Raised but not dealt with',
  'Raised - waiting for a decision',
];

export default function PointApplications({ point, applications, onReload }) {
  const [busy, setBusy] = useState('');
  const [difference, setDifference] = useState(point.what_is_different || '');

  const linkFor = (applicationId) =>
    (point.application_links || []).find((link) => link.application_id === applicationId) || {
      application_id: applicationId,
      state: 'Not raised',
      paragraph: '',
    };

  const setLink = async (applicationId, changes) => {
    setBusy(applicationId);
    const links = applications.map((application) => {
      const current = linkFor(application.id);
      return application.id === applicationId ? { ...current, ...changes } : current;
    });
    await base44.entities.JudgmentPoint.update(point.id, { application_links: links });
    setBusy('');
    onReload?.();
  };

  const saveDifference = async () => {
    setBusy('difference');
    await base44.entities.JudgmentPoint.update(point.id, { what_is_different: difference });
    setBusy('');
    onReload?.();
  };

  const decidedElsewhere = applications.filter((application) => {
    const link = linkFor(application.id);
    return link.state === 'Raised and decided' && application.outcome !== 'Current';
  });

  if (!applications.length) {
    return <p className="text-xs text-slate-500">No applications are recorded for this matter yet.</p>;
  }

  return (
    <div className="space-y-2 border-t pt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Applications</p>
      {applications.map((application) => {
        const link = linkFor(application.id);
        return (
          <div key={application.id} className="flex flex-wrap items-center gap-2">
            <span className="min-w-[180px] flex-1 text-xs text-slate-700">
              {application.title}
              <span className="ml-1 text-slate-400">({application.outcome})</span>
            </span>
            <Select value={link.state} onValueChange={(value) => setLink(application.id, { state: value })}>
              <SelectTrigger className="h-8 w-[220px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {APPLICATION_STATES.map((state) => <SelectItem key={state} value={state}>{state}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              className="h-8 w-28"
              placeholder="Paragraph"
              defaultValue={link.paragraph || ''}
              onBlur={(event) => {
                if (event.target.value !== (link.paragraph || '')) setLink(application.id, { paragraph: event.target.value });
              }}
            />
            {busy === application.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
          </div>
        );
      })}

      {decidedElsewhere.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="flex items-start gap-1 text-xs font-medium text-amber-900">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
            Already decided in {decidedElsewhere.map((application) => application.title).join(', ')}. Repeating it may be
            refused or treated as an abuse. Say what is different now, or whether this should be an appeal.
          </p>
          <Label className="mt-2 block text-xs text-amber-900">What is different now</Label>
          <Textarea rows={2} value={difference} onChange={(event) => setDifference(event.target.value)} />
          <Button size="sm" className="mt-1" onClick={saveDifference} disabled={busy === 'difference'}>
            Save
          </Button>
        </div>
      )}
    </div>
  );
}