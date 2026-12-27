import { base44 } from '@/api/base44Client';

// A judgment is never cut off. Text up to 90,000 characters goes in one part; a longer
// judgment is stored in parts, split at a paragraph boundary, and read back in order.

const PART_SIZE = 90000;

export function splitParts(text, size = PART_SIZE) {
  const whole = String(text || '');
  if (whole.length <= size) return [whole];

  const parts = [];
  let start = 0;
  while (start < whole.length) {
    let end = Math.min(start + size, whole.length);
    if (end < whole.length) {
      const nextBreak = whole.indexOf('\n\n', end);
      if (nextBreak !== -1 && nextBreak - end < 5000) end = nextBreak + 2;
    }
    parts.push(whole.slice(start, end));
    start = end;
  }
  return parts;
}

export async function saveJudgment({ matterId, fileName, text, fileUri, detectedDate, source }) {
  const parts = splitParts(text);
  const document = await base44.entities.CaseFileDocument.create({
    matter_id: matterId,
    file_name: fileName,
    category: 'Judgments',
    party: 'Court',
    detected_date: detectedDate || undefined,
    date_confirmed: false,
    record_status: 'Filed or served',
    file_uri: fileUri || '',
    // The case file record keeps what it kept before; the parts above hold the whole text.
    text: text.slice(0, 120000),
    char_count: text.length,
    truncated: text.length > 120000,
    source: source || 'Judgment Analyzer',
  });

  await base44.entities.JudgmentTextPart.bulkCreate(
    parts.map((part, index) => ({
      matter_id: matterId,
      document_id: document.id,
      part_index: index,
      text: part,
      char_count: part.length,
    }))
  );

  return document;
}

export async function loadJudgmentText(document) {
  if (!document?.id) return '';
  const page = await base44.entities.JudgmentTextPart.filter(
    { document_id: document.id },
    { sort: 'part_index', limit: 50 }
  );
  const parts = page.items || [];
  if (parts.length) {
    return [...parts].sort((a, b) => a.part_index - b.part_index).map((part) => part.text).join('');
  }
  return document.text || '';
}