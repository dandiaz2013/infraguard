// What each form-content document needs, so the user sees what is missing before
// generating. Deterministic: each line is checked against the matter, the appeal
// details and the record. Nothing is guessed.
export const FORM_CONTENT_TYPES = [
  'N244 Application Content',
  "Appellant's Notice Content",
  'Draft Order',
  'Appeal Skeleton Argument'
];

export function isFormContent(type = '') {
  return FORM_CONTENT_TYPES.includes(type);
}

const FOUND = 'found';
const MISSING = 'missing';
const BRIEFING = 'briefing';

function item(label, state, note) {
  return { label, state, note };
}

function hasText(value) {
  return Boolean(String(value || '').trim());
}

function claimNumber(documents = []) {
  const doc = documents.find((entry) => hasText(entry.case_number));
  return doc ? doc.case_number : '';
}

function judgment(documentList = []) {
  return documentList.find((doc) => doc.category === 'Judgments' || doc.category === 'Orders') || null;
}

// Each item: what the form needs, whether it is here, and where it comes from.
export function formContentItems(type = '', { matter = null, appeal = {}, details = {}, documents = [], extracts = [], briefingNotes = '' } = {}) {
  const appealDetails = appeal || {};
  const decision = judgment(documents);
  const grounds = appealDetails.grounds || [];
  const groundsWithPassage = grounds.filter((ground) => hasText(ground.passage_document));
  const caseNumber = claimNumber(documents);
  const notice = details.notice || null;
  const order = details.order || null;

  if (type === 'N244 Application Content') {
    return [
      item('The order asked for and why', hasText(details.application?.asks) ? FOUND : MISSING, details.application?.asks ? 'Taken from the application notice.' : 'Enter what the notice asks for, or say it in the briefing notes.'),
      item('The rule relied on', hasText(details.application?.rule) ? FOUND : MISSING, details.application?.rule || 'Name the rule or practice direction relied on.'),
      item('The application notice in the record', notice ? FOUND : MISSING, notice ? `${notice.name}${notice.date ? `, dated ${notice.date}` : ''}` : 'Upload the N244 so its date and terms can be used.'),
      item('Hearing or paper, and the time estimate', BRIEFING, 'Say which is asked for, and the time estimate, in the briefing notes.'),
      item('Who must be served', BRIEFING, 'Name the parties to be served in the briefing notes.'),
      item('The evidence relied on', documents.length > 0 ? FOUND : MISSING, documents.length ? `${documents.length} document(s) ticked for this draft.` : 'Tick the documents that are the evidence.'),
      item('The order challenged', order ? FOUND : MISSING, order ? `${order.name}` : 'Pick the order challenged.')
    ];
  }

  if (type === 'Draft Order') {
    return [
      item('The court', hasText(matter?.court) ? FOUND : MISSING, matter?.court || 'Set the court on the matter.'),
      item('The claim number', caseNumber ? FOUND : MISSING, caseNumber || 'The record shows no claim number.'),
      item('The parties', hasText(matter?.client_name) ? FOUND : MISSING, matter?.client_name || 'Set the client on the matter.'),
      item('The judge', BRIEFING, 'Name the judge in the briefing notes if the order names one.'),
      item('The recitals', order ? FOUND : MISSING, order ? `Taken from ${order.name}.` : 'Pick the order the recitals come from.'),
      item('The numbered orders asked for', hasText(briefingNotes) ? BRIEFING : MISSING, 'Set out each order asked for in the briefing notes. Only those orders are included.'),
      item('Costs', BRIEFING, 'Say what is asked as to costs.')
    ];
  }

  if (type === "Appellant's Notice Content") {
    return [
      item('The decision and its date', decision && hasText(appealDetails.decision_date) ? FOUND : MISSING, decision ? `${decision.file_name}${appealDetails.decision_date ? `, dated ${appealDetails.decision_date}` : ' — enter the date in the appeal details'}` : 'Upload the judgment or order appealed.'),
      item('Permission to appeal', hasText(appealDetails.permission) ? FOUND : MISSING, appealDetails.permission || 'Record where permission stands in the appeal details.'),
      item('The grounds', grounds.length > 0 ? FOUND : MISSING, grounds.length ? `${grounds.length} ground(s) entered.` : 'Enter the grounds in the appeal details.'),
      item('The order sought', hasText(appealDetails.order_sought) ? FOUND : MISSING, appealDetails.order_sought || 'Write the order sought in the appeal details.'),
      item('Any extension of time or stay', hasText(appealDetails.delay_reason) ? FOUND : BRIEFING, appealDetails.delay_reason || 'Say if an extension of time or a stay is asked for.'),
      item('The supporting documents', documents.length > 0 ? FOUND : MISSING, documents.length ? `${documents.length} document(s) ticked for this draft.` : 'Tick the documents that go with the notice.')
    ];
  }

  if (type === 'Appeal Skeleton Argument') {
    return [
      item('The decision under appeal', decision ? FOUND : MISSING, decision ? decision.file_name : 'Upload the judgment or order appealed.'),
      item('The permission test', hasText(appealDetails.permission) ? FOUND : BRIEFING, 'First appeal is CPR 52.6; a second appeal is CPR 52.7.'),
      item('Each ground with the passage attacked', groundsWithPassage.length > 0 ? FOUND : MISSING, grounds.length ? `${groundsWithPassage.length} of ${grounds.length} ground(s) have a passage.` : 'Enter the grounds in the appeal details.'),
      item('The authorities', extracts.length > 0 ? FOUND : MISSING, extracts.length ? `${extracts.length} checked extract(s).` : 'Link a checked extract to the grounds.'),
      item('The order sought', hasText(appealDetails.order_sought) ? FOUND : MISSING, appealDetails.order_sought || 'Write the order sought in the appeal details.')
    ];
  }

  return [];
}

// The gaps left in the text, before it is copied across.
export function countGaps(text = '') {
  const fact = (String(text).match(/\[FACT NEEDED/gi) || []).length;
  const extract = (String(text).match(/\[NO EXTRACT/gi) || []).length;
  return { fact, extract, total: fact + extract };
}