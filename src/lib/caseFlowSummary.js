// The full case summary, made in the browser from what is already stored. No AI and no
// backend call.

import { KEY_DOCUMENTS, STEPS, questionsFor, valueOf } from '@/lib/caseflowSteps';
import { STALE, daysLeftText, formatDate, latestResult, needList } from '@/lib/caseflow';

const SAFETY =
  'Draft for review. Check every authority against the official judgment before filing. Not legal advice.';

function fileSafe(name) {
  return (
    String(name || 'case')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'case'
  );
}

export function buildCaseFlowReport({
  matter,
  flow,
  points,
  authorities,
  rating,
  deadline,
  documents,
  targetOrderRecord = null,
  orders = [],
}) {
  const blocks = [];
  const push = (type, text) => {
    if (text) blocks.push({ type, text: String(text) });
  };
  const answers = flow?.answers || {};

  push('title', `Run my case: ${matter?.matter_name || 'matter'}`);
  if (matter?.client_name) push('small', `Client: ${matter.client_name}${matter.matter_reference ? ` · ${matter.matter_reference}` : ''}`);
  push('small', SAFETY);

  push('h1', 'Target order');
  if (targetOrderRecord) {
    push('p', [targetOrderRecord.judge, formatDate(targetOrderRecord.order_date), targetOrderRecord.court].filter(Boolean).join(', '));
    if (targetOrderRecord.result) push('p', targetOrderRecord.result);
    if (targetOrderRecord.appeal_number || targetOrderRecord.permission_status) {
      push(
        'p',
        `Appeal pending: ${[targetOrderRecord.appeal_number, targetOrderRecord.permission_status].filter(Boolean).join(' · ')}`
      );
    }
  } else {
    push('p', 'No target order has been chosen. Nothing is assumed.');
  }
  const background = orders.filter((order) => order.status !== 'Target');
  if (background.length) {
    push('h2', 'Background orders (history only)');
    background.forEach((order) =>
      push(
        'p',
        `${[order.judge, formatDate(order.order_date), order.status].filter(Boolean).join(', ')}${order.result ? `: ${order.result}` : ''}`
      )
    );
  }

  push('h1', 'Rating');
  push('h2', rating.rating);
  push('small', 'Set by the weakest issue. It shows how prepared the case is, not whether it will win.');
  rating.reasons.forEach((reason) => push('p', reason.text));

  push('h1', 'Deadline');
  if (deadline?.deadline) {
    push('p', `${formatDate(deadline.deadline)} · ${daysLeftText(deadline)}${deadline.source ? ` · ${deadline.source}` : ''}`);
  } else {
    push('p', 'No deadline recorded. Check the order. We do not guess a deadline.');
  }

  push('h1', 'Answers');
  STEPS.forEach((step) => {
    const rows = questionsFor(step, answers)
      .map((question) => {
        const entry = answers[question.id];
        if (!entry) return null;
        const value = entry.unsure ? 'Not sure' : String(entry.value || entry.notes || '');
        if (!value) return null;
        return `${question.label}: ${value}${entry.source && entry.source !== 'You' ? ` (from ${entry.source})` : ''}`;
      })
      .filter(Boolean);
    if (!rows.length) return;
    push('h2', `${step.number}. ${step.title}`);
    rows.forEach((row) => push('p', row));
  });

  push('h1', 'Points');
  const ordered = [
    ...points.filter((point) => point.status === 'Kept'),
    ...points.filter((point) => point.status === 'Open'),
    ...points.filter((point) => point.status === 'Dismissed'),
  ];
  if (!ordered.length) push('p', 'No points are recorded.');
  ordered.forEach((point, index) => {
    push('h2', `${index + 1}. ${point.title}`);
    push('small', [point.status, point.source === 'Manual' ? 'Added by me' : 'Found by AI', point.point_type].filter(Boolean).join(' · '));
    if (point.paragraph_ref) push('p', `Paragraph: ${point.paragraph_ref}`);
    if (point.exact_quote) push('quote', `"${point.exact_quote}"`);
    if (point.what_is_wrong) push('p', `What is wrong: ${point.what_is_wrong}`);
    if (point.why_it_matters) push('p', `Why it matters: ${point.why_it_matters}`);
    const decided = valueOf(answers, `history.decided.${point.id}`);
    if (decided) push('p', `Already decided by a judge: ${decided}`);
  });

  push('h1', 'Authorities');
  if (!authorities.length) push('p', 'No authority has been found yet.');
  authorities.forEach((authority) => {
    push('p', `${authority.point_title}: ${authority.name} ${authority.citation} — ${authority.check_status || 'Added by me - not checked'}${authority.use ? ` · user chose ${authority.use}` : ''}`);
    push('small', 'Check whether it has been overruled or appealed.');
  });

  const solution = latestResult(flow?.ai_results, 'solution');
  push('h1', 'Solution');
  if (!solution) {
    push('p', 'The solution has not been built yet.');
  } else {
    if (solution.stale) push('small', `${STALE}: an answer changed after this was built. Nothing is re-run automatically.`);
    if (solution.data?.route) push('h2', `Route: ${solution.data.route}`);
    if (solution.data?.route_reason) push('p', solution.data.route_reason);
    if (solution.data?.legal_test) {
      push('h2', 'Legal test');
      push('p', solution.data.legal_test);
    }
    (solution.data?.evidence_gaps || []).forEach((line) => push('p', `Evidence gap: ${line}`));
    (solution.data?.their_best_points || []).forEach((line) => push('p', `Their best point: ${line}`));
    (solution.data?.our_answers || []).forEach((line) => push('p', `Our answer: ${line}`));
    (solution.data?.next_actions || []).forEach((line, index) => push('p', `Next action ${index + 1}: ${line}`));
    (solution.data?.documents_to_draft || []).forEach((line) => push('p', `Document to draft: ${line}`));

    push('h2', 'My points, answered');
    if (!(solution.data?.point_answers || []).length) push('p', 'No point was answered.');
    (solution.data?.point_answers || []).forEach((answer) => {
      push('p', `${answer.point_title}: ${answer.verdict}`);
      if (answer.why) push('p', answer.why);
      if (answer.authority) push('small', `Authority: ${answer.authority}`);
      if (answer.evidence_needed) push('small', `Evidence needed: ${answer.evidence_needed}`);
    });
    if (solution.data?.checks?.failures?.length) {
      push('h2', 'Checks still open');
      solution.data.checks.failures.forEach((line) => push('p', line));
    }
  }

  const corrections = flow?.corrections || [];
  if (corrections.length) {
    push('h1', 'What I wrote');
    corrections.forEach((correction) =>
      push(
        'p',
        `${correction.kind}${correction.target_text ? ` (“${correction.target_text}”)` : ''}: ${correction.text || 'marked as correct'}`
      )
    );
  }

  const ownFacts = flow?.own_facts || [];
  if (ownFacts.length) {
    push('h1', 'Facts written by me');
    ownFacts.forEach((fact) => push('p', fact.text));
  }

  push('h1', 'Documents');
  KEY_DOCUMENTS.forEach((category) => {
    const entry = answers[`docs.${category}`];
    push('p', `${category}: ${entry?.unsure ? 'Not sure' : entry?.value || 'Not answered'}`);
  });
  if (documents?.length) {
    push('small', documents.map((document) => document.file_name).join(' · '));
  }

  const need = needList(answers);
  push('h1', 'Need from you');
  if (!need.length) push('p', 'Nothing is outstanding.');
  need.forEach((item) => push('p', `${item.label} (step ${item.step})`));

  return {
    blocks,
    title: `Run my case - ${matter?.matter_name || 'matter'}`,
    fileBase: fileSafe(`run-my-case-${matter?.matter_name || 'matter'}`),
  };
}

function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadCaseFlowWord(report) {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx');

  const children = report.blocks.map((block) => {
    if (block.type === 'title') return new Paragraph({ text: block.text, heading: HeadingLevel.TITLE });
    if (block.type === 'h1') return new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_1 });
    if (block.type === 'h2') return new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_2 });
    if (block.type === 'small') return new Paragraph({ children: [new TextRun({ text: block.text, size: 18, color: '555555' })] });
    if (block.type === 'quote') {
      return new Paragraph({ children: [new TextRun({ text: block.text, italics: true })], indent: { left: 400 } });
    }
    return new Paragraph({ children: [new TextRun({ text: block.text })] });
  });

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, `${report.fileBase}.docx`);
}