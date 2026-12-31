import React from 'react';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Fixed Back and Next. One question per screen means the next button is always in the same
// place, under the thumb.

export default function FlowNav({ onBack, onNext, backDisabled, nextLabel = 'Next', saving }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur lg:left-64">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
        <Button
          variant="outline"
          className="h-12 flex-1 text-base"
          onClick={onBack}
          disabled={backDisabled}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <Button className="h-12 flex-1 bg-slate-900 text-base hover:bg-slate-800" onClick={onNext}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {nextLabel}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}