// Case File Library helpers. Deterministic only: no AI, no guessing.
// The case file is the record. Generated drafts are not.
import { normalise } from '@/lib/authorityCheck';
import { documentDateOf, isDecisionDocument, showsSeal, uploadDateOf } from '@/lib/documentDate';

export const CASE_FILE_CATEGORIES = [
  'Judgments',
  'Orders',
  'Witness statements',
  'Exhibits',
  'Application notices',
  "Appellant's notice",
  'Transcripts',
  'Skeleton arguments',
  'Correspondence',
  'Contracts',
  'Other',
];

export const PARTY_OPTIONS = ['Ours', 'Other side', 'Court'];
export const RECORD_STATUSES = ['Filed or served', 'Draft', 'Reference only'];

export const PARTY_TO_FILED_BY = {
  Ours: 'Ours',
  'Other side': 'Other party',
  Court: 'Court',
};

// Grounds of appeal, skeleton arguments and application notices are written by a party.
// They are never a court document, whatever the file was saved as.
export const NEVER_COURT = ["Appellant's notice", 'Skeleton arguments', 'Application notices'];

// What the party should read as, before the user confirms it.
export function suggestedParty(document = {}) {
  const category = document.category || '';
  if (NEVER_COURT.includes(category)) {
    return ['Ours', 'Other side'].includes(document.party) ? document.party : 'Ours';
  }
  if (isDecisionDocument(document)) return 'Court';
  if (document.party === 'Court' && !isDecisionDocument(document)) return '';
  return ['Ours', 'Other side', 'Court'].includes(document.party) ? document.party : '';
}

// Why a party cannot be accepted as it stands, or an empty string.
export function partyProblem(document = {}) {
  const party = document.party || '';
  const category = document.category || '';
  if (NEVER_COURT.includes(category) && party === 'Court') {
    return 'A grounds of appeal, skeleton argument or application notice is never a court document. Choose Us or Other side.';
  }
  if (party === 'Court' && !isDecisionDocument(document)) {
    return 'Only a sealed order or judgment is shown as what the court says. Choose Us or Other side.';
  }
  return '';
}

// Confirmed by the user, and nothing wrong with it.
export function partyConfirmed(document = {}) {
  return (
    document.party_confirmed === true &&
    ['Ours', 'Other side', 'Court'].includes(document.party || '') &&
    !partyProblem(document)
  );
}

// Shape the record engine (buildRecord / indexDocument) expects. The document date is
// the document's own; the upload date is kept apart and never used as it.
export function toRecordDoc(document = {}) {
  const party = document.party || '';
  const roleParty = partyProblem(document) ? '' : party;
  const date = documentDateOf(document);
  // Only an order or a judgment is shown as what the court says.
  const filedBy = roleParty === 'Court' && !isDecisionDocument(document) ? '' : PARTY_TO_FILED_BY[roleParty] || '';
  return {
    id: document.id,
    name: document.file_name || document.name || 'Document',
    text: document.text || '',
    category: document.category || '',
    party: roleParty,
    record_status: document.record_status || 'Filed or served',
    filed_by: filedBy,
    filed_date: date,
    confirmed_date: date,
    date_confirmed: document.date_confirmed,
    uploaded_date: uploadDateOf(document),
    exhibit_of: document.exhibit_of || '',
  };
}

function defaultReason(document) {
  const party = document.party || '';
  switch (document.category) {
    case 'Judgments':
      return 'The judgment being challenged';
    case 'Orders':
      return 'The order being challenged';
    case 'Witness statements':
      if (party === 'Ours') return 'Our witness statement';
      if (party === 'Other side') return "The other side's witness statement";
      return 'A witness statement in the case file';
    case 'Application notices':
      return 'The application notice and continuation sheet';
    case "Appellant's notice":
      return 'The appellant’s notice (N161) and grounds of appeal';
    case 'Transcripts':
      return 'The transcript of the hearing';
    default:
      return '';
  }
}

// Default ticks for the Document Generator source panel, each with its reason.
export function defaultSourceSelection(documents = []) {
  return documents
    .filter((document) => (document.record_status || 'Filed or served') !== 'Reference only')
    .map((document) => ({ id: document.id, reason: defaultReason(document) }))
    .filter((row) => row.reason);
}

function duplicateKey(document = {}) {
  const name = String(document.file_name || document.name || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const size =
    document.char_count !== undefined && document.char_count !== null
      ? Number(document.char_count)
      : String(document.text || '').length;
  return `${name}::${size}`;
}

// The wording of a file, so two copies of the same file are found even when they were
// uploaded under different names.
function contentKey(document = {}) {
  const body = normalise(document.text || '');
  if (body.length < 40) return '';
  return `text::${body.length}::${body.slice(0, 2000)}`;
}

// The same document uploaded twice is one document: same name and size, or the same
// wording.
export function dedupeDocuments(documents = []) {
  const seen = new Map();
  const unique = [];
  const duplicates = [];
  (documents || []).forEach((document) => {
    const keys = [duplicateKey(document), contentKey(document)].filter(Boolean);
    const first = keys.map((key) => seen.get(key)).find(Boolean);
    if (first) {
      duplicates.push({
        id: document.id,
        file_name: document.file_name || document.name || 'Document',
        kept_id: first.id,
        kept_name: first.file_name || first.name || 'Document'
      });
      return;
    }
    keys.forEach((key) => seen.set(key, document));
    unique.push(document);
  });
  return { unique, duplicates };
}

// Mapping used when moving uploads that were made elsewhere in the app.
export function legacyCategory(fileName = '', category = '') {
  if (category === 'Our witness statement' || category === 'Other party witness statement') {
    return 'Witness statements';
  }
  if (category === 'N244 and continuation sheet') return 'Application notices';
  if (category === 'Previous judgments and orders') {
    return /order/i.test(fileName) && !/judg/i.test(fileName) ? 'Orders' : 'Judgments';
  }
  return 'Other';
}

export function legacyParty(file = {}) {
  const filedBy = file.filed_by || '';
  if (filedBy === 'Ours') return 'Ours';
  if (filedBy === 'Other party') return 'Other side';
  if (filedBy === 'Court') return 'Court';
  if (file.category === 'Our witness statement' || file.category === 'N244 and continuation sheet') return 'Ours';
  if (file.category === 'Other party witness statement') return 'Other side';
  if (file.category === 'Previous judgments and orders') return 'Court';
  return 'Ours';
}

function nameMatches(documentName, citedName) {
  const left = normalise(documentName).replace(/\.[a-z0-9]{2,5}$/, '');
  const right = normalise(citedName);
  if (!left || !right) return false;
  return left.includes(right) || right.includes(left);
}

const PARAGRAPH_CITE =
  /\b([A-Z][A-Za-z0-9&.'’()/-]*(?:\s+[A-Za-z0-9&.'’()/-]+){0,6})\s*,?\s+(?:at\s+)?para(?:graph)?s?\s+(\d{1,3})/g;
const QUOTE = /"([^"]{25,600})"/g;

// Checks every paragraph reference and every quoted passage in a draft against
// the case file documents the user ticked. Deterministic, verified in code.
export function verifyDraftCitations(text, record = {}) {
  const source = String(text || '');
  const documents = record.documents || [];
  const rows = [];
  const seen = new Set();

  const push = (row) => {
    const key = `${row.kind}:${row.cited}:${row.ref}`;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push(row);
  };

  PARAGRAPH_CITE.lastIndex = 0;
  let match;
  while ((match = PARAGRAPH_CITE.exec(source)) !== null) {
    const cited = match[1].replace(/\s+/g, ' ').trim();
    const ref = `para ${Number(match[2])}`;
    const document = documents.find((item) => nameMatches(item.name, cited));
    const segment = document?.segments?.find((item) => item.ref === ref);
    push({
      kind: 'paragraph',
      cited: `${cited}, ${ref}`,
      document_name: document?.name || '',
      ref,
      verified: Boolean(segment),
      status: !document
        ? 'Not in the case file documents chosen for this draft'
        : segment
          ? 'Paragraph found in the chosen document'
          : 'Paragraph not found in the chosen document',
    });
  }

  QUOTE.lastIndex = 0;
  let quoted;
  while ((quoted = QUOTE.exec(source)) !== null) {
    const value = quoted[1].replace(/\s+/g, ' ').trim();
    const document = documents.find((item) => normalise(item.text || '').includes(normalise(value)));
    push({
      kind: 'quote',
      cited: value,
      document_name: document?.name || '',
      ref: '',
      verified: Boolean(document),
      status: document
        ? `Exact text found in ${document.name}`
        : 'This quotation is not in the case file documents chosen for this draft',
    });
  }

  return rows;
}