import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { ArrowLeft, ChevronRight, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { formatDate } from '@/lib/documentDate';
import { hasParagraphNumbers } from '@/lib/judgmentPoints';
import { loadJudgmentText } from '@/lib/judgmentText';
import AddPointPanel from './AddPointPanel';
import FindPointsPanel from './FindPointsPanel';
import PointCard from './PointCard';
import ApplicationsPanel from './ApplicationsPanel';
import DownloadPanel from './DownloadPanel';

const STATUS_STYLES = {
  'Not started': 'bg-slate-100 text-slate-700 border-slate-200',
  'In progress': 'bg-amber-100 text-amber-800 border-amber-200',
  Done: 'bg-green-100 text-green-800 border-green-200',
};

const ORDER = { Kept: 0, Open: 1, Dismissed: 2 };

export default function JudgmentDetail({ matter, document, review, points, applications, onReload, onBack, onNext, onMarkDone }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadJudgmentText(document)
      .then((loaded) => {
        if (active) setText(loaded);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [document?.id]);

  const documentPoints = [...points.filter((point) => point.document_id === document.id)].sort(
    (a, b) => (ORDER[a.status] ?? 3) - (ORDER[b.status] ?? 3)
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <Button size="sm" variant="ghost" onClick={onBack} className="mb-1 -ml-2">
              <ArrowLeft className="mr-1 h-4 w-4" /> All judgments
            </Button>
            <CardTitle className="text-base">{document.file_name}</CardTitle>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <Badge variant="outline" className={STATUS_STYLES[review?.status || 'Not started']}>
                {review?.status || 'Not started'}
              </Badge>
              <span>{(document.char_count || 0).toLocaleString()} characters</span>
              {document.date_confirmed ? (
                <span>Date: {formatDate(document.confirmed_date)}</span>
              ) : (
                <span className="text-amber-700">Date not confirmed</span>
              )}
              <span>{documentPoints.length} points</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={onMarkDone}>
              <CheckCircle2 className="mr-1 h-4 w-4" /> Mark done
            </Button>
            <Button size="sm" onClick={onNext}>
              Next judgment <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading && (
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Reading the judgment text...
            </p>
          )}
          {!loading && !text && <p className="text-xs text-red-700">The judgment text could not be read.</p>}
          {!loading && text && !hasParagraphNumbers(text) && (
            <p className="flex items-start gap-1 rounded-md bg-amber-50 p-2 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              Warning: paragraph numbers do not appear in this text. Quotes cannot be pinned to a paragraph, so check each
              point by hand.
            </p>
          )}
        </CardContent>
      </Card>

      <AddPointPanel matterId={matter.id} documentId={document.id} onSaved={onReload} />

      <FindPointsPanel
        matterId={matter.id}
        documentId={document.id}
        review={review}
        points={documentPoints}
        text={text}
        onReload={onReload}
      />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Points in this judgment</h2>
          <span className="text-xs text-slate-500">No AI credits used by keeping, editing or dismissing</span>
        </div>
        {!documentPoints.length && (
          <p className="rounded-lg border bg-white p-4 text-sm text-slate-500">
            No points yet. Add your own, or run the point finder above.
          </p>
        )}
        {documentPoints.map((point) => (
          <PointCard key={point.id} point={point} applications={applications} onReload={onReload} />
        ))}
      </div>

      <ApplicationsPanel
        matterId={matter.id}
        applications={applications}
        points={documentPoints}
        onReload={onReload}
      />

      <DownloadPanel
        matter={matter}
        document={document}
        points={documentPoints}
        matterPoints={points}
        applications={applications}
      />
    </div>
  );
}