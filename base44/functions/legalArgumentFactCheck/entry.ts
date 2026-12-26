import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// The fact check returns a list of problems only. It never rewrites the argument:
// the lawyer decides what to change.

const PROBLEMS_SCHEMA = {
  type: 'object',
  properties: {
    problems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          problem: { type: 'string' },
          where: { type: 'string' },
          fix: { type: 'string' },
        },
        required: ['problem'],
      },
    },
  },
  required: ['problems'],
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const argument = typeof body.argument === 'string' ? body.argument.trim() : '';
    const factPattern = typeof body.factPattern === 'string' ? body.factPattern : '';
    if (!argument) return Response.json({ error: 'argument is required' }, { status: 400 });

    const prompt = `You are a UK legal fact-checker. Read the argument below against the facts supplied and list every problem you find.

## Generated argument
${argument}

## Original facts
${factPattern}

## What counts as a problem
- a fact that is not in the original facts
- a date, name, sum or document that does not match
- a legal principle stated without a stored extract
- a case described without a stored extract
- a conclusion that does not follow from the facts
- a logical inconsistency

## Rules
1. Return the list of problems only. Never rewrite, correct or return the argument itself.
2. One problem per entry. "where" is the passage or the paragraph number. "fix" says in one sentence what the lawyer must check or supply.
3. If there is no problem, return an empty list. Never invent a problem.
4. Do not describe any case from memory.`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: PROBLEMS_SCHEMA,
    });

    const problems = Array.isArray(result?.problems) ? result.problems : [];
    return Response.json({ problems });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});