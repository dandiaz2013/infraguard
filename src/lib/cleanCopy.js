// The clean copy: what is filed. Document references are turned into readable
// references, the internal user-statement marker is removed, and every open marker is
// collected into a Before filing list. Nothing else in the wording is changed.
import { resolveDocumentRefs } from '@/lib/docReferences';

const MARKER = /\[(?:FACT NEEDED|NO EXTRACT|DOCUMENT REFERENCE NEEDED)([^\]]*)\]/g;

const MARKER_KIND = [
  { test: /^\[FACT NEEDED/, kind: 'Fact needed' },
  { test: /^\[NO EXTRACT/, kind: 'No extract' },
  { test: /^\[DOCUMENT REFERENCE NEEDED/, kind: 'Document reference needed' },
];

export function openMarkers(text = '') {
  const found = [];
  const source = String(text || '');
  MARKER.lastIndex = 0;
  let match;

  while ((match = MARKER.exec(source)) !== null) {
    const kind = MARKER_KIND.find((entry) => entry.test.test(match[0]))?.kind || 'Open marker';
    const detail = String(match[1] || '')
      .replace(/^\s*[:\-]\s*/, '')
      .trim();
    if (found.some((row) => row.marker === match[0])) continue;
    found.push({ marker: match[0], kind, detail });
  }

  return found;
}

export function cleanCopy(text = '', documents = []) {
  let out = String(text || '');

  resolveDocumentRefs(out, documents).forEach((row) => {
    const known = row.document_name && row.document_name !== 'Unknown document';
    const readable = known ? `${row.document_name}, ${row.reference}` : 'the document referred to';
    out = out.split(row.raw).join(readable);
  });

  out = out.replace(/\[USER STATEMENT - NO DOCUMENT REFERENCE\]\s*/g, '');

  return {
    text: out.replace(/[ \t]{2,}/g, ' ').trim(),
    beforeFiling: openMarkers(out),
  };
}

export function downloadText(fileName = 'document.txt', text = '') {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}