import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { orderLabel } from '@/lib/caseOrders';

// "Here is what I understand" before any credits are spent. Yes runs it, Fix closes it so
// the user can change something first.

export default function RedoConfirm({ open, onOpenChange, targetOrder, corrections, points, authorities, onYes, busy, section }) {
  const kept = points.filter((point) => point.status === 'Kept');
  const used = authorities.filter((authority) => authority.use === 'use' || authority.check_status === 'Found on official source');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Here is what I understand</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Target order</p>
            {targetOrder ? (
              <p className="text-sm text-slate-900">
                {orderLabel(targetOrder)}
                {targetOrder.result ? <span className="block text-xs text-slate-600">{targetOrder.result}</span> : null}
              </p>
            ) : (
              <p className="text-sm text-red-700">No target order chosen. Nothing will run.</p>
            )}
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              What I wrote ({corrections.length})
            </p>
            {corrections.length ? (
              <ul className="mt-1 space-y-1">
                {corrections.map((correction) => (
                  <li key={correction.id} className="text-xs text-slate-800">
                    <Badge variant="outline" className="mr-1 text-[10px]">
                      {correction.kind}
                    </Badge>
                    {correction.target_text ? <span className="text-slate-500">“{correction.target_text}” </span> : null}
                    {correction.text || 'marked as correct'}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">Nothing written yet.</p>
            )}
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Points being answered ({kept.length})
            </p>
            {kept.length ? (
              <ul className="mt-1 space-y-1">
                {kept.map((point) => (
                  <li key={point.id} className="text-xs text-slate-800">
                    {point.title}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-red-700">No point is kept, so there is nothing to answer.</p>
            )}
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Cases used ({used.length})</p>
            {used.length ? (
              <ul className="mt-1 space-y-1">
                {used.map((authority) => (
                  <li key={`${authority.citation}-${authority.name}`} className="text-xs text-slate-800">
                    {authority.name} {authority.citation} — {authority.check_status || 'not checked'}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-red-700">No verified authority chosen yet.</p>
            )}
          </div>

          <p className="text-[11px] text-slate-500">
            {section && section !== 'all' ? `This redo only rewrites the ${section.replace('_', ' ')} section.` : 'This redo rebuilds the whole solution.'}{' '}
            It uses credits.
          </p>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" className="h-11 flex-1" onClick={() => onOpenChange(false)}>
            Fix something first
          </Button>
          <Button
            className="h-11 flex-1 bg-slate-900"
            onClick={onYes}
            disabled={busy || !targetOrder || !kept.length}
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Yes, go ahead
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}