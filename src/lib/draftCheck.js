// Checks run in code on a finished draft: references, quotations, and whether the relief
// asked for is consistent with the order challenged. Nothing here calls a model.
//
// Two pools are never mixed: a reference to a document is checked against the documents,
// and a reference to a case is checked against the stored case extracts.
import { clip } from '@/lib/recordIndex';
import { findQuotations, normalise } from '@/lib/authorityCheck';
import { buildRecordBlocks, matchRecordBlocks, resolveDocumentRefs } from '@/lib/docReferences';

export const MUST = 'must';
export const SHOULD = 'should';
export const INFO = 'info';

export const SEVERITY_LABEL = {
  [MUST]: 'Must fix',
  [SHOULD]: 'Should fix',
  [INFO]: 'Info',
};

const MAINTAIN =
  /\b(?:maintain|maintains|maintaining|maintained|uphold|upholds|upholding|upheld|affirm|affirms|affirming|restore|restores|restoring|reinstate|reinstates|reinstating|confirm|confirms|confirming)\b\s+(?:the|this|said|original|earlier|its)\s+(?:\w+\s+){0,3}(?:order|decision|judgment|judgement|ruling)\b/i;
const MAINTAIN_THING =
  /\b(?:maintain|maintains|maintaining|uphold|upholds|upholding|restore|restores|restoring|reinstate|reinstates|reinstating)\b\s+(?:the|this|said)\s+(?:\w+\s+){0,4}(?:scheme|arrangement|award|finding|stay|injunction|indemnity|provision)\b/i;
const STAND = /\b(?:order|decision|judgment|judgement|ruling)\b\s+(?:should|must|is to)\s+stand\b/i;
const SET_ASIDE = /\b(?:set aside|setaside|varied?|vary|variation|revoke[ds]?|revocation|reopened?|reopening)\b/i;
const MARKER = /\[(?:FACT NEEDED|NO EXTRACT|DOCUMENT REFERENCE NEEDED)[^\]]*\]/g;
const USER_STATEMENT = /\[USER STATEMENT - NO DOCUMENT REFERENCE\]/;

const NEUTRAL_CITE =
  /\[\d{4}\]\s*(?:UKSC|UKHL|UKPC|EWCA|EWHC|EWCOP|EWFC|UKUT|UKFTT|Ch|AC|All\s?ER|WLR|QB|KB|Fam|FLR|ICLR)\b/i;
const CASE_NAME = /\b[A-Z][A-Za-z’'&.\-]+\s+v\.?\s+[A-Z][A-Za-z’'&.\-]+/;
const CLAIM_NUMBER = /^(?:claim|case|neutral citation|court|in the)\b[^\n]{0,120}$/i;

// Sections whose wording is not a statement of fact: nothing in them is flagged as
// unreferenced, and their headings are never treated as prose.
const QUIET_SECTION =
  /\b(?:order sought|relief|orders? asked|statement of truth|heading|title|parties|claim (?:no|number)|introduction|contents)\b/i;

// ---------------------------------------------------------------------------
// References to documents
// ---------------------------------------------------------------------------

export function referenceRows(text, documents = []) {
  return resolveDocumentRefs(text, documents).map((row) => ({
    kind: 'paragraph',
    pool: 'document',
    cited: row.label,
    document_name: row.document_name,
    ref: row.reference,
    verified: row.status === 'found',
    severity: row.status === 'found' ? INFO : MUST,
    status: `${row.statusLabel}${row.detail ? ` - ${row.detail}` : ''}`,
  }));
}

// ---------------------------------------------------------------------------
// Quotations: a case quotation against the extracts, a document quotation against
// the documents. A quotation is never accepted from the other pool.
// ---------------------------------------------------------------------------

function contextBefore(text, quote) {
  const index = String(text || '').indexOf(quote);
  if (index < 0) return '';
  return String(text).slice(Math.max(0, index - 220), index);
}

function attributedToCase(text, quote, extracts = []) {
  const before = contextBefore(text, quote);
  if (NEUTRAL_CITE.test(before) || CASE_NAME.test(before)) return true;
  return (extracts || []).some((extract) => {
    const name = String(extract.case_name || '').trim();
    return name.length > 4 && before.toLowerCase().includes(name.toLowerCase());
  });
}

export function quoteRows(text, documents = [], extracts = []) {
  const docBlocks = buildRecordBlocks(documents);
  const pool = extracts || [];

  return findQuotations(text).map((quote) => {
    const norm = normalise(quote);
    const inExtracts = pool.find((extract) => normalise(extract.extract_text).includes(norm));
    const inDocuments = matchRecordBlocks(quote, docBlocks);
    const asCase = attributedToCase(text, quote, pool);

    if (asCase) {
      return {
        kind: 'quote',
        pool: 'case',
        cited: quote,
        document_name: inExtracts?.case_name || '',
        ref: inExtracts?.paragraph_ref ? `para ${inExtracts.paragraph_ref}` : '',
        verified: Boolean(inExtracts),
        severity: inExtracts ? INFO : MUST,
        status: inExtracts
          ? 'Found in the stored extract for this case'
          : 'Not in the stored extracts for this case: a case quotation is checked against the extracts, never against the documents',
      };
    }

    if (inDocuments) {
      return {
        kind: 'quote',
        pool: 'document',
        cited: quote,
        document_name: inDocuments.document_name,
        ref: inDocuments.reference,
        verified: true,
        severity: INFO,
        status: `Exact text found in ${inDocuments.document_name}, ${inDocuments.reference}`,
      };
    }

    if (inExtracts) {
      return {
        kind: 'quote',
        pool: 'document',
        cited: quote,
        document_name: inExtracts.case_name || '',
        ref: '',
        verified: false,
        severity: MUST,
        status: 'This wording is from a case extract, not from a document in the record: give the case and the extract, or quote the document',
      };
    }

    return {
      kind: 'quote',
      pool: 'document',
      cited: quote,
      document_name: '',
      ref: '',
      verified: false,
      severity: MUST,
      status: 'Not in the ticked documents',
    };
  });
}

// ---------------------------------------------------------------------------
// A case and a paragraph number in prose: checked against the stored extracts.
// ---------------------------------------------------------------------------

const CASE_PARA = new RegExp(
  `(${CASE_NAME.source})(?:\\s*(\\[\\d{4}\\]\\s*[A-Za-z]+(?:\\s+[A-Za-z]+)?\\s*\\d+))?[^.\\n]{0,30}?(?:\\bat\\s+)?(?:para(?:graph)?s?\\s*|\\[)(\\d{1,3})(?:\\])?`,
  'g'
);

function extractFor(extracts = [], name = '', citation = '') {
  const wanted = normalise(name);
  const wantedCitation = normalise(citation);
  return (extracts || []).find((extract) => {
    const extractCitation = normalise(extract.citation);
    if (wantedCitation && extractCitation && extractCitation.includes(wantedCitation)) return true;
    const extractName = normalise(extract.case_name);
    if (!extractName) return false;
    return extractName.includes(wanted) || wanted.includes(extractName);
  });
}

export function caseRefRows(text, extracts = []) {
  const source = String(text || '');
  const rows = [];
  const seen = new Set();
  CASE_PARA.lastIndex = 0;
  let match;

  while ((match = CASE_PARA.exec(source)) !== null) {
    const name = match[1].replace(/\s+/g, ' ').trim();
    const citation = (match[2] || '').replace(/\s+/g, ' ').trim();
    const paragraph = Number(match[3]);
    const key = `${name}|${citation}|${paragraph}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const extract = extractFor(extracts, name, citation);
    if (!extract) {
      rows.push({
        kind: 'case_ref',
        pool: 'case',
        cited: `${name}${citation ? ` ${citation}` : ''}, para ${paragraph}`,
        document_name: '',
        ref: `para ${paragraph}`,
        verified: false,
        severity: MUST,
        status: 'No stored, checked extract for this case: a case paragraph is checked against the extracts',
      });
      continue;
    }

    const refs = String(extract.paragraph_ref || '')
      .split(/[,;]/)
      .map((entry) => parseInt(entry.replace(/[^0-9]/g, ''), 10))
      .filter((value) => !Number.isNaN(value));
    const found = refs.includes(paragraph);
    rows.push({
      kind: 'case_ref',
      pool: 'case',
      cited: `${extract.case_name || name}${extract.citation ? ` ${extract.citation}` : ''}, para ${paragraph}`,
      document_name: extract.case_name || '',
      ref: `para ${paragraph}`,
      verified: found,
      severity: found ? INFO : MUST,
      status: found
        ? 'Found in the stored extract for this case'
        : `The stored extracts for this case are paragraphs ${refs.join(', ') || 'none'} - this paragraph is not among them`,
    });
  }

  return rows;
}

export function checkRows(text, documents = [], extracts = []) {
  return [
    ...referenceRows(text, documents),
    ...quoteRows(text, documents, extracts),
    ...caseRefRows(text, extracts),
  ];
}

// ---------------------------------------------------------------------------
// The relief must ask for the order challenged to be varied or set aside; it must never
// ask the court to maintain what that order set aside.
// ---------------------------------------------------------------------------

export function reliefConflicts(text, { variation = false, order = null } = {}) {
  if (!variation) return [];
  const source = String(text || '');
  const hits = [];

  source.split(/\n\s*\n/).forEach((block) => {
    const clean = block.trim();
    if (!clean) return;
    const maintains = MAINTAIN.test(clean) || MAINTAIN_THING.test(clean) || STAND.test(clean);
    if (!maintains) return;
    if (SET_ASIDE.test(clean)) return;
    hits.push({
      kind: 'conflict',
      severity: MUST,
      passage: clip(clean, 320),
      problem:
        'This asks the court to maintain a decision or an outcome. The application is to vary or revoke the order challenged, so the court is never asked to maintain what that order set aside.',
      fix: order?.name
        ? `Ask instead for ${order.name}${order.date_text ? ` (${order.date_text})` : ''} to be varied or set aside, in the words of the application notice.`
        : 'Ask instead for the order challenged to be varied or set aside, in the words of the application notice.',
      section: 'The relief sought',
    });
  });

  if (!SET_ASIDE.test(source)) {
    hits.push({
      kind: 'conflict',
      severity: MUST,
      passage: clip(source.split(/\n\s*\n/).slice(-2).join(' '), 320),
      problem: 'The draft does not ask for the order challenged to be varied or set aside anywhere.',
      fix: 'State the primary relief (vary or set aside) and the alternative relief, each tied to the application notice.',
      section: 'The relief sought',
    });
  }

  return hits;
}

// ---------------------------------------------------------------------------
// Everything wrong with the draft, once each, as Must fix / Should fix / Info.
// ---------------------------------------------------------------------------

function isHeading(block) {
  const first = block.split('\n')[0].trim();
  if (!first) return false;
  if (/^#{1,6}\s/.test(first)) return true;
  if (/^\*\*[^*]+\*\*$/.test(first)) return true;
  if (first.length < 90 && first === first.toUpperCase() && /[A-Z]/.test(first)) return true;
  return false;
}

function quiet(block, heading) {
  if (isHeading(block)) return true;
  if (QUIET_SECTION.test(heading || '')) return true;
  if (block.startsWith('>')) return true;
  if (block.startsWith('|')) return true;
  if (CLAIM_NUMBER.test(block.split('\n')[0].trim())) return true;
  if (NEUTRAL_CITE.test(block) && block.replace(NEUTRAL_CITE, '').trim().length < 40) return true;
  return false;
}

export function reviewItems(text, documents = [], extracts = [], { variation = false, order = null } = {}) {
  const source = String(text || '');
  const items = [...reliefConflicts(source, { variation, order })];

  checkRows(source, documents, extracts)
    .filter((row) => !row.verified)
    .forEach((row) => {
      items.push({
        kind: row.kind === 'quote' ? 'quote' : row.kind === 'case_ref' ? 'case_ref' : 'reference',
        severity: row.severity || MUST,
        passage: row.cited,
        problem: row.status,
        fix:
          row.kind === 'quote'
            ? 'Quote the exact words from the ticked document, or from the stored extract for that case.'
            : row.kind === 'case_ref'
              ? 'Use the paragraph the stored extract covers, or store that paragraph as a checked extract first.'
              : 'Use the document id and paragraph: {{DOC:<document id>|para N}}, or {{DOC:<document id>|preamble}}.',
        section: row.pool === 'case' ? 'A case reference' : 'A document reference',
      });
    });

  let heading = '';
  source.split(/\n\s*\n/).forEach((block) => {
    const clean = block.trim();
    if (!clean) return;
    if (isHeading(clean)) {
      heading = clean.replace(/^#{1,6}\s*/, '').replace(/\*\*/g, '').trim();
      return;
    }
    if (quiet(clean, heading)) return;
    if (clean.includes('{{DOC:')) return;
    if (USER_STATEMENT.test(clean)) return;
    MARKER.lastIndex = 0;
    if (MARKER.test(clean)) return;

    const proseCite = /\b(?:para|paragraph)\s+\d{1,3}\b/i.test(clean);
    if (proseCite) {
      items.push({
        kind: 'reference',
        severity: SHOULD,
        passage: clip(clean, 320),
        problem: 'A paragraph is cited in prose. Only the {{DOC}} form points at the record.',
        fix: 'Use the document id and paragraph: {{DOC:<document id>|para N}}.',
        section: heading || 'A statement of fact',
      });
      return;
    }

    const factual =
      /\b(?:1[89]\d{2}|20\d{2})\b/.test(clean) || /\b(?:order|judgment|hearing|served|filed)\b/i.test(clean);
    if (!factual) return;
    if (clean.length < 90) return;
    items.push({
      kind: 'unreferenced',
      severity: SHOULD,
      passage: clip(clean, 320),
      problem: 'A statement of fact with no {{DOC}} reference.',
      fix: 'Use the document id and paragraph: {{DOC:<document id>|para N}}.',
      section: heading || 'A statement of fact',
    });
  });

  MARKER.lastIndex = 0;
  let marker;
  while ((marker = MARKER.exec(source)) !== null) {
    items.push({
      kind: 'marker',
      severity: INFO,
      passage: marker[0],
      problem: 'An open marker: the material behind it has not been supplied.',
      fix: 'Supply the fact, the extract or the document reference, then draft the passage again.',
      section: 'Before filing',
    });
  }

  const seen = new Set();
  const unique = [];
  items.forEach((item) => {
    const key = `${item.kind}|${normalise(item.passage)}|${normalise(item.problem)}`;
    if (seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });

  return unique;
}

export function countBySeverity(items = []) {
  return items.reduce(
    (acc, item) => {
      const key = item.severity || INFO;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    },
    { [MUST]: 0, [SHOULD]: 0, [INFO]: 0 }
  );
}