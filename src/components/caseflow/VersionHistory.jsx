import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { History, RotateCcw } from 'lucide-react';

// Every version is kept. Restore puts an older version back as the newest one, so nothing
// is ever overwritten.

function when(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function VersionHistory({ versions = [], onRestore, busy }) {
  const [open, setOpen] = useState('');

  if (!versions.length) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <History className="h-4 w-4" />
        Every version ({versions.length})
      </p>
      <div className="mt-2 space-y-1">
        {[...versions].reverse().map((version) => {
          const isLatest = version.version === versions[versions.length - 1].version;
          return (
            <div key={version.version} className="rounded-lg border border-slate-200 p-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="min-w-0 text-left"
                  onClick={() => setOpen(open === String(version.version) ? '' : String(version.version))}
                >
                  <span className="text-xs font-medium text-slate-900">Version {version.version}</span>
                  <span className="ml-2 text-[11px] text-slate-500">{when(version.at)}</span>
                  {isLatest ? <Badge className="ml-2 bg-slate-900 text-[10px] text-white">Showing</Badge> : null}
                  {version.stale ? <Badge className="ml-1 bg-amber-100 text-[10px] text-amber-800">Out of date</Badge> : null}
                  {version.restored_from ? (
                    <Badge variant="outline" className="ml-1 text-[10px]">
                      Restored from {version.restored_from}
                    </Badge>
                  ) : null}
                </button>
                {!isLatest ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0 text-[11px]"
                    onClick={() => onRestore(version)}
                    disabled={busy}
                  >
                    <RotateCcw className="mr-1 h-3 w-3" />
                    Restore
                  </Button>
                ) : null}
              </div>
              {open === String(version.version) ? (
                <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                  {version.data?.route ? <p className="text-[11px] text-slate-700">Route: {version.data.route}</p> : null}
                  <p className="text-[11px] text-slate-500">
                    {version.data?.point_answers?.length || 0} of your points answered
                  </p>
                  {(version.data?.next_actions || []).map((action, index) => (
                    <p key={index} className="text-[11px] text-slate-600">
                      {index + 1}. {action}
                    </p>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}