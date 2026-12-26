// What an appeal is rated against. A first appeal is rated on the decision, the 21 day
// deadline, permission, each ground, the paragraph attacked, the outcome, new evidence,
// the transcript and the order sought. A second appeal is rated on the CPR 52.7 test.
// Deterministic: every line comes from a verified record paragraph or a stored extract.
import { findAnswer, storedExtractFor } from '@/lib/evidence';
import { buildGateway, gapFor, line, rate } from '@/lib/gateway';
import { daysBetween } from '@/lib/documentDate';
import { normaliseRoute } from '@/lib/matterRoute';

export const TIME_TO_APPEAL_DAYS = 21;

const OUR_SIDE = ['Our side'];
const COURT = ['Court'];
const THEM = ['Other party', 'Court'];

const FIRST_APPEAL = [
  {
    id: 'decision',
    title: 'The decision appealed and its date',
    ask: 'Which decision is appealed, by which court and judge, and on what date?',
    ours: { terms: ['appeal', 'decision', 'order of'], roles: OUR_SIDE, minHits: 1 },
    theirs: {
      terms: ['decision', 'order', 'judgment'],
      roles: COURT,
      categories: ['Judgments', 'Orders'],
      minHits: 1
    },
    extract: /decision|appeal/i,
    next: 'Add the judgment or order appealed, with its date, to the case file.',
    nextFound: 'Give the decision its date and the judge who made it in the grounds.'
  },
  {
    id: 'permission',
    title: 'Permission to appeal (CPR 52.6)',
    ask: 'Was permission given by the lower court, or is permission sought from the appeal court?',
    ours: {
      terms: ['permission to appeal', 'permission', 'appellant’s notice', "appellant's notice"],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: {
      terms: ['permission to appeal', 'refused permission', 'permission refused'],
      roles: THEM,
      minHits: 1
    },
    extract: /permission to appeal|CPR 52\.6/i,
    next: 'State in the appellant’s notice whether permission was given below or is sought, and add the order that refused it.',
    nextFound: 'Tie the permission point to that paragraph and say whether the court below gave or refused it.'
  },
  {
    id: 'grounds',
    title: 'Each ground: wrong, or a serious procedural irregularity (CPR 52.21(3))',
    ask: 'Is each ground that the decision was wrong, or that there was a serious procedural irregularity?',
    ours: {
      terms: ['wrong', 'error of law', 'procedural irregularity', 'misapplied', 'should have'],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: {
      terms: ['found', 'concluded', 'was entitled', 'no error', 'correct'],
      roles: COURT,
      categories: ['Judgments', 'Orders'],
      minHits: 1
    },
    extract: /wrong|serious procedural irregularity|CPR 52\.21/i,
    next: 'Set out each ground and label it wrong, or a serious procedural irregularity.',
    nextFound: 'Number the grounds and label each one wrong, or a serious procedural irregularity.'
  },
  {
    id: 'paragraph',
    title: 'The paragraph of the judgment attacked',
    ask: 'Which paragraph of the judgment is attacked, and what does it say?',
    ours: { terms: ['paragraph', 'para', 'error', 'wrong'], roles: OUR_SIDE, minHits: 1 },
    theirs: {
      terms: ['paragraph', 'held', 'concluded'],
      roles: COURT,
      categories: ['Judgments', 'Orders'],
      minHits: 1
    },
    extract: /paragraph|ground of appeal/i,
    next: 'Give the paragraph number of the judgment attacked, quoted from the judgment.',
    nextFound: 'Quote that paragraph exactly, with its number.'
  },
  {
    id: 'outcome',
    title: 'Would the appeal change the outcome',
    ask: 'Would the outcome have been different if the error had not been made?',
    ours: {
      terms: ['outcome', 'would have', 'different', 'material', 'succeeded'],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: {
      terms: ['would have made no difference', 'no difference', 'inevitable', 'same result'],
      roles: THEM,
      minHits: 1
    },
    extract: /real prospect|outcome|would have/i,
    next: 'Show from the judgment why the result would have been different.',
    nextFound: 'Tie the outcome point to that paragraph.'
  },
  {
    id: 'evidence',
    title: 'New evidence',
    ask: 'Is new evidence relied on, and why was it not before the lower court?',
    ours: {
      terms: ['new evidence', 'fresh evidence', 'further evidence', 'did not have', 'Ladd'],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: {
      terms: ['new evidence', 'fresh evidence', 'could have', 'should have been'],
      roles: THEM,
      minHits: 1
    },
    extract: /new evidence|fresh evidence|Ladd v Marshall/i,
    next: 'State whether new evidence is relied on, and if so why it was not before the lower court.',
    nextFound: 'Say why that evidence was not before the lower court and what it shows.'
  },
  {
    id: 'transcript',
    title: 'The transcript',
    ask: 'Is there a transcript, or an approved note, of the hearing below?',
    ours: {
      terms: ['transcript', 'note of', 'recording', 'approved note', 'judge’s note', "judge's note"],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: {
      terms: ['transcript', 'note', 'recording'],
      roles: COURT,
      categories: ['Transcripts'],
      minHits: 1
    },
    extract: /transcript|note of the hearing/i,
    next: 'Add the transcript, or the approved note, of the hearing below.',
    nextFound: 'Cite the transcript by its printed page and line numbers.'
  },
  {
    id: 'order',
    title: 'The order sought',
    ask: 'Exactly what order is asked of the appeal court?',
    ours: {
      terms: ['allow the appeal', 'set aside the decision', 'remit', 'order sought', 'seek'],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: { terms: ['oppose', 'resist', 'dismiss the appeal'], roles: ['Other party'], minHits: 1 },
    extract: /relief|allow the appeal|remit/i,
    next: 'Add the part of the appellant’s notice that states the order sought.',
    nextFound: 'State the order sought in the words of that paragraph.'
  }
];

const SECOND_APPEAL = [
  {
    id: 'decision',
    title: 'The decision appealed and the first appeal',
    ask: 'Which decision is appealed, and what did the first appeal court decide?',
    ours: {
      terms: ['first appeal', 'refused permission', 'appeal dismissed', 'second appeal'],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: {
      terms: ['refused', 'dismissed the appeal', 'permission to appeal'],
      roles: COURT,
      categories: ['Judgments', 'Orders'],
      minHits: 1
    },
    extract: /second appeal|CPR 52\.7|first appeal/i,
    next: 'Add the decision appealed and the order that refused the first appeal.',
    nextFound: 'Set out the decision and the refusal of the first appeal, with their dates.'
  },
  {
    id: 'principle',
    title: 'An important point of principle or practice (CPR 52.7(2)(a))',
    ask: 'Does the appeal raise an important point of principle or practice?',
    ours: {
      terms: ['point of principle', 'principle or practice', 'important point'],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: {
      terms: ['point of principle', 'principle or practice', 'important'],
      roles: THEM,
      minHits: 1
    },
    extract: /principle or practice|CPR 52\.7/i,
    next: 'State the point of principle or practice and why it is important, or accept that this limb is not met.',
    nextFound: 'Tie the point of principle to that paragraph.'
  },
  {
    id: 'compelling',
    title: 'Some other compelling reason (CPR 52.7(2)(b))',
    ask: 'Is there some other compelling reason for the appeal to be heard?',
    ours: {
      terms: ['compelling reason', 'other compelling', 'compelling'],
      roles: OUR_SIDE,
      minHits: 1
    },
    theirs: {
      terms: ['compelling reason', 'no compelling', 'not compelling'],
      roles: THEM,
      minHits: 1
    },
    extract: /compelling reason|CPR 52\.7/i,
    next: 'State the other compelling reason relied on, or accept that this limb is not met.',
    nextFound: 'Tie the compelling reason to that paragraph.'
  }
];

function buildFromSpecs(specs, record, extracts) {
  return specs.map((spec, index) => {
    const ours = line(findAnswer(record, spec.ours));
    const theirs = line(findAnswer(record, spec.theirs));
    const ext = storedExtractFor(extracts, spec.extract);
    return {
      id: spec.id,
      number: index + 1,
      title: spec.title,
      ask: spec.ask,
      ours,
      theirs,
      gap: gapFor(ours, theirs),
      next: ours ? spec.nextFound : spec.next,
      authority: ext,
      ...rate(ours, theirs, ext)
    };
  });
}

// The decision and the appellant's notice, both dated in the record.
function appealDates(record = {}) {
  const documents = record?.documents || [];
  const decision =
    documents
      .filter((doc) => ['Judgments', 'Orders'].includes(doc.category) && doc.doc_date)
      .sort((a, b) => String(b.doc_date).localeCompare(String(a.doc_date)))[0] || null;
  const notice =
    documents.find(
      (doc) =>
        (doc.category === "Appellant's notice" || doc.category === 'Application notices') && doc.doc_date
    ) || null;
  return { decision, notice };
}

// 21 days from the decision, unless the lower court set another period.
function deadlineIssue(record, extracts) {
  const { decision, notice } = appealDates(record);
  const ext = storedExtractFor(extracts, /21 days|time for appealing|CPR 52\.12/i);
  const ours = line(
    findAnswer(record, {
      terms: ['extension of time', 'out of time', 'in time', '21 days'],
      roles: OUR_SIDE,
      minHits: 1
    })
  );
  const theirs = line(
    findAnswer(record, {
      terms: ['out of time', 'extension of time', '21 days'],
      roles: THEM,
      minHits: 1
    })
  );
  const days = decision && notice ? daysBetween(decision.doc_date, notice.doc_date) : null;

  let verdict;
  if (days === null) {
    verdict = {
      rating: 'Weak',
      reason:
        'The record does not show both the date of the decision and the date of the appellant’s notice, so the 21 days cannot be measured.'
    };
  } else if (days <= TIME_TO_APPEAL_DAYS) {
    verdict = {
      rating: 'Arguable',
      reason: `The appellant’s notice is ${days} day${days === 1 ? '' : 's'} after the decision, inside the 21 days.${
        ext ? ' The checked extract sets the rule.' : ' A checked extract of the time limit would make it Strong.'
      }`
    };
  } else {
    verdict = {
      rating: 'Weak',
      reason: `The appellant’s notice is ${days} days after the decision, outside the 21 days: an extension of time is needed, with the reason for the delay.`
    };
  }

  return {
    id: 'deadline',
    number: 2,
    title: 'Deadline: 21 days from the decision',
    ask: 'Was the appellant’s notice filed within 21 days of the decision, unless the lower court set another period?',
    ours,
    theirs,
    measured: days,
    gap:
      days === null
        ? 'The decision and the appellant’s notice are not both dated in the record.'
        : days <= TIME_TO_APPEAL_DAYS
          ? `The notice is ${days} day${days === 1 ? '' : 's'} after the decision, inside the 21 days.`
          : `The notice is ${days} days after the decision, outside the 21 days.`,
    next:
      days === null
        ? 'Confirm the date of the decision and the date of the appellant’s notice.'
        : days <= TIME_TO_APPEAL_DAYS
          ? 'Keep both dates in the grounds so the court can see the appeal is in time.'
          : 'Apply for an extension of time and explain the delay.',
    authority: ext,
    ...verdict
  };
}

export function buildAppealIssues({ route = 'First appeal', record = {}, extracts = [] } = {}) {
  const chosen = normaliseRoute(route);
  if (chosen === 'First appeal') {
    const [decision, ...rest] = buildFromSpecs(FIRST_APPEAL, record, extracts);
    const deadline = deadlineIssue(record, extracts);
    const others = rest.map((issue, index) => ({ ...issue, number: index + 3 }));
    return [decision, deadline, ...others];
  }
  if (chosen === 'Second appeal') return buildFromSpecs(SECOND_APPEAL, record, extracts);
  return [];
}

// The issues rated for this matter's route. The seven gateway issues are for
// Set aside / vary only.
export function buildRouteIssues({ route = '', record = {}, extracts = [], promptness = null } = {}) {
  const chosen = normaliseRoute(route);
  if (chosen === 'Set aside / vary') {
    return buildGateway({ record, extracts, promptness, route: chosen });
  }
  return buildAppealIssues({ route: chosen, record, extracts });
}