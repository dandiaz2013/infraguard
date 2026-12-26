// What an appeal is rated against. Seven issues, rated in code from the appeal details
// saved on the matter and from the documents in the record. No AI, no percentage.
import { buildGateway } from '@/lib/gateway';
import { formatDate, daysBetween } from '@/lib/documentDate';
import { normaliseRoute, isAppealRoute } from '@/lib/matterRoute';

export const TIME_TO_APPEAL_DAYS = 21;

const CHECKED = 'Extract checked against official text';

export const GROUND_TYPES = [
  'Wrong - law',
  'Wrong - fact',
  'Wrong - discretion or case management',
  'Unjust - serious irregularity'
];

export const PERMISSION_OPTIONS = [
  'Not yet sought',
  'Granted by the lower court',
  'Granted by the appeal court',
  'Refused at a hearing by the appeal court',
  'Refused on paper by the appeal court'
];

const NEW_EVIDENCE_OPTIONS = ['No', 'Yes'];

const RANK = { Weak: 0, Arguable: 1, Reasonable: 2, Strong: 3 };

const CEILING = (a, b) => (RANK[a] <= RANK[b] ? a : b);

export function emptyAppeal() {
  return {
    route: '',
    decision_date: '',
    lower_court_deadline: '',
    filed_date: '',
    delay_reason: '',
    permission: '',
    important_point: '',
    grounds: [],
    new_evidence: '',
    new_evidence_reason: '',
    transcript_ordered: false,
    order_sought: ''
  };
}

export function emptyGround() {
  return {
    type: 'Wrong - law',
    passage_document: '',
    passage_ref: '',
    passage_quote: '',
    error: '',
    outcome: '',
    extract_id: '',
    lawyer_reviewed: false
  };
}

export { NEW_EVIDENCE_OPTIONS };

function addDays(isoDate, days) {
  if (!isoDate) return '';
  const base = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return '';
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function dated(isoDate) {
  return formatDate(isoDate) || isoDate;
}

function courtDocuments(record = {}) {
  return (record?.documents || []).filter((doc) => ['Judgments', 'Orders'].includes(doc.category));
}

function transcriptDocuments(record = {}) {
  return (record?.documents || []).filter((doc) => doc.category === 'Transcripts');
}

function extractById(extracts = []) {
  return (id) => (extracts || []).find((extract) => extract.id === id) || null;
}

function isChecked(extract) {
  return Boolean(extract) && (extract.status || CHECKED) === CHECKED;
}

// One ground: no passage or no error is Weak; effect or checked authority missing is
// Arguable; complete is Reasonable; complete and reviewed by a lawyer is Strong.
export function rateGround(ground = {}, extracts = []) {
  const extract = extractById(extracts)(ground.extract_id);
  const passage = Boolean(String(ground.passage_document || '').trim());
  const error = Boolean(String(ground.error || '').trim());
  const effect = Boolean(String(ground.outcome || '').trim());
  const authority = isChecked(extract);

  if (!passage || !error) {
    return {
      rating: 'Weak',
      missing: [
        !passage ? 'the passage attacked, picked from a court document in the record' : '',
        !error ? 'what the judge got wrong' : ''
      ].filter(Boolean)
    };
  }
  if (!effect || !authority) {
    return {
      rating: 'Arguable',
      missing: [
        !effect ? 'why the result would have been different' : '',
        !authority ? 'a checked authority extract' : ''
      ].filter(Boolean)
    };
  }
  if (!ground.lawyer_reviewed) {
    return { rating: 'Reasonable', missing: ['a lawyer’s review of the ground'] };
  }
  return { rating: 'Strong', missing: [] };
}

function decisionIssue(appeal, record) {
  const judgment = courtDocuments(record)[0] || null;
  const date = appeal.decision_date || '';
  const complete = Boolean(judgment) && Boolean(date);

  return {
    id: 'decision',
    kind: 'appeal',
    number: 1,
    title: 'The decision appealed and its date',
    ask: 'Is the judgment or order appealed in the record, and is its date entered?',
    rating: complete ? 'Strong' : 'Weak',
    basis: [
      judgment ? `In the record: ${judgment.name}` : 'No judgment or order is in the record.',
      date ? `Date entered: ${dated(date)}` : 'No date is entered.'
    ],
    gap: complete
      ? 'The decision is in the record and its date is entered.'
      : [
          !judgment ? 'the judgment or order appealed is not in the record' : '',
          !date ? 'the date of the decision is not entered' : ''
        ]
          .filter(Boolean)
          .join(', and ') + '.',
    next: complete
      ? 'Keep the date of the decision in the grounds and in the appellant’s notice.'
      : 'Upload the judgment or order appealed and enter its date.',
    reason: complete
      ? `The decision is in the record and its date, ${dated(date)}, is entered.`
      : 'The decision, or its date, is missing, so the appeal cannot be dated or measured.'
  };
}

function timeLimitIssue(appeal) {
  const decisionDate = appeal.decision_date || '';
  const lowerDeadline = appeal.lower_court_deadline || '';
  const deadline = lowerDeadline || addDays(decisionDate, TIME_TO_APPEAL_DAYS);
  const filed = appeal.filed_date || '';
  const reason = String(appeal.delay_reason || '').trim();

  const basis = [
    decisionDate ? `Decision date: ${dated(decisionDate)}` : 'Decision date: not entered.',
    deadline
      ? `Deadline: ${dated(deadline)}${lowerDeadline ? ' (the lower court’s deadline)' : ' (21 days after the decision, CPR 52.12)'}`
      : 'Deadline: cannot be worked out until the decision date is entered.',
    filed ? `Filed: ${dated(filed)}` : 'Filed: not yet filed.'
  ];

  const warning =
    'Some appeals have different time limits. Check the rule and any direction for this appeal before filing.';

  const common = {
    id: 'time_limit',
    kind: 'appeal',
    number: 2,
    title: 'Time limit for appealing (CPR 52.12)',
    ask: 'Was the appeal filed inside the time limit: the lower court’s deadline if one was set, otherwise 21 days after the date of the decision?',
    basis,
    warning
  };

  if (!deadline) {
    return {
      ...common,
      rating: 'Weak',
      gap: 'The decision date is not entered, so the deadline cannot be worked out.',
      next: 'Enter the date of the decision, and any deadline the lower court set.',
      reason: 'Without the decision date the 21 days cannot be measured.'
    };
  }

  const late = filed ? daysBetween(deadline, filed) > 0 : daysBetween(deadline, today()) > 0;

  if (!late) {
    if (filed) {
      return {
        ...common,
        rating: 'Strong',
        gap: `Filed on ${dated(filed)}, inside the deadline of ${dated(deadline)}.`,
        next: 'Keep both dates in the appellant’s notice so the court can see the appeal is in time.',
        reason: `The appeal was filed on ${dated(filed)}, inside the deadline of ${dated(deadline)}.`
      };
    }
    return {
      ...common,
      rating: 'Reasonable',
      gap: `Not filed yet. Still in time until ${dated(deadline)}.`,
      next: `File the appeal by ${dated(deadline)}.`,
      reason: `The appeal has not been filed yet, but it is still in time: the deadline is ${dated(deadline)}.`
    };
  }

  const extension = 'An extension of time is needed (CPR 52.15 and 3.1(2)(a)).';

  if (reason) {
    return {
      ...common,
      rating: 'Arguable',
      gap: `Late${filed ? `: filed on ${dated(filed)}` : ''}, after the deadline of ${dated(deadline)}. A reason for the delay is entered.`,
      next: `Apply for an extension of time and put the reason for the delay in the appellant’s notice. ${extension}`,
      reason: `The deadline was ${dated(deadline)} and the appeal is late. A reason for the delay is entered, but the court must still grant an extension.`
    };
  }

  return {
    ...common,
    rating: 'Weak',
    gap: `Late${filed ? `: filed on ${dated(filed)}` : ''}, after the deadline of ${dated(deadline)}. No reason for the delay is entered.`,
    next: `Enter the reason for the delay. ${extension}`,
    reason: `The deadline was ${dated(deadline)} and the appeal is late with no reason for the delay recorded.`
  };
}

function permissionIssue(appeal, route, grounds) {
  const second = normaliseRoute(route) === 'Second appeal';
  const rule = second ? 'CPR 52.7' : 'CPR 52.6';
  const test = second
    ? 'a real prospect of success AND an important point of principle or practice, or some other compelling reason'
    : 'a real prospect of success, or some other compelling reason';
  const permission = appeal.permission || '';
  const bestGround = grounds.reduce(
    (best, ground) => (RANK[ground.rating] > RANK[best] ? ground.rating : best),
    'Weak'
  );
  const importantPoint = String(appeal.important_point || '').trim();

  const common = {
    id: 'permission',
    kind: 'appeal',
    number: 3,
    title: `Permission to appeal (${rule})`,
    ask: `Permission is granted only if the appeal has ${test}. Where does permission stand?`,
    basis: [
      `Permission: ${permission || 'not yet sought'}.`,
      `The best ground is ${bestGround.toLowerCase()}.`
    ]
  };

  if (second) {
    common.basis.push(
      importantPoint
        ? 'An important point of principle or practice is written down.'
        : 'No important point of principle or practice is written down.'
    );
  }

  if (/^granted/i.test(permission)) {
    return {
      ...common,
      rating: 'Strong',
      gap: 'Permission has been granted.',
      next: 'Put the order granting permission with the appeal papers.',
      reason: `Permission has been granted ${permission.toLowerCase()}.`
    };
  }

  if (/refused at a hearing/i.test(permission)) {
    return {
      ...common,
      rating: 'Weak',
      gap: 'Permission was refused at a hearing by the appeal court.',
      next: 'Get legal advice. A refusal at a hearing by the appeal court normally ends this route.',
      reason: 'Permission was refused at a hearing by the appeal court, which normally ends the appeal route.'
    };
  }

  let ceiling = CEILING(bestGround, 'Reasonable');
  if (second && !importantPoint) ceiling = CEILING(ceiling, 'Arguable');

  const rating = CEILING(ceiling, bestGround);
  const missing = [
    bestGround === 'Weak' ? 'a ground that carries a real prospect of success' : '',
    second && !importantPoint ? 'the important point of principle or practice (CPR 52.7)' : ''
  ].filter(Boolean);

  return {
    ...common,
    rating,
    gap: missing.length
      ? `Permission is not in place. Missing: ${missing.join(', and ')}.`
      : 'Permission is not in place. The grounds carry it, but permission still has to be obtained.',
    next: `Ask for permission in the appellant’s notice and tie it to the strongest ground. It is capped at Reasonable until it is granted.`,
    reason: `Permission has not been granted, so the rating follows the best ground and cannot go above Reasonable.`
  };
}

function groundsIssue(appeal, extracts) {
  const grounds = (appeal.grounds || []).map((ground) => ({
    ...ground,
    ...rateGround(ground, extracts)
  }));
  const best = grounds.reduce(
    (top, ground) => (!top || RANK[ground.rating] > RANK[top.rating] ? ground : top),
    null
  );
  const weak = grounds.filter((ground) => ground.rating === 'Weak');
  const extract = best ? extractById(extracts)(best.extract_id) : null;

  if (grounds.length === 0) {
    return {
      id: 'grounds',
      kind: 'appeal',
      number: 4,
      title: 'The grounds of appeal (CPR 52.21(3))',
      ask: 'Each ground must say the decision was wrong, or that there was a serious procedural irregularity, with the passage attacked, the error, and why the result would have been different.',
      rating: 'Weak',
      basis: ['No ground has been entered.'],
      gap: 'No ground of appeal has been entered.',
      next: 'Add each ground: the type, the passage attacked, the error, why the result would have been different, and a checked authority extract.',
      reason: 'No ground of appeal has been entered.'
    };
  }

  const counted = grounds
    .map((ground, index) => `ground ${index + 1} is ${ground.rating.toLowerCase()}`)
    .join(', ');

  return {
    id: 'grounds',
    kind: 'appeal',
    number: 4,
    title: 'The grounds of appeal (CPR 52.21(3))',
    ask: 'Each ground must say the decision was wrong, or that there was a serious procedural irregularity, with the passage attacked, the error, and why the result would have been different.',
    rating: best ? best.rating : 'Weak',
    basis: grounds.map(
      (ground, index) =>
        `Ground ${index + 1} (${ground.type || 'type not chosen'}): ${ground.rating}${
          ground.missing.length ? ` — missing ${ground.missing.join(', ')}` : ''
        }`
    ),
    gap: weak.length
      ? `${weak.length} of ${grounds.length} grounds ${weak.length === 1 ? 'is' : 'are'} weak. The best ground sets the rating: ${counted}.`
      : `The best ground sets the rating: ${counted}.`,
    next: weak.length
      ? `Fix or drop the weak ground${weak.length === 1 ? '' : 's'}: add the missing passage, error, effect or checked authority extract, or take ${weak.length === 1 ? 'it' : 'them'} out.`
      : best?.rating === 'Reasonable'
        ? 'Have a lawyer review the grounds: a reviewed ground reaches Strong.'
        : 'Keep the grounds and their passages as they are.',
    authority: extract
      ? { paragraph_ref: extract.paragraph_ref, quote: extract.extract_text }
      : null,
    reason: best
      ? `The best ground sets the rating. Ground ${grounds.indexOf(best) + 1} is ${best.rating.toLowerCase()}.`
      : 'No ground of appeal has been entered.'
  };
}

function newEvidenceIssue(appeal) {
  const used = /^yes/i.test(appeal.new_evidence || '');
  const reason = String(appeal.new_evidence_reason || '').trim();

  const common = {
    id: 'new_evidence',
    kind: 'appeal',
    number: 5,
    title: 'New evidence (CPR 52.21(2))',
    ask: 'Is new evidence relied on, and if so why was it not before the lower court?',
    basis: [used ? 'New evidence is relied on.' : 'No new evidence is relied on.']
  };

  if (!used) {
    return {
      ...common,
      rating: 'Strong',
      gap: 'No new evidence is relied on, so the appeal does not have to meet the new evidence test.',
      next: 'Keep it that way, or enter the reason if new evidence is later relied on.',
      reason: 'No new evidence is relied on.'
    };
  }

  if (reason) {
    return {
      ...common,
      rating: 'Arguable',
      gap: 'New evidence is relied on and a reason is entered.',
      next: 'Tie the reason to the record and to why the evidence could not have been obtained for the hearing below.',
      reason: 'New evidence is relied on. A reason is entered, but the court still has to allow it.'
    };
  }

  return {
    ...common,
    rating: 'Weak',
    gap: 'New evidence is relied on and no reason is entered.',
    next: 'Enter why the evidence was not before the lower court, or stop relying on it.',
    reason: 'New evidence is relied on with no reason for why it was not before the lower court.'
  };
}

function reasonsIssue(appeal, record) {
  const judgment = courtDocuments(record)[0] || null;
  const transcript = transcriptDocuments(record)[0] || null;
  const ordered = appeal.transcript_ordered === true;
  const inRecord = judgment || transcript;

  const basis = [
    judgment ? `Judgment in the record: ${judgment.name}` : 'No judgment is in the record.',
    transcript ? `Transcript in the record: ${transcript.name}` : 'No transcript is in the record.',
    ordered ? 'The transcript has been ordered.' : 'The transcript has not been ordered.'
  ];

  if (inRecord) {
    return {
      id: 'reasons',
      kind: 'appeal',
      number: 6,
      title: 'The judge’s reasons',
      ask: 'Are the judge’s reasons in the record, so the grounds can be tied to what the judge actually said?',
      rating: 'Strong',
      basis,
      gap: 'The judge’s reasons are in the record.',
      next: 'Quote the reasons by paragraph, or by transcript page and line.',
      reason: `The judge’s reasons are in the record: ${inRecord.name}.`
    };
  }

  if (ordered) {
    return {
      id: 'reasons',
      kind: 'appeal',
      number: 6,
      title: 'The judge’s reasons',
      ask: 'Are the judge’s reasons in the record, so the grounds can be tied to what the judge actually said?',
      rating: 'Arguable',
      basis,
      gap: 'Neither the judgment nor the transcript is in the record. The transcript has been ordered.',
      next: 'Add the transcript to the record as soon as it arrives, and the judgment if it is not there.',
      reason: 'The transcript has been ordered, but neither the judgment nor the transcript is in the record yet.'
    };
  }

  return {
    id: 'reasons',
    kind: 'appeal',
    number: 6,
    title: 'The judge’s reasons',
    ask: 'Are the judge’s reasons in the record, so the grounds can be tied to what the judge actually said?',
    rating: 'Weak',
    basis,
    gap: 'Neither the judgment nor the transcript is in the record, and the transcript has not been ordered.',
    next: 'Order the transcript and add the judgment to the record.',
    reason: 'Neither the judgment nor the transcript is in the record.'
  };
}

function orderSoughtIssue(appeal) {
  const written = String(appeal.order_sought || '').trim();

  return {
    id: 'order_sought',
    kind: 'appeal',
    number: 7,
    title: 'The order sought',
    ask: 'Exactly what order is asked of the appeal court?',
    rating: written ? 'Strong' : 'Weak',
    basis: [written ? `Order sought: ${written.slice(0, 200)}` : 'No order is written down.'],
    gap: written ? 'The order sought is written down.' : 'No order sought has been written down.',
    next: written
      ? 'Keep the order sought in the words used in the appellant’s notice.'
      : 'Write the order sought: allow the appeal, set aside or vary the decision, remit, or whatever is asked.',
    reason: written ? 'The order sought is written down.' : 'No order sought has been written down.'
  };
}

// The seven issues an appeal is rated on.
export function buildAppealIssues({ route = 'First appeal', appeal = {}, record = {}, extracts = [] } = {}) {
  const details = { ...emptyAppeal(), ...(appeal || {}) };
  const grounds = groundsIssue(details, extracts);

  return [
    decisionIssue(details, record),
    timeLimitIssue(details),
    permissionIssue(details, route, (details.grounds || []).map((ground) => rateGround(ground, extracts))),
    grounds,
    newEvidenceIssue(details),
    reasonsIssue(details, record),
    orderSoughtIssue(details)
  ];
}

// The issues rated for this matter's route. The seven gateway issues are for
// Set aside / vary only.
export function buildRouteIssues({ route = '', appeal = {}, record = {}, extracts = [], promptness = null } = {}) {
  const chosen = normaliseRoute(route);
  if (chosen === 'Set aside / vary') {
    return buildGateway({ record, extracts, promptness, route: chosen });
  }
  if (isAppealRoute(chosen)) {
    return buildAppealIssues({ route: chosen, appeal, record, extracts });
  }
  return [];
}