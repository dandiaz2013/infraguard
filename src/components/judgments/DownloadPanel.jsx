import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { FileDown, Loader2 } from 'lucide-react';
import { buildReport, downloadPdf, downloadWord } from '@/lib/judgmentDownload';

export default function DownloadPanel({ matter, document, points, matterPoints, applications }) {
  const [scope, setScope] = useState('judgment');
  const [includeDismissed, setIncludeDismissed] = useState(false);
  const [busy, setBusy] = useState('');

  const exportAs = async (kind) => {
    setBusy(kind);
    try {
      const chosen = scope === 'matter' ? matterPoints || points : points;
      const report = buildReport({ matter, document, points: chosen, applications, includeDismissed, scope });
      if (kind === 'word') await downloadWord(report);
      else await downloadPdf(report);
    } catch (error) {
      alert(`The download failed: ${error.message}`);
    } finally {
      setBusy('');
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <FileDown className="h-4 w-4 text-slate-600" />
          Download
        </CardTitle>
        <span className="text-xs text-slate-500">No AI credits used · downloading locks nothing</span>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" checked={scope === 'judgment'} onChange={() => setScope('judgment')} />
            This judgment
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={scope === 'matter'} onChange={() => setScope('matter')} />
            The whole matter
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700">
          <Checkbox checked={includeDismissed} onCheckedChange={(checked) => setIncludeDismissed(Boolean(checked))} />
          Include dismissed points
        </label>

        <p className="text-xs text-slate-500">
          Kept points come first. Each point is marked "Found by AI" or "Added by me". Unchecked quotes and cases go under
          a heading "CHECK BEFORE USE". The whole matter download includes the applications and the table.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => exportAs('word')} disabled={Boolean(busy)}>
            {busy === 'word' ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileDown className="mr-1 h-4 w-4" />}
            Word (.docx)
          </Button>
          <Button size="sm" variant="outline" onClick={() => exportAs('pdf')} disabled={Boolean(busy)}>
            {busy === 'pdf' ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileDown className="mr-1 h-4 w-4" />}
            PDF
          </Button>
        </div>
        <Label className="sr-only">Download options</Label>
      </CardContent>
    </Card>
  );
}