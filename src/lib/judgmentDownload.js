// Word and PDF, made in the browser. No AI and no backend call: the report is built from
// what is already stored, then written out with docx or jsPDF.

const SAFETY = 'Draft for review. Check every authority against the official judgment before filing. Not legal advice.';

function fileSafe(name) {
  return String(name || 'judgment').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'judgment';
}

function sourceLabel(point) {
  return point.source === 'Manual' ? 'Added by me' : 'Found by AI';
}

function applicationTitle(applications, id) {
  const found = applications.find((application) => application.id === id);
  return found ? found.title : 'Application removed';
}

export function buildReport({ matter, document, points, applications, includeDismissed, scope }) {
  const blocks = [];
  const push = (type, text) => {
    if (text) blocks.push({ type, text: String(text) });
  };

  const kept = points.filter((point) => point.status === 'Kept');
  const open = points.filter((point) => point.status === 'Open');
  const dismissed = points.filter((point) => point.status === 'Dismissed');
  const ordered = [...kept, ...open, ...(includeDismissed ? dismissed : [])];

  push('title', scope === 'matter' ? `Points across the matter: ${matter?.matter_name || ''}` : `Points in ${document?.file_name || 'judgment'}`);
  if (matter?.matter_name) push('small', `Matter: ${matter.matter_name}${matter.client_name ? ` · Client: ${matter.client_name}` : ''}`);
  if (document?.file_name && scope === 'matter') push('small', 'All judgments in the matter are included.');
  if (document?.file_name && scope === 'judgment') {
    push('small', `Judgment: ${document.file_name}${document.confirmed_date ? ` · Date confirmed: ${document.confirmed_date}` : ' · Date not confirmed'}`);
  }
  push('small', SAFETY);

  push('h1', 'Points');
  if (!ordered.length) push('p', 'No points are recorded yet.');

  ordered.forEach((point, index) => {
    push('h2', `${index + 1}. ${point.title}`);
    const meta = [point.status, sourceLabel(point), point.point_type].filter(Boolean).join(' · ');
    push('small', meta);
    if (point.possible_duplicate) push('small', 'Possible duplicate: this paragraph already has a point.');
    if (point.paragraph_ref) push('p', `Paragraph: ${point.paragraph_ref}`);
    if (point.exact_quote) push('quote', `"${point.exact_quote}"`);
    if (point.what_is_wrong) push('p', `What is wrong: ${point.what_is_wrong}`);
    if (point.why_it_matters) push('p', `Why it matters: ${point.why_it_matters}`);
    if (point.dismiss_reason) push('p', `Dismissed because: ${point.dismiss_reason}`);
    if (point.what_is_different) push('p', `What is different now: ${point.what_is_different}`);

    (point.application_links || [])
      .filter((link) => link.state && link.state !== 'Not raised')
      .forEach((link) => {
        push('p', `${applicationTitle(applications, link.application_id)}: ${link.state}${link.paragraph ? ` (paragraph ${link.paragraph})` : ''}`);
      });

    (point.authorities || []).forEach((authority) => {
      push('p', `${authority.lead ? 'Lead case: ' : ''}${authority.name} ${authority.citation} — ${authority.check_status || 'Added by me - not checked'}`);
    });
  });

  if (scope === 'matter') {
    push('h1', 'Applications');
    if (!applications.length) push('p', 'No applications are recorded.');
    applications.forEach((application) => {
      push('h2', application.title);
      push('small', [application.outcome, application.court, application.judge].filter(Boolean).join(' · '));
      if (application.date_made) push('p', `Date made: ${application.date_made}`);
      if (application.decision_date) push('p', `Decision date: ${application.decision_date}`);
      if (application.order_sought) push('p', `Order sought: ${application.order_sought}`);
      if (application.reasons_given) push('p', `Reasons given: ${application.reasons_given}`);
      if (application.totally_without_merit) push('p', 'Found totally without merit.');
    });

    push('h1', 'Points and applications');
    if (!applications.length) {
      push('p', 'No applications to compare against.');
    } else {
      ordered.forEach((point) => {
        const cells = applications.map((application) => {
          const link = (point.application_links || []).find((item) => item.application_id === application.id);
          return `${application.title}: ${link?.state || 'Not raised'}${link?.paragraph ? ` (${link.paragraph})` : ''}`;
        });
        push('p', `${point.title} — ${cells.join(' · ')}`);
      });
    }
  }

  const uncheckedPoints = ordered.filter(
    (point) => point.point_type === 'Not dealt with' || (point.source === 'Manual' && point.exact_quote)
  );
  const uncheckedCases = ordered.flatMap((point) =>
    (point.authorities || [])
      .filter((authority) => (authority.check_status || '') !== 'Found on official source')
      .map((authority) => `${point.title}: ${authority.name} ${authority.citation} — ${authority.check_status || 'Added by me - not checked'}`)
  );

  if (uncheckedPoints.length || uncheckedCases.length) {
    push('h1', 'CHECK BEFORE USE');
    uncheckedPoints.forEach((point) => {
      push('p', `${point.title} — ${point.point_type === 'Not dealt with' ? 'read the judgment to make sure this argument was never dealt with' : 'the quote was added by hand and is not checked against the judgment'}`);
    });
    uncheckedCases.forEach((line) => push('p', line));
  }

  return {
    blocks,
    title: scope === 'matter' ? `Points - ${matter?.matter_name || 'matter'}` : `Points - ${document?.file_name || 'judgment'}`,
    fileBase: scope === 'matter' ? fileSafe(`points-${matter?.matter_name || 'matter'}`) : fileSafe(`points-${document?.file_name || 'judgment'}`),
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

export async function downloadWord(report) {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx');

  const children = report.blocks.map((block) => {
    if (block.type === 'title') return new Paragraph({ text: block.text, heading: HeadingLevel.TITLE });
    if (block.type === 'h1') return new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_1 });
    if (block.type === 'h2') return new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_2 });
    if (block.type === 'h3') return new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_3 });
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

export function downloadPdf(report) {
  return import('jspdf').then(({ jsPDF }) => {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 56;
    const width = pdf.internal.pageSize.getWidth() - margin * 2;
    const bottom = pdf.internal.pageSize.getHeight() - 56;
    let y = 64;

    const style = {
      title: { size: 16, style: 'bold', gap: 10 },
      h1: { size: 13, style: 'bold', gap: 8 },
      h2: { size: 11, style: 'bold', gap: 6 },
      h3: { size: 10, style: 'bold', gap: 5 },
      p: { size: 9.5, style: 'normal', gap: 4 },
      small: { size: 8, style: 'normal', gap: 3 },
      quote: { size: 9.5, style: 'italic', gap: 4 },
    };

    report.blocks.forEach((block) => {
      const current = style[block.type] || style.p;
      pdf.setFont('helvetica', current.style);
      pdf.setFontSize(current.size);
      const indent = block.type === 'quote' ? 18 : 0;
      const lines = pdf.splitTextToSize(block.text, width - indent);
      lines.forEach((line) => {
        if (y > bottom) {
          pdf.addPage();
          y = 64;
        }
        pdf.text(line, margin + indent, y);
        y += current.size + 3;
      });
      y += current.gap;
    });

    pdf.save(`${report.fileBase}.pdf`);
  });
}