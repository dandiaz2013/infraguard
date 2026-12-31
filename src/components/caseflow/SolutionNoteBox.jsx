import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Mic, Square, Loader2 } from 'lucide-react';

// The big box on the Solution page. Voice is offered only where the device supports it, it
// starts from a tap, and typing always stays available. Saving uses no credits.

export default function SolutionNoteBox({ onAdd }) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const recognitionRef = useRef(null);

  const startVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessage('This device does not offer voice input. Type instead.');
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-GB';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const said = Array.from(event.results)
          .map((result) => result[0]?.transcript || '')
          .join(' ')
          .trim();
        if (said) setText((current) => (current ? `${current} ${said}` : said));
      };
      recognition.onerror = (event) => {
        setListening(false);
        setMessage(
          event?.error === 'not-allowed'
            ? 'The microphone was not allowed. You can type instead.'
            : 'The voice input stopped. You can type instead.'
        );
      };
      recognition.onend = () => setListening(false);
      recognition.start();
      recognitionRef.current = recognition;
      setListening(true);
      setMessage('');
    } catch (error) {
      setListening(false);
      setMessage('The voice input could not start. Type instead.');
    }
  };

  const stopVoice = () => {
    recognitionRef.current?.stop?.();
    setListening(false);
  };

  const save = async () => {
    if (!text.trim()) return;
    setSaving(true);
    try {
      await onAdd({ section: 'general', kind: 'Note', target_text: '', text: text.trim() });
      setText('');
      setMessage('Saved. It will be read the next time the solution is built.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-300 bg-white p-3">
      <p className="text-sm font-semibold text-slate-900">Tell Juris what is wrong or missing</p>
      <p className="mt-1 text-xs text-slate-500">
        Anything you write here is kept as your own words and read before the next redo. No credits are used.
      </p>
      <Textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="For example: the order I am challenging is the one dated 4 March, not the earlier one."
        className="mt-2 min-h-32 text-base"
      />
      <div className="mt-2 flex gap-2">
        {listening ? (
          <Button variant="outline" className="h-11 flex-1 text-sm" onClick={stopVoice}>
            <Square className="mr-2 h-4 w-4" />
            Stop listening
          </Button>
        ) : (
          <Button variant="outline" className="h-11 flex-1 text-sm" onClick={startVoice}>
            <Mic className="mr-2 h-4 w-4" />
            Speak it
          </Button>
        )}
        <Button className="h-11 flex-1 bg-slate-900 text-sm" onClick={save} disabled={saving || !text.trim()}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Save what I wrote
        </Button>
      </div>
      {message ? <p className="mt-1 text-[11px] text-slate-600">{message}</p> : null}
    </div>
  );
}