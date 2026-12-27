import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Scale, ListChecks } from 'lucide-react';
import useJudgmentData from '@/hooks/useJudgmentData';
import JudgmentUploadPanel from '@/components/judgments/JudgmentUploadPanel';
import JudgmentList from '@/components/judgments/JudgmentList';
import JudgmentDetail from '@/components/judgments/JudgmentDetail';
import OverviewPanel from '@/components/judgments/OverviewPanel';

export default function JudgmentAnalyzer() {
  const [matterId, setMatterId] = useState('');
  const [openId, setOpenId] = useState('');
  const [queue, setQueue] = useState([]);

  const { data: matters = [] } = useQuery({
    queryKey: ['matters', 'open'],
    queryFn: async () => {
      const page = await base44.entities.Matter.filter(
        { status: { $ne: 'Closed' } },
        { sort: 'matter_name', limit: 200 }
      );
      return page.items || [];
    },
  });

  const data = useJudgmentData(matterId);
  const matter = matters.find((item) => item.id === matterId);
  const openDocument = data.judgments.find((item) => item.id === openId);

  const openReview = openDocument
    ? data.reviews.find((review) => review.document_id === openDocument.id)
    : null;

  const toggleSelected = (id) => {
    setQueue((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const analyseSelected = () => {
    if (queue.length) setOpenId(queue[0]);
  };

  const markDone = async () => {
    if (!openDocument) return;
    if (openReview) {
      await base44.entities.JudgmentReview.update(openReview.id, { status: 'Done' });
    } else {
      await base44.entities.JudgmentReview.create({
        matter_id: matterId,
        document_id: openDocument.id,
        status: 'Done',
      });
    }
    data.reload();
  };

  const nextJudgment = () => {
    const position = queue.indexOf(openId);
    if (position !== -1 && queue[position + 1]) {
      setOpenId(queue[position + 1]);
      return;
    }
    const listPosition = data.judgments.findIndex((item) => item.id === openId);
    const next = data.judgments[listPosition + 1];
    if (next) setOpenId(next.id);
    else setOpenId('');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Scale className="h-6 w-6 text-amber-500" />
            Judgment Analyzer
          </h1>
          <p className="text-sm text-slate-600">
            Read a judgment, keep the points you can stand behind, and see what is still unchecked.
          </p>
        </div>

        <Card className="mb-4">
          <CardContent className="flex flex-wrap items-end gap-3 py-4">
            <div className="min-w-[260px] flex-1">
              <Label>Matter</Label>
              <Select
                value={matterId}
                onValueChange={(value) => {
                  setMatterId(value);
                  setOpenId('');
                  setQueue([]);
                }}
              >
                <SelectTrigger><SelectValue placeholder="Choose a matter..." /></SelectTrigger>
                <SelectContent>
                  {matters.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.matter_name}
                      {item.status === 'Appeal Pending' ? ' (appeal pending)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {queue.length > 0 && !openId && (
              <Button onClick={analyseSelected}>
                <ListChecks className="mr-1 h-4 w-4" />
                Analyse {queue.length} selected, one by one
              </Button>
            )}
          </CardContent>
        </Card>

        {!matterId && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-500">
              Choose a matter to see its judgments. Every matter except Closed is listed.
            </CardContent>
          </Card>
        )}

        {matterId && matter && openDocument && (
          <JudgmentDetail
            matter={matter}
            document={openDocument}
            review={openReview}
            points={data.points}
            applications={data.applications}
            onReload={data.reload}
            onBack={() => setOpenId('')}
            onNext={nextJudgment}
            onMarkDone={markDone}
          />
        )}

        {matterId && !openDocument && (
          <div className="space-y-4">
            <JudgmentUploadPanel matterId={matterId} onSaved={data.reload} />
            <JudgmentList
              judgments={data.judgments}
              reviews={data.reviews}
              points={data.points}
              selected={queue}
              onSelect={toggleSelected}
              onOpen={setOpenId}
              onChanged={data.reload}
            />
            {queue.length > 0 && (
              <Button onClick={analyseSelected}>
                <ListChecks className="mr-1 h-4 w-4" />
                Analyse {queue.length} selected, one by one
              </Button>
            )}
          </div>
        )}

        <OverviewPanel />
      </div>
    </div>
  );
}