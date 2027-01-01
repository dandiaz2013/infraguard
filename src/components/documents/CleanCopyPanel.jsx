import React, { useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, Download, FileCheck2 } from 'lucide-react';
import { cleanCopy, downloadText } from '@/lib/cleanCopy';

// The clean copy is what gets filed: references read as references, and every gap is
// listed before filing. Download stays off while any Must fix is outstanding.
export default function CleanCopyPanel({ text = '', documents = [], mustCount = 0, onCopy, fileName = 'document.txt' }) {
  const { text: clean, beforeFiling } = useMemo(() => cleanCopy(text, documents), [text, documents]);

  return (
    <Card className="shadow-md border-l-4 border-l-green-700">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileCheck2 className="h-5 w-5 text-green-700" />
            Clean copy and before filing
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => onCopy(clean)}>
              <Copy className="mr-2 h-4 w-4" />
              Copy text
            </Button>
            <Button
              size="sm"
              disabled={mustCount > 0}
              onClick={() => downloadText(fileName, clean)}
              title={mustCount > 0 ? 'Fix every Must fix first' : 'Download the clean copy'}
            >
              <Download className="mr-2 h-4 w-4" />
              Download final
            </Button>
          </div>
        </div>
        {mustCount > 0 ? (
          <p className="text-xs text-red-800">
            Download final stays off while {mustCount} Must fix {mustCount === 1 ? 'remains' : 'remain'}.
          </p>
        ) : (
          <p className="text-xs text-slate-600">
            No Must fix remains. Read the Before filing list before this goes out.
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Before filing</p>
          {beforeFiling.length === 0 ? (
            <p className="text-xs text-slate-700">No open markers: every fact, extract and reference was supplied.</p>
          ) : (
            <ul className="space-y-1">
              {beforeFiling.map((row, index) => (
                <li key={index} className="flex flex-wrap items-baseline gap-2 text-xs text-slate-800">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    {row.kind}
                  </span>
                  <span>{row.detail || row.marker}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Clean copy</p>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded border border-slate-200 bg-white p-3 text-[11px] leading-relaxed text-slate-800">
            {clean}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}