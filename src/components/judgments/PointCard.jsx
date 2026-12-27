import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Check, Pencil, X, RotateCcw, ChevronDown, AlertTriangle, Loader2 } from 'lucide-react';
import PointEditor from './PointEditor';
import PointApplications from './PointApplications';
import AuthoritiesPanel from './AuthoritiesPanel';

const STATUS_STYLES = {
  Open: 'bg-slate-100 text-slate-700 border-slate-200',
  Kept: 'bg-green-100 text-green-800 border-green-200',
  Dismissed: 'bg-red-100 text-red-800 border-red-200',
};

export default function PointCard({ point, applications, onReload }) {
  const [editing, setEditing] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [reason, setReason] = useState(point.dismiss_reason || '');
  const [busy, setBusy] = useState(false);

  const setStatus = async (status, extra = {}) => {
    setBusy(true);
    await base44.entities.JudgmentPoint.update(point.id, { status, ...extra });
    setBusy(false);
    setDismissing(false);
    onReload?.();
  };

  return (
    <div className={`rounded-lg border p-3 ${point.status === 'Dismissed' ? 'bg-slate-50 opacity-80' : 'bg-white'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{point.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <Badge variant="outline" className={STATUS_STYLES[point.status] || STATUS_STYLES.Open}>{point.status}</Badge>
            <Badge variant="outline">{point.source === 'Manual' ? 'Added by me' : 'Found by AI'}</Badge>
            {point.point_type && <Badge variant="outline">{point.point_type}</Badge>}
            {point.paragraph_ref && <Badge variant="outline">Paragraph {point.paragraph_ref}</Badge>}
            {point.possible_duplicate && (
              <Badge variant="outline" className="border-amber-200 bg-amber-100 text-amber-800">
                <AlertTriangle className="mr-1 h-3 w-3" /> Possible duplicate
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {point.status !== 'Kept' && (
            <Button size="sm" variant="outline" onClick={() => setStatus('Kept')} disabled={busy}>
              <Check className="mr-1 h-3.5 w-3.5" /> Keep
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setEditing(!editing)} disabled={busy}>
            <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
          </Button>
          {point.status === 'Dismissed' ? (
            <Button size="sm" variant="outline" onClick={() => setStatus('Open', { dismiss_reason: '' })} disabled={busy}>
              <RotateCcw className="mr-1 h-3.5 w-3.5" /> Restore
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setDismissing(!dismissing)} disabled={busy}>
              <X className="mr-1 h-3.5 w-3.5" /> Dismiss
            </Button>
          )}
          {busy && <Loader2 className="mt-1 h-4 w-4 animate-spin text-slate-400" />}
        </div>
      </div>

      {point.point_type === 'Not dealt with' && (
        <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Read the judgment to make sure.</p>
      )}
      {point.exact_quote && (
        <p className="mt-2 border-l-2 border-slate-300 pl-2 text-xs italic text-slate-700">"{point.exact_quote}"</p>
      )}
      {point.what_is_wrong && <p className="mt-1 text-xs text-slate-700"><span className="font-medium">What is wrong:</span> {point.what_is_wrong}</p>}
      {point.why_it_matters && <p className="mt-1 text-xs text-slate-700"><span className="font-medium">Why it matters:</span> {point.why_it_matters}</p>}
      {point.status === 'Dismissed' && point.dismiss_reason && (
        <p className="mt-1 text-xs text-red-800">Dismissed because: {point.dismiss_reason}</p>
      )}

      {dismissing && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-red-50 p-2">
          <Input
            className="h-8 max-w-sm"
            placeholder="Why are you dismissing this point?"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <Button size="sm" variant="destructive" onClick={() => setStatus('Dismissed', { dismiss_reason: reason })}>
            Dismiss point
          </Button>
        </div>
      )}

      {editing && <div className="mt-2"><PointEditor point={point} onSaved={() => { setEditing(false); onReload?.(); }} onCancel={() => setEditing(false)} /></div>}

      <div className="mt-3">
        <PointApplications point={point} applications={applications} onReload={onReload} />
      </div>

      <Collapsible className="mt-3">
        <CollapsibleTrigger className="flex w-full items-center justify-between border-t pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <span>Cases on this point ({(point.authorities || []).length})</span>
          <ChevronDown className="h-3.5 w-3.5" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <AuthoritiesPanel point={point} onReload={onReload} />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}