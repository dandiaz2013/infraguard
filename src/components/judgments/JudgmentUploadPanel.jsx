import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Upload, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import fileToBase64 from '@/lib/fileToBase64';
import { detectDocumentDate, formatDate } from '@/lib/documentDate';
import { hasParagraphNumbers } from '@/lib/judgmentPoints';
import { saveJudgment } from '@/lib/judgmentText';

export default function JudgmentUploadPanel({ matterId, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState([]);
  const [failures, setFailures] = useState([]);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');

  const record = async (fileName, text, fileUri) => {
    const detected = detectDocumentDate(text, 'Judgments');
    await saveJudgment({ matterId, fileName, text, fileUri, detectedDate: detected.date });
    setNotes((current) => [
      ...current,
      {
        name: fileName,
        chars: text.length,
        date: detected.date || '',
        paragraphs: hasParagraphNumbers(text),
      },
    ]);
  };

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    if (!matterId) {
      setFailures([{ name: files[0].name, error: 'Choose a matter first.' }]);
      event.target.value = '';
      return;
    }

    setBusy(true);
    setNotes([]);
    setFailures([]);

    const failed = [];
    for (const file of files) {
      try {
        const fileBase64 = await fileToBase64(file);
        const response = await base44.functions.invoke('documentTextExtract', { fileName: file.name, fileBase64 });
        const text = response.data?.text || '';
        if (!text.trim()) throw new Error('No text could be read from this file.');
        await record(file.name, text, response.data?.file_uri);
      } catch (error) {
        failed.push({ name: file.name, error: error?.response?.data?.error || error.message });
      }
    }

    setFailures(failed);
    setBusy(false);
    event.target.value = '';
    onSaved?.();
  };

  const handlePaste = async () => {
    if (!pasteText.trim() || !matterId) return;
    setBusy(true);
    setFailures([]);
    try {
      await record(pasteTitle.trim() || 'Pasted judgment', pasteText, '');
      setPasteTitle('');
      setPasteText('');
      onSaved?.();
    } catch (error) {
      setFailures([{ name: pasteTitle || 'Pasted judgment', error: error.message }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Upload className="h-4 w-4 text-blue-600" />
          Add judgments
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="judgment-files">Upload several judgments at once (PDF or text)</Label>
          <Input
            id="judgment-files"
            type="file"
            multiple
            accept=".pdf,.txt,.doc,.docx"
            onChange={handleFiles}
            disabled={busy || !matterId}
            className="mt-1 cursor-pointer"
          />
          <p className="mt-1 text-xs text-slate-500">
            Each file is stored privately in the Case File Library. If one file fails, the others still go in.
          </p>
        </div>

        {notes.length > 0 && (
          <div className="space-y-1 rounded-lg border border-green-200 bg-green-50 p-3">
            {notes.map((note) => (
              <div key={note.name} className="text-xs text-green-900">
                <p className="flex items-center gap-1 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {note.name}
                </p>
                <p>
                  {note.chars.toLocaleString()} characters stored in full. No date is assumed: the date read from the
                  text is {note.date ? formatDate(note.date) : 'not found'}. Confirm it in the list below.
                </p>
                {!note.paragraphs && (
                  <p className="text-amber-800">
                    Warning: paragraph numbers do not appear in this text. Quotes cannot be pinned to a paragraph, so
                    check each point by hand.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {failures.length > 0 && (
          <div className="space-y-1 rounded-lg border border-red-200 bg-red-50 p-3">
            {failures.map((failure) => (
              <p key={failure.name} className="flex items-start gap-1 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                <span>
                  <span className="font-medium">{failure.name}</span> failed: {failure.error}
                </span>
              </p>
            ))}
          </div>
        )}

        <div className="space-y-2 border-t pt-3">
          <Label htmlFor="paste-title">Or paste one judgment</Label>
          <Input
            id="paste-title"
            placeholder="Judgment title, e.g. Order of HHJ Smith dated 3 March 2025"
            value={pasteTitle}
            onChange={(event) => setPasteTitle(event.target.value)}
          />
          <Textarea
            placeholder="Paste the full judgment text here..."
            rows={6}
            value={pasteText}
            onChange={(event) => setPasteText(event.target.value)}
            className="font-mono text-xs"
          />
          <Button onClick={handlePaste} disabled={busy || !pasteText.trim() || !matterId} size="sm">
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Save pasted judgment
          </Button>
        </div>

        {!matterId && <p className="text-xs text-amber-700">Choose a matter above to add judgments to it.</p>}
      </CardContent>
    </Card>
  );
}