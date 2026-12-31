// The guided flow's own rules: pre-fill, deadlines, step state, staleness and the
// qualitative rating. Nothing here calls the AI or the database.

import { addDays, differenceInCalendarDays, format, isValid, parseISO, startOfToday } from 'date-fns';
import {
  DOC_CHECKLIST,
  KEY_DOCUMENTS,
  STEPS,
  answered,
  isAppealGoal,
  isUnsure,
  questionsFor,
  valueOf,
} from '@/lib/caseflowSteps';

export const NEED_FROM_YOU = 'Need from you';
export const STALE = 'Out of date';
export const RATING_ORDER = ['Weak', 'Arguable', 'Reasonable', 'Strong'];

export function today() {
  return startOfToday();
}

export function formatDate(value) {
  if (!value) return '';
  const parsed = parseISO(String(value));
  return isValid(parsed) ? format(parsed, 'd MMM yyyy') : String(value);
}

export function isDate(value) {
  if (!value) return false;
  return isValid(parseISO(String(value)));
}

// ---------------------------------------------------------------------------
// Pre-fill from the matter record and the documents already in the case file
// ---------------------------------------------------------------------------

function documentDate(document) {
  return document?.confirmed_date || document?.document_date || document?.detected_date || '';
}

export function prefillAnswers(matter, documents = []) {
  const out = {};
  const put = (qid, value, source) => {
    if (value === undefined || value === null || value === '') return;
    out[qid] = { value: String(value), source, confirmed: false, unsure: false, notes: '' };
  };

  put('matter.side', matter?.our_side, 'Matter record');
  put('matter.court', matter?.court, 'Matter record');
  if (matter?.matter_type === 'Appeal' || matter?.matter_route === 'First appeal' || matter?.matter_route === 'Second appeal') {
    put('matter.stage', 'On appeal', 'Matter record');
  }

  const numbered = documents.find((document) => document.case_number);
  if (numbered) put('matter.claim', numbered.case_number, numbered.file_name);

  const judgment = documents.find((document) => document.category === 'Judgments' && documentDate(document));
  const order = documents.find((document) => document.category === 'Orders' && documentDate(document));

  if (judgment) {
    put('events.what', 'A judgment was given', judgment.file_name);
    put('dates.order', documentDate(judgment), judgment.file_name);
  } else if (order) {
    put('events.what', 'An order was made', order.file_name);
    put('dates.order', documentDate(order), order.file_name);
  }

  const transcript = documents.find((document) => document.category === 'Transcripts');
  if (transcript) put('dates.had_hearing', 'Yes', transcript.file_name);

  return out;
}

export function mergePrefill(answers = {}, prefilled = {}) {
  const next = { ...answers };
  Object.entries(prefilled).forEach(([qid, entry]) => {
    if (!next[qid] || (next[qid].value === '' && !next[qid].unsure && !next[qid].notes)) next[qid] = entry;
  });
  return next;
}

// ---------------------------------------------------------------------------
// Deadlines
// ---------------------------------------------------------------------------

export function deadlineInfo(answers, matter, targetOrderRecord = null) {
  const written = valueOf(answers, 'dates.deadline') || valueOf(answers, 'dates.known_deadline');
  // The deadline runs from the Target Order, never from whichever order happens to be first.
  const decision = targetOrderRecord?.order_date || '';
  const appeal =
    isAppealGoal(answers) ||
    matter?.matter_route === 'First appeal' ||
    matter?.matter_route === 'Second appeal' ||
    matter?.status === 'Appeal Pending' ||
    matter?.matter_type === 'Appeal';

  let deadline = written;
  let source = written ? 'Written in the order' : '';

  if (!deadline && decision && isDate(decision) && appeal) {
    deadline = format(addDays(parseISO(decision), 21), 'yyyy-MM-dd');
    source = '21 days after the decision (CPR 52.12)';
  }

  if (!deadline || !isDate(deadline)) {
    return { deadline: '', source: '', daysLeft: null, urgent: false, passed: false };
  }

  const daysLeft = differenceInCalendarDays(parseISO(deadline), today());
  return {
    deadline,
    source,
    daysLeft,
    urgent: daysLeft <= 7,
    passed: daysLeft < 0,
  };
}

export function daysLeftText(info) {
  if (info.daysLeft === null) return 'No deadline recorded';
  if (info.daysLeft < 0) return `${Math.abs(info.daysLeft)} day${Math.abs(info.daysLeft) === 1 ? '' : 's'} ago`;
  if (info.daysLeft === 0) return 'Today';
  return `${info.daysLeft} day${info.daysLeft === 1 ? '' : 's'} left`;
}

// ---------------------------------------------------------------------------
// Step state, progress and the "Need from you" list
// ---------------------------------------------------------------------------

export function stepState(step, answers, stepStatus = {}) {
  const status = stepStatus?.[step.id];
  if (status === 'Done') return 'Done';
  if (status === 'Skipped') return 'Skipped';
  if (step.custom) return status || 'In progress';
  const questions = questionsFor(step, answers);
  if (!questions.length) return 'Skipped';
  return questions.every((question) => answered(answers, question) || question.optional) ? 'Done' : 'In progress';
}

export function progressCount(answers, stepStatus) {
  return STEPS.filter((step) => ['Done', 'Skipped'].includes(stepState(step, answers, stepStatus))).length;
}

export function needList(answers) {
  const items = [];
  STEPS.forEach((step) => {
    questionsFor(step, answers).forEach((question) => {
      if (isUnsure(answers, question.id)) {
        items.push({ id: question.id, label: question.label, step: step.number, stepTitle: step.title });
      }
    });
  });
  DOC_CHECKLIST.forEach((item) => {
    if (answers?.[`docs.${item.id}`]?.unsure) {
      items.push({ id: `docs.${item.id}`, label: `Do we have: ${item.label}`, step: 6, stepTitle: 'Documents' });
    }
  });
  return items;
}

export function hasRestraintOrder(answers) {
  const value = valueOf(answers, 'restrictions.cro');
  return Boolean(value) && value !== 'No';
}

export function pointAlreadyDecided(answers, pointId) {
  return valueOf(answers, `history.decided.${pointId}`) === 'Yes';
}

// ---------------------------------------------------------------------------
// AI result versions: a changed answer marks later results out of date
// ---------------------------------------------------------------------------

export const AI_DEPENDS = {
  read: ['documents'],
  law: ['points', 'history'],
  solution: STEPS.map((step) => step.id),
};

export function markStale(aiResults = {}, stepId) {
  const next = {};
  Object.entries(aiResults || {}).forEach(([key, versions]) => {
    next[key] = (Array.isArray(versions) ? versions : []).map((version) =>
      (AI_DEPENDS[key] || []).includes(stepId) ? { ...version, stale: true } : version
    );
  });
  return next;
}

export function addVersion(aiResults = {}, key, payload) {
  const versions = Array.isArray(aiResults[key]) ? aiResults[key] : [];
  return {
    ...aiResults,
    [key]: [...versions, { ...payload, version: versions.length + 1, stale: false }],
  };
}

export function latestResult(aiResults, key) {
  const versions = aiResults?.[key];
  if (!Array.isArray(versions) || !versions.length) return null;
  return versions[versions.length - 1];
}

// ---------------------------------------------------------------------------
// Rating: qualitative only, never a percentage
// ---------------------------------------------------------------------------

export function caseRating({ answers, points = [], authorities = [], deadline, targetOrderRecord = null }) {
  const reasons = [];
  const gaps = [];
  let hard = false;

  if (!targetOrderRecord) {
    hard = true;
    reasons.push({ kind: 'blocker', text: 'No target order has been chosen, so nothing is rated yet.' });
  }

  if (!valueOf(answers, 'wanted.goal')) {
    hard = true;
    reasons.push({ kind: 'blocker', text: 'We do not know yet what you want to do.' });
  }

  if (deadline?.passed) {
    hard = true;
    reasons.push({
      kind: 'blocker',
      text: `The deadline passed on ${formatDate(deadline.deadline)}. An extension of time has to be asked for.`,
    });
  }

  if (valueOf(answers, 'restrictions.twm') === 'Yes') {
    hard = true;
    reasons.push({
      kind: 'blocker',
      text: 'A judge has found the case totally without merit. Permission is needed before anything else is filed.',
    });
  }

  if (hasRestraintOrder(answers)) {
    const restraintPath = valueOf(answers, 'restrictions.path');
    if (restraintPath === 'Appeal the restraint order') {
      gaps.push(
        `${valueOf(answers, 'restrictions.cro')} is in place. Appealing the restraint order is a different application from asking permission for a new claim.`
      );
    } else if (restraintPath === 'Both') {
      gaps.push(
        `${valueOf(answers, 'restrictions.cro')} is in place. Appealing it and asking permission for a new claim are two separate applications with different permission rules.`
      );
    } else {
      gaps.push(`${valueOf(answers, 'restrictions.cro')} is in place, so permission may be needed before filing.`);
    }
  }

  if (targetOrderRecord?.status === 'Under appeal' && !targetOrderRecord?.appeal_filed_date) {
    gaps.push('An appeal against the target order is pending. Record the date filed, the appeal number and the permission status.');
  }

  if (targetOrderRecord?.status === 'Already decided') {
    gaps.push('The target order is marked as already decided. Say what is different now.');
  }

  const kept = points.filter((point) => point.status === 'Kept');
  if (!kept.length) gaps.push('No point has been kept yet.');

  const decided = kept.filter((point) => pointAlreadyDecided(answers, point.id));
  if (decided.length) {
    gaps.push(
      `${decided.length} point${decided.length === 1 ? '' : 's'} may already have been decided. That is relitigation unless something is different now.`
    );
  }

  const missing = KEY_DOCUMENTS.filter((category) => valueOf(answers, `docs.${category}`) === 'Missing');
  if (missing.length) gaps.push(`Key evidence is missing: ${missing.join(', ')}.`);

  const used = authorities.filter(
    (authority) => authority.use === 'use' && authority.check_status === 'Found on official source'
  );
  if (!used.length) gaps.push('No verified authority has been chosen for any point.');

  if (valueOf(answers, 'dates.notice') === 'No') {
    gaps.push('We did not get notice of the hearing. That is a separate point to argue.');
  }
  if (valueOf(answers, 'dates.had_hearing') === 'No') {
    gaps.push('There was no hearing. Say why that matters for the order you want.');
  }

  let rating;
  if (hard) rating = 'Weak';
  else if (gaps.length >= 2) rating = 'Arguable';
  else if (gaps.length === 1) rating = 'Reasonable';
  else rating = 'Strong';

  gaps.forEach((text) => reasons.push({ kind: 'gap', text }));
  if (rating === 'Strong') {
    reasons.push({
      kind: 'good',
      text: 'Every step is answered, the key evidence is in, and at least one verified authority is chosen.',
    });
  }

  return {
    rating,
    reasons,
    blockers: reasons.filter((reason) => reason.kind === 'blocker').map((reason) => reason.text),
    gaps,
  };
}

// ---------------------------------------------------------------------------
// Authorities kept across points
// ---------------------------------------------------------------------------

export function answerRows(answers) {
  const rows = [];
  STEPS.forEach((step) => {
    questionsFor(step, answers).forEach((question) => {
      const entry = answers?.[question.id];
      if (!entry) return;
      const value = entry.unsure ? 'Not sure' : String(entry.value || entry.notes || '');
      if (!value) return;
      rows.push({ question: question.label, answer: value });
    });
  });
  return rows;
}

export function flattenAuthorities(points = [], answers = {}) {
  const rows = [];
  points.forEach((point) => {
    (point.authorities || []).forEach((authority) => {
      const decision = valueOf(answers, `law.${point.id}.${authority.citation}`);
      rows.push({ ...authority, point_id: point.id, point_title: point.title, use: decision || '' });
    });
  });
  return rows;
}

// Cases the user named, with the decision they made about each.
export function ownAuthorities(ownCases = [], answers = {}) {
  return ownCases.map((record) => ({
    ...record,
    stance: 'supports',
    use: valueOf(answers, `law.own.${record.citation || record.id}`) || '',
  }));
}

export function isExtendedRestraint(answers) {
  const value = valueOf(answers, 'restrictions.cro');
  return value === 'Extended civil restraint order' || value === 'General civil restraint order';
}

// ---------------------------------------------------------------------------
// What changed between two solution versions
// ---------------------------------------------------------------------------

const SOLUTION_FIELDS = [
  ['route', 'Best route'],
  ['route_reason', 'Why that route'],
  ['legal_test', 'Legal test'],
  ['evidence_gaps', 'Evidence gaps'],
  ['their_best_points', 'Their best points'],
  ['our_answers', 'Our answers'],
  ['next_actions', 'Next actions'],
  ['documents_to_draft', 'Documents to draft'],
];

function asText(value) {
  return Array.isArray(value) ? value.join(' | ') : String(value || '');
}

export function diffSolution(previous, next) {
  if (!previous || !next) return [];
  const rows = [];
  SOLUTION_FIELDS.forEach(([key, label]) => {
    const before = asText(previous[key]);
    const after = asText(next[key]);
    if (before !== after) rows.push({ label, before: before || 'Nothing', after: after || 'Nothing' });
  });

  const beforePoints = (previous.point_answers || [])
    .map((point) => `${point.point_title}: ${point.verdict}`)
    .join(' | ');
  const afterPoints = (next.point_answers || [])
    .map((point) => `${point.point_title}: ${point.verdict}`)
    .join(' | ');
  if (beforePoints !== afterPoints) {
    rows.push({ label: 'My points answered', before: beforePoints || 'Nothing', after: afterPoints || 'Nothing' });
  }
  return rows;
}