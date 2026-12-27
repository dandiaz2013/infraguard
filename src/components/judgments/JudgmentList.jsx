import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { FileText, ChevronRight, Loader2 } from 'lucide-react';
import { formatDate } from '@/lib/documentDate';

const STATUS_STYLES = {
  'Not started': 'bg-slate-100 text-slate-700 border-slate-200',
  'In progress': 'bg-amber-100 text-amber-800 border-amber-200',
  Done: 'bg-green-100 text-green-800 border-green-200',
};

export default function JudgmentList({ judgments, reviews, points, selected, onSelect, onOpen, onChanged }) {
  const [dates, setDates] = useState({});
  const [savingId, setSavingId] = useState('');

  const confirmDate = async (document) => {
    const date = dates[document.id] ?? document.detected_date ?? '';
    if (!date) return;
    setSavingId(document.id);
    await base44.entities.CaseFileDocument.update(document.id, { confirmed_date: date, date_confirmed: true });
    setSavingId('');
    onChanged?.();
  };

  if (!judgments.length) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-slate-500">
          <FileText className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          No judgments are in this matter's case file yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Judgments in this matter</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {judgments.map((document) => {
          const review = reviews.find((item) => item.document_id === document.id);
          const count = points.filter((point) => point.document_id === document.id).length;
          return (
            <div key={document.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-start gap-3">
                <Checkbox
                  checked={selected.includes(document.id)}
                  onCheckedChange={() => onSelect(document.id)}
                  className="mt-1"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{document.file_name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Badge variant="outline" className={STATUS_STYLES[review?.status || 'Not started']}>
                      {review?.status || 'Not started'}
                    </Badge>
                    <span>{count} point{count === 1 ? '' : 's'}</span>
                    <span>{(document.char_count || 0).toLocaleString()} characters</span>
                    {document.date_confirmed ? (
                      <span>Date: {formatDate(document.confirmed_date)}</span>
                    ) : (
                      <span className="text-amber-700">Date not confirmed</span>
                    )}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => onOpen(document.id)}>
                  Open <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>

              {!document.date_confirmed && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 p-2">
                  <span className="text-xs text-amber-900">Confirm the judgment date. Nothing uses it until you do.</span>
                  <Input
                    type="date"
                    className="h-8 w-40"
                    value={dates[document.id] ?? document.detected_date ?? ''}
                    onChange={(event) => setDates({ ...dates, [document.id]: event.target.value })}
                  />
                  <Button
                    size="sm"
                    onClick={() => confirmDate(document)}
                    disabled={savingId === document.id || !(dates[document.id] ?? document.detected_date)}
                  >
                    {savingId === document.id ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm date'}
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}