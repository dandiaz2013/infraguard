// Deterministic helpers for the judgment point finder. Nothing here calls the AI: it works
// out how the judgment is read in sections, and whether paragraph numbers are present.

export const SECTION_SIZE = 15000;

// Sections of about 15,000 characters, split at a paragraph boundary so a paragraph is
// never cut in half.
export function splitSections(text, size = SECTION_SIZE) {
  const whole = String(text || '');
  if (whole.length <= size) {
    return [{ index: 0, from: 0, to: whole.length, text: whole, label: 'The whole judgment' }];
  }

  const sections = [];
  let start = 0;
  while (start < whole.length) {
    let end = Math.min(start + size, whole.length);
    if (end < whole.length) {
      const nextBreak = whole.indexOf('\n\n', end);
      if (nextBreak !== -1 && nextBreak - end < 4000) end = nextBreak + 2;
    }
    sections.push({
      index: sections.length,
      from: start,
      to: end,
      text: whole.slice(start, end),
      label: `Section ${sections.length + 1}, characters ${start + 1} to ${end}`,
    });
    start = end;
  }
  return sections;
}

// A short judgment needs one call in total. Otherwise it is one call per section plus one
// call over the whole judgment.
export function callPlan(text) {
  const length = String(text || '').length;
  if (!length) return { calls: 0, sections: [], short: true };
  if (length <= SECTION_SIZE) return { calls: 1, sections: [], short: true };
  const sections = splitSections(text);
  return { calls: sections.length + 1, sections, short: false };
}

export function hasParagraphNumbers(text) {
  const matches = String(text || '').match(/(^|\n)\s*\[?\d{1,3}[.)\]]\s/g) || [];
  return matches.length >= 3;
}

export const POINT_STATUSES = ['Open', 'Kept', 'Dismissed'];

export const POINT_TYPES = [
  'Error of law',
  'Error of fact',
  'Procedural irregularity',
  'Misapplication of authority',
  'Not dealt with',
  'Contradiction',
  'Other',
];