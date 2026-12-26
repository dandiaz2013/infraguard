import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2 } from 'lucide-react';
import { GROUND_TYPES, rateGround } from '@/lib/appeal';

const RATING_CLASS = {
  Strong: 'bg-green-50 text-green-900 border-green-300',
  Reasonable: 'bg-lime-50 text-lime-900 border-lime-300',
  Arguable: 'bg-amber-50 text-amber-900 border-amber-300',
  Weak: 'bg-red-50 text-red-900 border-red-300'
};

export default function AppealGroundCard({ ground, index, documents = [], extracts = [], onChange, onRemove }) {
  const state = rateGround(ground, extracts);
  const passageValue = ground.passage_document || '';

  return (
    <div className="rounded-lg border border-slate-200 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-900">Ground {index + 1}</p>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={RATING_CLASS[state.rating]}>
            {state.rating}
          </Badge>
          <Button type="button" size="sm" variant="ghost" onClick={onRemove}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <Label className="text-[11px]">Type of ground</Label>
          <Select value={ground.type || GROUND_TYPES[0]} onValueChange={(value) => onChange({ type: value })}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GROUND_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-[11px]">The passage attacked, from a court document in the record</Label>
          <Select
            value={passageValue}
            onValueChange={(value) => onChange({ passage_document: value === '__none__' ? '' : value })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Pick a document" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Not picked</SelectItem>
              {documents.map((doc) => (
                <SelectItem key={doc.id || doc.file_name} value={doc.file_name}>
                  {doc.file_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <Label className="text-[11px]">Paragraph, page or line</Label>
          <Input
            className="h-8 text-xs"
            value={ground.passage_ref || ''}
            onChange={(event) => onChange({ passage_ref: event.target.value })}
            placeholder="para 46, or page 16 lines 9-12"
          />
        </div>
        <div>
          <Label className="text-[11px]">Checked authority extract</Label>
          <Select
            value={ground.extract_id || ''}
            onValueChange={(value) => onChange({ extract_id: value === '__none__' ? '' : value })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Pick a checked extract" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">None</SelectItem>
              {extracts.map((extract) => (
                <SelectItem key={extract.id} value={extract.id}>
                  {extract.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label className="text-[11px]">The passage, word for word</Label>
        <Textarea
          className="text-xs min-h-16"
          value={ground.passage_quote || ''}
          onChange={(event) => onChange({ passage_quote: event.target.value })}
          placeholder="Quote the words of the judgment that are attacked."
        />
      </div>

      <div>
        <Label className="text-[11px]">What the judge got wrong</Label>
        <Textarea
          className="text-xs min-h-16"
          value={ground.error || ''}
          onChange={(event) => onChange({ error: event.target.value })}
        />
      </div>

      <div>
        <Label className="text-[11px]">Why the result would have been different</Label>
        <Textarea
          className="text-xs min-h-16"
          value={ground.outcome || ''}
          onChange={(event) => onChange({ outcome: event.target.value })}
        />
      </div>

      <label className="flex items-start gap-2 text-[11px] text-slate-800">
        <Checkbox
          checked={ground.lawyer_reviewed === true}
          onCheckedChange={(checked) => onChange({ lawyer_reviewed: checked === true })}
        />
        A lawyer has reviewed this ground and thinks it has a real prospect of success
      </label>

      {state.missing.length > 0 && (
        <p className="text-[11px] text-slate-600">Missing: {state.missing.join('; ')}.</p>
      )}
    </div>
  );
}