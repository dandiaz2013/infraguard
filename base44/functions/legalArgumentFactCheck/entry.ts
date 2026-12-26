import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// The fact check returns a list of problems only. It never rewrites the argument: the
// lawyer decides what to change. It works from the material supplied and nothing else:
// no internet, no memory of cases. Every passage it returns is checked against the
// argument here, in code, and dropped unless it appears word for word.

const TYPES = ['fact not supported', 'contradicts a document', 'law with no checked extract', 'logic'];

const PROBLEMS_SCHEMA = {
  type: 'object',
  properties: {
    problems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          passage: { type: 'string' },
          problem: { type: 'string' },
          type: { type: 'string' },
          source_document: { type: 'string' },
          source_paragraph: { type: 'string' },
          fix: { type: 'string' },
        },
        required: ['passage', 'problem', 'type'],
      },
    },
  },
  required: ['problems'],
};

function text(value: unknown, limit = 20000): string {
  return typeof value === 'string' ? value.slice(0, limit).trim() : '';
}

function list(value: unknown, limit: number): Record<string, any>[] {
  return Array.isArray(value) ? value.slice(0, limit) : [];
}

// For comparing a passage with the argument: the same words, ignoring case, spacing,
// curly quotes and dashes.
function norm(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function documentBlock(documents: Record<string, any>[]): string {
  if (documents.length === 0) return 'NO CASE FILE DOCUMENT WAS SUPPLIED.';
  return documents
    .map((doc, index) =>
      [
        `### DOCUMENT ${index + 1}: ${doc.name || 'untitled'}${doc.category ? ` (${doc.category})` : ''}`,
        `EXACT TEXT:\n${text(doc.text, 12000) || 'no text stored'}`,
      ].join('\n')
    )
    .join('\n\n');
}

function extractBlock(extracts: Record<string, any>[]): string {
  if (extracts.length === 0) return 'NO STORED EXTRACT WAS SUPPLIED.';
  return extracts
    .map(
      (extract) =>
        `- ${extract.case_name || 'unnamed authority'} ${extract.citation || ''}, paragraph ${
          extract.paragraph_ref || 'not recorded'
        }${extract.status ? ` (${extract.status})` : ''}: "${text(extract.text, 2000)}"`
    )
    .join('\n');
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const argument = text(body.argument, 120000);
    const factPattern = text(body.factPattern, 20000);
    if (!argument) return Response.json({ error: 'argument is required' }, { status: 400 });

    const documents = list(body.documents, 20);
    const extracts = list(body.extracts, 40);

    const prompt = `You are a UK legal checker. Read the argument below against the material supplied and list every problem you find. You are not allowed to rewrite the argument.

## THE ARGUMENT — the text being checked
${argument}

## THE FACT PATTERN ENTERED BY THE LAWYER
${factPattern || 'none entered'}

## THE CASE FILE DOCUMENTS — the record
${documentBlock(documents)}

## THE STORED AUTHORITY EXTRACTS — the only source for what a case says
${extractBlock(extracts)}

## The four problem types
- "fact not supported": a fact, date, sum, name or document in the argument that the material supplied does not support.
- "contradicts a document": the argument says something that a case file document contradicts.
- "law with no checked extract": a legal principle, rule or case stated without a stored extract that supports it.
- "logic": a conclusion that does not follow from the material, or an inconsistency inside the argument.

## Rules
1. Return the list of problems only. Never rewrite, correct or return the argument itself, and never supply replacement wording for a passage.
2. "passage" must be copied word for word from THE ARGUMENT: one complete sentence or phrase, exactly as it appears there, with the same words and the same punctuation. Never paraphrase it and never merge two places into one passage.
3. "problem" says in one or two sentences what is wrong with that passage.
4. "type" must be exactly one of: ${TYPES.join(', ')}.
5. "source_document" is the name of the case file document the problem is measured against, or "" when no document is involved. "source_paragraph" is its paragraph, page or line reference, or "".
6. "fix" says in one sentence what the lawyer must check, add or take out.
7. One problem per entry. Never invent a problem, and never report the same passage twice.
8. Use only the material above. No internet, no outside knowledge, and never describe a case from memory.
9. If there is no problem, return an empty list.`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: false,
      response_json_schema: PROBLEMS_SCHEMA,
    });

    const argumentText = norm(argument);

    // A problem survives only if its passage is word for word in the argument.
    const problems = list(result?.problems, 60)
      .map((problem) => {
        const passage = text(problem.passage, 2000);
        const type = TYPES.includes(String(problem.type || '').trim().toLowerCase())
          ? String(problem.type).trim().toLowerCase()
          : 'logic';
        return {
          passage,
          problem: text(problem.problem, 2000),
          type,
          source_document: text(problem.source_document, 300),
          source_paragraph: text(problem.source_paragraph, 200),
          fix: text(problem.fix, 2000),
        };
      })
      .filter((problem) => problem.passage && problem.problem && argumentText.includes(norm(problem.passage)));

    return Response.json({ problems });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});