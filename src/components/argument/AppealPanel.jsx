import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Plus, Save } from 'lucide-react';
import AppealGroundCard from '@/components/argument/AppealGroundCard';
import {
  emptyAppeal,
  emptyGround,
  GROUND_TYPES,
  NEW_EVIDENCE_OPTIONS,
  PERMISSION_OPTIONS,
  TIME_TO_APPEAL_DAYS
} from '@/lib/appeal';

const COURT_CATEGORIES = ['Judgments', 'Orders', 'Transcripts'];

export default function AppealPanel({ appeal = {}, route = 'First appeal', documents = [], extracts = [], saving = false, onSave }) {
  const [form, setForm] = useState(() => ({ ...emptyAppeal(), ...(appeal || {}) }));

  useEffect(() => {
    setForm({ ...emptyAppeal(), ...(appeal || {}) });
  }, [appeal]);

  const courtDocuments = documents.filter((doc) => COURT_CATEGORIES.includes(doc.category));
  const second = form.route === 'Second appeal';

  const patch = (values) => setForm((prev) => ({ ...prev, ...values }));

  const setGround = (index, values) =>
    setForm((prev) => ({
      ...prev,
      grounds: (prev.grounds || []).map((ground, position) =>
        position === index ? { ...ground, ...values } : ground
      )
    }));

  const addGround = () =>
    setForm((prev) => ({ ...prev, grounds: [...(prev.grounds || []), emptyGround()] }));

  const removeGround = (index) =>
    setForm((prev) => ({ ...prev, grounds: (prev.grounds || []).filter((_, position) => position !== index) }));

  const save = () => onSave({ ...form, route: form.route || route });

  return (
    <Card className="shadow-md border-l-4 border-l-slate-900">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">Appeal details</CardTitle>
            <CardDescription>
              The seven appeal issues are rated in code from what you enter here and from the record. No AI.
            </CardDescription>
          </div>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Save
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <Label className="text-[11px]">Appeal route</Label>
            <Select value={form.route || route} onValueChange={(value) => patch({ route: value })}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="First appeal">First appeal (CPR 52.6)</SelectItem>
                <SelectItem value="Second appeal">Second appeal (CPR 52.7)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11px]">Permission to appeal</Label>
            <Select
              value={form.permission || ''}
              onValueChange={(value) => patch({ permission: value === '__none__' ? '' : value })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Where permission stands" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Not recorded</SelectItem>
                {PERMISSION_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <Label className="text-[11px]">Date of the decision</Label>
            <Input
              type="date"
              className="h-8 text-xs"
              value={form.decision_date || ''}
              onChange={(event) => patch({ decision_date: event.target.value })}
            />
            <p className="mt-1 text-[10px] text-slate-500">The date of the decision itself, not the seal date.</p>
          </div>
          <div>
            <Label className="text-[11px]">Lower court deadline, if one was set</Label>
            <Input
              type="date"
              className="h-8 text-xs"
              value={form.lower_court_deadline || ''}
              onChange={(event) => patch({ lower_court_deadline: event.target.value })}
            />
            <p className="mt-1 text-[10px] text-slate-500">
              Left empty, the deadline is {TIME_TO_APPEAL_DAYS} days after the decision.
            </p>
          </div>
          <div>
            <Label className="text-[11px]">Date the appeal was filed</Label>
            <Input
              type="date"
              className="h-8 text-xs"
              value={form.filed_date || ''}
              onChange={(event) => patch({ filed_date: event.target.value })}
            />
          </div>
        </div>

        <div>
          <Label className="text-[11px]">Reason for any delay</Label>
          <Textarea
            className="text-xs min-h-16"
            value={form.delay_reason || ''}
            onChange={(event) => patch({ delay_reason: event.target.value })}
            placeholder="Why the appeal is late, for an extension of time (CPR 52.15 and 3.1(2)(a))."
          />
        </div>

        {second && (
          <div>
            <Label className="text-[11px]">Important point of principle or practice (CPR 52.7)</Label>
            <Textarea
              className="text-xs min-h-16"
              value={form.important_point || ''}
              onChange={(event) => patch({ important_point: event.target.value })}
              placeholder="A second appeal also needs an important point of principle or practice, or another compelling reason."
            />
          </div>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-900">Grounds of appeal</p>
              <p className="text-[11px] text-slate-600">
                The best ground sets the grounds rating. The seven issues never use AI.
              </p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={addGround}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add ground
            </Button>
          </div>

          {(form.grounds || []).length === 0 && (
            <p className="text-[11px] text-slate-600">
              No ground has been entered. Each ground needs {GROUND_TYPES.length > 0 ? 'a type, ' : ''}the passage
              attacked, what the judge got wrong, why the result would have been different, and a checked authority
              extract.
            </p>
          )}

          {(form.grounds || []).map((ground, index) => (
            <AppealGroundCard
              key={index}
              ground={ground}
              index={index}
              documents={courtDocuments}
              extracts={extracts}
              onChange={(values) => setGround(index, values)}
              onRemove={() => removeGround(index)}
            />
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <Label className="text-[11px]">New evidence relied on (CPR 52.21(2))</Label>
            <Select
              value={form.new_evidence || ''}
              onValueChange={(value) => patch({ new_evidence: value === '__none__' ? '' : value })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="None relied on" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">None relied on</SelectItem>
                {NEW_EVIDENCE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11px]">Why it was not before the lower court</Label>
            <Textarea
              className="text-xs min-h-16"
              value={form.new_evidence_reason || ''}
              onChange={(event) => patch({ new_evidence_reason: event.target.value })}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-[11px] text-slate-800">
          <Checkbox
            checked={form.transcript_ordered === true}
            onCheckedChange={(checked) => patch({ transcript_ordered: checked === true })}
          />
          The transcript of the hearing below has been ordered
        </label>

        <div>
          <Label className="text-[11px]">The order sought</Label>
          <Textarea
            className="text-xs min-h-16"
            value={form.order_sought || ''}
            onChange={(event) => patch({ order_sought: event.target.value })}
            placeholder="Allow the appeal, set aside or vary the decision, remit, or whatever is asked."
          />
        </div>

        <div className="flex items-center justify-between border-t pt-2">
          <p className="text-[10px] text-slate-500">
            Some appeals have different time limits. Check the rule and any direction for this appeal.
          </p>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Save
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}