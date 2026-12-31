// The ten steps of the guided flow. Plain definitions only: no AI, no database calls.
// A question that does not apply to the answers so far is skipped, never guessed.

export const STEP_COUNT = 10;

const DECISION_EVENTS = ['An order was made', 'A judgment was given', 'An application was refused'];

export function valueOf(answers, qid) {
  const entry = answers?.[qid];
  if (!entry || entry.unsure) return '';
  return entry.value === undefined || entry.value === null ? '' : String(entry.value);
}

export function isUnsure(answers, qid) {
  return Boolean(answers?.[qid]?.unsure);
}

export function answered(answers, question) {
  const entry = answers?.[question.id];
  if (!entry) return false;
  if (entry.unsure) return true;
  return entry.value !== '' && entry.value !== undefined && entry.value !== null;
}

export function hasDecision(answers) {
  return DECISION_EVENTS.includes(valueOf(answers, 'events.what'));
}

export function isAppealGoal(answers) {
  return valueOf(answers, 'wanted.goal') === 'Appeal';
}

export function isNewDispute(answers) {
  return valueOf(answers, 'events.what') === 'A new dispute (nothing filed yet)';
}

export function isExtendedRestraintAnswer(answers) {
  const value = valueOf(answers, 'restrictions.cro');
  return value === 'Extended civil restraint order' || value === 'General civil restraint order';
}

export const STEPS = [
  {
    id: 'matter',
    number: 1,
    title: 'Who and where',
    intro: 'We have filled in what the matter record already tells us. Tap Correct if it is right, or Change if it is not.',
    questions: [
      {
        id: 'matter.side',
        label: 'Who are we in this case?',
        type: 'choice',
        options: ['Claimant', 'Defendant', 'Appellant', 'Respondent', 'Applicant'],
      },
      {
        id: 'matter.other',
        label: 'Who is the other side?',
        type: 'text',
        placeholder: 'Name of the person or company',
      },
      {
        id: 'matter.court',
        label: 'Which court is dealing with it?',
        type: 'choice',
        options: ['High Court', 'County Court', 'Court of Appeal', 'Family Court', 'Tribunal', 'Magistrates or Crown Court'],
      },
      {
        id: 'matter.claim',
        label: 'What is the claim or case number?',
        type: 'text',
        placeholder: 'As printed on the order or claim form',
      },
      {
        id: 'matter.stage',
        label: 'What stage is the case at?',
        type: 'choice',
        options: [
          'Nothing filed yet',
          'A claim has been issued',
          'Waiting for a hearing',
          'After a hearing',
          'After a judgment or order',
          'On appeal',
        ],
      },
    ],
  },
  {
    id: 'events',
    number: 2,
    title: 'Which order',
    intro: 'Every order and judgment on the matter is listed. You choose the one being challenged now. Nothing is chosen for you.',
    custom: true,
    questions: [
      {
        id: 'events.what',
        label: 'What happened most recently?',
        type: 'choice',
        options: [
          'A claim was issued',
          'An order was made',
          'A judgment was given',
          'An application was refused',
          'A new dispute (nothing filed yet)',
        ],
      },
      {
        id: 'events.detail',
        label: 'Anything else we should know?',
        type: 'text',
        optional: true,
        multiline: true,
        placeholder: 'In your own words',
      },
    ],
  },
  {
    id: 'dates',
    number: 3,
    title: 'Urgent dates',
    intro: 'The deadline runs from the Target Order. The judgment date is a separate field and is kept apart from it.',
    questions: [
      {
        id: 'dates.judgment',
        label: 'What date is on the judgment?',
        type: 'date',
        applies: hasDecision,
      },
      {
        id: 'dates.served',
        label: 'What date was it served on us?',
        type: 'date',
        applies: hasDecision,
      },
      {
        id: 'dates.deadline',
        label: 'Does the order give a deadline?',
        type: 'date',
        optional: true,
        applies: hasDecision,
      },
      {
        id: 'dates.hearing',
        label: 'What date was the hearing?',
        type: 'date',
        applies: hasDecision,
      },
      {
        id: 'dates.had_hearing',
        label: 'Was there a hearing?',
        type: 'yesno',
        applies: hasDecision,
      },
      {
        id: 'dates.notice',
        label: 'Did we get notice of the hearing?',
        type: 'yesno',
        applies: hasDecision,
      },
      {
        id: 'dates.known_deadline',
        label: 'Is there a deadline you know about?',
        type: 'date',
        optional: true,
        applies: isNewDispute,
      },
    ],
  },
  {
    id: 'restrictions',
    number: 4,
    title: 'Restrictions',
    intro: 'Some restrictions mean permission is needed before anything can be filed.',
    questions: [
      {
        id: 'restrictions.cro',
        label: 'Is there a civil restraint order against us?',
        type: 'choice',
        options: [
          'No',
          'Limited civil restraint order',
          'Extended civil restraint order',
          'General civil restraint order',
        ],
      },
      {
        id: 'restrictions.path',
        label: 'What do you want to do about the restraint order?',
        hint: 'Appealing the restraint order and asking permission for a new claim are different applications, with different permission rules.',
        type: 'choice',
        options: ['Appeal the restraint order', 'Make a new claim or application', 'Both'],
        applies: (answers) => isExtendedRestraintAnswer(answers),
      },
      {
        id: 'restrictions.twm',
        label: 'Has a judge said the case is totally without merit?',
        type: 'yesno',
        applies: hasDecision,
      },
      {
        id: 'restrictions.costs',
        label: 'Are any costs orders unpaid?',
        type: 'yesno',
        applies: hasDecision,
      },
    ],
  },
  {
    id: 'wanted',
    number: 5,
    title: 'What we want',
    intro: 'This sets the route the rest of the flow argues.',
    questions: [
      {
        id: 'wanted.goal',
        label: 'What do we want to do?',
        type: 'choice',
        options: [
          'Set aside or vary an order',
          'Appeal',
          'Start a new claim',
          'Defend a claim',
          'Settle',
          'Make a complaint',
        ],
      },
      {
        id: 'wanted.more',
        label: 'What result would you like?',
        type: 'text',
        optional: true,
        multiline: true,
        placeholder: 'In your own words',
      },
    ],
  },
  { id: 'documents', number: 6, title: 'Documents', custom: true },
  { id: 'points', number: 7, title: 'Facts and points', custom: true },
  { id: 'history', number: 8, title: 'History', custom: true },
  { id: 'law', number: 9, title: 'Law', custom: true },
  { id: 'solution', number: 10, title: 'Solution', custom: true },
];

export function stepById(id) {
  return STEPS.find((step) => step.id === id) || STEPS[0];
}

export function questionsFor(step, answers) {
  return (step.questions || []).filter((question) => !question.applies || question.applies(answers));
}

export const DOC_CHECKLIST = [
  { id: 'Judgments', label: 'The judgment' },
  { id: 'Orders', label: 'The order' },
  { id: 'Application notices', label: 'Our application (N244)' },
  { id: 'Witness statements', label: 'Witness statements' },
  { id: 'Exhibits', label: 'Exhibits' },
  { id: 'Transcripts', label: 'Transcript of the hearing' },
  { id: 'Skeleton arguments', label: 'Skeleton arguments' },
  { id: 'Correspondence', label: 'Letters and emails' },
];

export const DOC_STATES = ['Have', 'Missing', 'Can get'];

export const KEY_DOCUMENTS = ['Judgments', 'Orders', 'Witness statements'];