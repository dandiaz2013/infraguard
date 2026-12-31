import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// "Build solution" in the guided flow. One AI call, no web search. It writes the plan from
// the answers, the points and the authorities the user already has. It never gives a
// percentage or a prediction, and it never introduces a case that was not supplied.

const SCHEMA = {
  type: 'object',
  properties: {
    route: { type: 'string' },
    route_reason: { type: 'string' },
    legal_test: { type: 'string' },
    evidence_gaps: { type: 'array', items: { type: 'string' } },
    their_best_points: { type: 'array', items: { type: 'string' } },
    our_answers: { type: 'array', items: { type: 'string' } },
    next_actions: { type: 'array', items: { type: 'string' } },
    documents_to_draft: { type: 'array', items: { type: 'string' } },
  },
};

function clean(value: unknown, max = 4000): string {
  return String(value ?? '').slice(0, max).trim();
}

function lines(value: unknown, max = 8, length = 800): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => clean(item, length)).filter(Boolean).slice(0, max);
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const matterName = clean(body.matter_name, 200);
    const answers = (Array.isArray(body.answers) ? body.answers : [])
      .map((row: Record<string, any>) => `${clean(row?.question, 200)}: ${clean(row?.answer, 600)}`)
      .slice(0, 60);
    const points = (Array.isArray(body.points) ? body.points : []).slice(0, 12);
    const authorities = (Array.isArray(body.authorities) ? body.authorities : []).slice(0, 30);
    const documents = (Array.isArray(body.documents) ? body.documents : []).slice(0, 20);
    const deadline = clean(body.deadline, 200);

    if (!answers.length) return Response.json({ error: 'Answer the steps first.' }, { status: 400 });

    const pointBlock = points.length
      ? points
          .map((point: Record<string, any>, index: number) =>
            `${index + 1}. ${clean(point?.title, 300)}${point?.status ? ` [${clean(point.status, 20)}]` : ''}\n   What is wrong: ${clean(point?.what_is_wrong, 600) || 'not stated'}\n   Why it matters: ${clean(point?.why_it_matters, 600) || 'not stated'}\n   Already decided by a judge: ${clean(point?.already_decided, 20) || 'not sure'}\n   Authority relied on: ${clean(point?.authority, 400) || 'none verified'}`
          )
          .join('\n')
      : 'No point has been kept.';

    const authorityBlock = authorities.length
      ? authorities
          .map(
            (authority: Record<string, any>) =>
              `- ${clean(authority?.name, 200)} ${clean(authority?.citation, 100)} — ${clean(authority?.check_status, 60)}${authority?.paragraph_ref ? `, paragraph ${clean(authority.paragraph_ref, 20)}` : ''}${authority?.stance ? ` (${clean(authority.stance, 20)})` : ''}${authority?.use ? ` — user chose: ${clean(authority.use, 20)}` : ''}`
          )
          .join('\n')
      : 'No authority has been found yet.';

    const prompt = `You are a senior English civil litigation solicitor writing a plan for the client.

Matter: ${matterName || 'not stated'}
Deadline the app has worked out: ${deadline || 'no deadline recorded'}

WHAT THE CLIENT TOLD US:
${answers.join('\n')}

POINTS IN THE CASE:
${pointBlock}

AUTHORITIES (each one has already been checked in code):
${authorityBlock}

DOCUMENTS:
${documents.length ? documents.map((document: Record<string, any>) => `- ${clean(document?.name, 200)}: ${clean(document?.state, 40)}`).join('\n') : '- none listed'}

Write, in plain English:
1. route: the best route to take, in a few words (set aside or vary, first appeal, second appeal, new claim, defence, settlement or complaint).
2. route_reason: why that route, in two or three sentences, referring to the answers.
3. legal_test: the test the court will apply, in a few sentences, using only the authorities supplied. If none is supplied write [NO EXTRACT: legal test not verified].
4. evidence_gaps: up to 6 short lines of evidence that is missing or needs to be obtained.
5. their_best_points: up to 5 short lines of the best points the other side will make.
6. our_answers: up to 5 short lines answering those points.
7. next_actions: exactly 3 short, concrete actions, most urgent first.
8. documents_to_draft: up to 5 documents to prepare.

Rules:
- Never give a percentage, a score, odds or a prediction of winning.
- Never invent a case, a citation, a date, a name or an order. If something is missing write [FACT NEEDED: what is missing].
- Only refer to the authorities listed above. Never introduce another case.
- Do not say a case is still good law.
- Do not imitate a court form or give a statement of truth to sign.`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: SCHEMA,
    });

    return Response.json({
      route: clean(result?.route, 200),
      route_reason: clean(result?.route_reason, 3000),
      legal_test: clean(result?.legal_test, 4000),
      evidence_gaps: lines(result?.evidence_gaps),
      their_best_points: lines(result?.their_best_points, 6),
      our_answers: lines(result?.our_answers, 6),
      next_actions: lines(result?.next_actions, 3),
      documents_to_draft: lines(result?.documents_to_draft, 6),
    });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}