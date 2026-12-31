import React, { useState } from 'react';
import { Upload, FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import CaseFileUploadDialog from '@/components/casefile/CaseFileUploadDialog';
import { DOC_CHECKLIST, DOC_STATES } from '@/lib/caseflowSteps';

// Step 6: what is in the case file and what is still missing. Uploading reuses the Case File
// Library uploader, so the document is read and saved exactly as it is elsewhere.

export default function StepDocuments({ answers, onAnswer, matterId, ourSide, documents, onReloadDocuments }) {
  const [uploading, setUploading] = useState(false);

  const setState = (id, state) =>
    onAnswer(`docs.${id}`, { value: state, source: 'You', confirmed: true, unsure: false, notes: '' });

  const notSure = (id) =>
    onAnswer(`docs.${id}`, { value: '', source: 'You', confirmed: true, unsure: true, notes: '' });

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        Tap what you have. Anything missing goes into the evidence gaps in the solution.
      </p>

      <div className="space-y-2">
        {DOC_CHECKLIST.map((item) => {
          const entry = answers[`docs.${item.id}`] || {};
          const value = entry.unsure ? '' : String(entry.value || '');
          return (
            <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">{item.label}</p>
                {entry.unsure ? (
                  <span className="text-[11px] font-medium text-amber-700">Need from you</span>
                ) : null}
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1">
                {DOC_STATES.map((state) => (
                  <button
                    key={state}
                    type="button"
                    onClick={() => setState(item.id, state)}
                    className={`h-10 rounded-lg border text-xs font-medium ${
                      value === state
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {state}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => notSure(item.id)}
                  className={`h-10 rounded-lg border text-xs font-medium ${
                    entry.unsure
                      ? 'border-amber-400 bg-amber-100 text-amber-900'
                      : 'border-amber-300 bg-amber-50 text-amber-800'
                  }`}
                >
                  Not sure
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Button
        variant="outline"
        className="h-12 w-full text-base"
        onClick={() => setUploading(true)}
        disabled={!matterId}
      >
        {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
        Upload a document or take a photo
      </Button>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          In the case file ({documents.length})
        </p>
        {documents.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No documents yet.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {documents.map((document) => (
              <li key={document.id} className="flex items-start gap-2 text-sm text-slate-700">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span className="min-w-0">
                  <span className="block truncate">{document.file_name}</span>
                  <span className="block text-[11px] text-slate-500">
                    {document.category}
                    {document.confirmed_date ? ` · ${document.confirmed_date}` : ' · date not confirmed'}
                    {document.truncated ? ' · long document, stored in parts' : ''}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CaseFileUploadDialog
        open={uploading}
        onOpenChange={setUploading}
        matterId={matterId}
        ourSide={ourSide}
        onSaved={async () => {
          await onReloadDocuments();
        }}
      />
    </div>
  );
}