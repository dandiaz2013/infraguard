import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { BookOpen, ChevronDown, Loader2 } from 'lucide-react';
import fileToBase64 from '@/lib/fileToBase64';

// The original one-off overview, kept as it was and moved to the bottom, collapsed. It is a
// single look at one pasted judgment and is not part of the points workflow.
export default function OverviewPanel() {
  const [text, setText] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const fileBase64 = await fileToBase64(file);
      const response = await base44.functions.invoke('documentTextExtract', { fileName: file.name, fileBase64 });
      setText(response.data?.text || '');
    } catch (error) {
      alert(`Could not read that file: ${error.message}`);
    }
  };

  const handleAnalyze = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setAnalysis(null);
    try {
      const response = await base44.functions.invoke('judgmentAnalysis', { judgmentText: text });
      setAnalysis(response.data?.analysis || null);
    } catch (error) {
      alert(`Analysis failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Collapsible className="mt-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-slate-500" />
            One-off overview of a judgment (not saved to the points)
          </CardTitle>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" aria-label="Open the one-off overview">
              <ChevronDown className="h-4 w-4 text-slate-500" />
            </Button>
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="space-y-4">
            <p className="text-xs text-slate-500">
              A single look at one judgment, for a first read. It uses AI credits and saves nothing to this matter.
            </p>
            <div>
              <Label htmlFor="overview-file">Upload a judgment</Label>
              <Input id="overview-file" type="file" accept=".pdf,.txt" onChange={handleFile} className="mt-1 cursor-pointer" />
            </div>
            <Textarea
              placeholder="Or paste the judgment text here..."
              rows={8}
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="font-mono text-xs"
            />
            <Button onClick={handleAnalyze} disabled={busy || !text.trim()}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BookOpen className="mr-2 h-4 w-4" />}
              Analyze judgment
            </Button>

            {analysis && (
              <div className="space-y-4 border-t pt-4">
                {analysis.executive_summary && (
                  <div className="rounded border-l-4 border-red-600 bg-red-50 p-3">
                    <h3 className="mb-1 text-sm font-bold text-red-900">Critical analysis summary</h3>
                    <p className="whitespace-pre-line text-sm text-slate-800">{analysis.executive_summary}</p>
                  </div>
                )}

                {analysis.case_information && (
                  <div className="rounded bg-slate-100 p-3 text-sm">
                    <p><span className="font-medium">Case:</span> {analysis.case_information.case_name}</p>
                    <p><span className="font-medium">Citation:</span> {analysis.case_information.citation}</p>
                    <p><span className="font-medium">Court:</span> {analysis.case_information.court}</p>
                    <p><span className="font-medium">Date:</span> {analysis.case_information.date}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {analysis.issues_decided?.length > 0 && (
                    <div className="rounded border border-green-200 bg-green-50 p-3">
                      <h3 className="mb-2 text-sm font-semibold text-green-900">Issues decided</h3>
                      <ul className="space-y-1 text-xs text-green-800">
                        {analysis.issues_decided.map((issue, index) => <li key={index}>• {issue}</li>)}
                      </ul>
                    </div>
                  )}
                  {analysis.issues_not_decided?.length > 0 && (
                    <div className="rounded border border-red-200 bg-red-50 p-3">
                      <h3 className="mb-2 text-sm font-semibold text-red-900">Issues not decided</h3>
                      <ul className="space-y-1 text-xs text-red-800">
                        {analysis.issues_not_decided.map((issue, index) => <li key={index}>• {issue}</li>)}
                      </ul>
                    </div>
                  )}
                </div>

                {analysis.clear_points_to_raise?.length > 0 && (
                  <div className="rounded border-2 border-amber-500 bg-amber-50 p-3">
                    <h3 className="mb-2 text-sm font-bold text-amber-900">Clear points to raise</h3>
                    <div className="space-y-2">
                      {analysis.clear_points_to_raise.map((point, index) => (
                        <div key={index} className="rounded border-l-4 border-amber-600 bg-white p-2">
                          <p className="text-sm font-semibold text-slate-900">
                            Point {point.point_number}: {point.specific_error}
                          </p>
                          <p className="text-xs text-slate-700">Why it matters: {point.why_it_matters}</p>
                          <p className="text-xs text-blue-700">Remedy: {point.remedy_sought}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {analysis.errors_of_law?.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-red-900">Errors of law</h3>
                    {analysis.errors_of_law.map((error, index) => (
                      <div key={index} className="rounded border-l-4 border-red-600 bg-red-50 p-2">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-bold text-red-900">{error.error}</p>
                          <Badge>{error.strength}</Badge>
                        </div>
                        <p className="text-xs text-slate-700">Correct position: {error.correct_position}</p>
                        <p className="text-xs text-slate-700">Authority: {error.supporting_authority}</p>
                        <p className="text-xs text-red-800">Impact: {error.impact}</p>
                      </div>
                    ))}
                  </div>
                )}

                {analysis.errors_of_fact?.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-orange-900">Errors of fact</h3>
                    {analysis.errors_of_fact.map((error, index) => (
                      <div key={index} className="rounded border-l-4 border-orange-500 bg-orange-50 p-2">
                        <p className="text-sm font-medium text-orange-900">{error.finding}</p>
                        <p className="text-xs text-slate-700">Problem: {error.problem}</p>
                        <p className="text-xs text-slate-700">Evidence: {error.evidence_issue}</p>
                      </div>
                    ))}
                  </div>
                )}

                {analysis.procedural_irregularities?.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-purple-900">Procedural irregularities</h3>
                    {analysis.procedural_irregularities.map((item, index) => (
                      <div key={index} className="rounded border-l-4 border-purple-500 bg-purple-50 p-2">
                        <p className="text-sm font-medium text-purple-900">{item.irregularity}</p>
                        <p className="text-xs text-slate-700">Rule breached: {item.rule_breached}</p>
                        <p className="text-xs text-slate-700">Impact: {item.impact}</p>
                      </div>
                    ))}
                  </div>
                )}

                {analysis.misapplied_authorities?.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-red-900">Authorities misapplied</h3>
                    {analysis.misapplied_authorities.map((item, index) => (
                      <div key={index} className="rounded border border-red-200 bg-red-50 p-2">
                        <p className="text-sm font-medium text-red-900">{item.case_name}</p>
                        <p className="font-mono text-xs text-slate-600">{item.citation}</p>
                        <p className="text-xs text-slate-700">Misapplication: {item.how_misapplied}</p>
                        <p className="text-xs text-green-700">Correct application: {item.correct_application}</p>
                      </div>
                    ))}
                  </div>
                )}

                {analysis.counter_authorities_ignored?.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-blue-900">Authorities the court ignored</h3>
                    {analysis.counter_authorities_ignored.map((item, index) => (
                      <div key={index} className="rounded border-l-4 border-blue-500 bg-blue-50 p-2">
                        <p className="text-sm font-medium text-blue-900">{item.case_name}</p>
                        <p className="font-mono text-xs text-slate-600">{item.citation}</p>
                        <p className="text-xs text-slate-700">Why relevant: {item.why_relevant}</p>
                        <p className="text-xs text-blue-800">Impact: {item.impact_if_considered}</p>
                      </div>
                    ))}
                  </div>
                )}

                {analysis.reasoning_weaknesses?.length > 0 && (
                  <div className="rounded border border-yellow-300 bg-yellow-50 p-3">
                    <h3 className="mb-2 text-sm font-semibold text-yellow-900">Reasoning weaknesses</h3>
                    <ul className="space-y-1 text-xs text-slate-800">
                      {analysis.reasoning_weaknesses.map((weakness, index) => <li key={index}>• {weakness}</li>)}
                    </ul>
                  </div>
                )}

                {analysis.strategic_recommendations && (
                  <div className="space-y-2 rounded bg-slate-900 p-4 text-sm text-white">
                    <h3 className="font-bold text-amber-400">Strategic recommendations</h3>
                    <p>Should appeal? {analysis.strategic_recommendations.should_appeal}</p>
                    {analysis.strategic_recommendations.best_grounds?.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-400">Best grounds</p>
                        <ol className="list-inside list-decimal">
                          {analysis.strategic_recommendations.best_grounds.map((ground, index) => <li key={index}>{ground}</li>)}
                        </ol>
                      </div>
                    )}
                    {analysis.strategic_recommendations.alternative_remedies?.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-400">Alternative remedies</p>
                        <ul>
                          {analysis.strategic_recommendations.alternative_remedies.map((remedy, index) => <li key={index}>• {remedy}</li>)}
                        </ul>
                      </div>
                    )}
                    <p>Risk: {analysis.strategic_recommendations.risk_assessment}</p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}