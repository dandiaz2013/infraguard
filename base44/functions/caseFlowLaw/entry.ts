import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { COULD_NOT, FOUND, NOT_FOUND, VALIDITY_NOTE, verifyCase } from '../../shared/authorityVerify.ts';

// "Find law" in the guided flow. One AI call with web search, then every case is proved in
// code: the official link is built from the neutral citation, that one page is opened with a
// 15 second timeout, and the citation and both party names are matched. Anything that cannot
// be proved is labelled and never shown as good law.

const MAX_POINTS = 6;
const PER_POINT_FOR = 2;
const PER_POINT_AGAINST = 1;
const MAX_VERIFY = 12;

const CASE_FIELDS = {
  name: { type: 'string' },
  citation: { type: 'string' },
  paragraph_ref: { type: 'string' },
  principle: { type: 'string' },
  fit: { type: 'string' },
  part_of_decision: { type: 'string' },
  quote: { type: 'string' },
};

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          point_id: { type: 'string' },
          for_us: { type: 'array', items: { type: 'object', properties: CASE_FIELDS } },
          against: { type: 'array', items: { type: 'object', properties: CASE_FIELDS } },
        },
      },
    },
  },
};

const NAMED_SCHEMA = {
  type: 'object',
  properties: {
    cases: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          citation: { type: 'string' },
          paragraph_ref: { type: 'string' },
          principle: { type: 'string' },
          overturned: { type: 'boolean' },
          later_case: { type: 'string' },
          later_citation: { type: 'string' },
          note: { type: 'string' },
        },
      },
    },
  },
};

function clean(value: unknown, max = 4000): string {
  return String(value ?? '').slice(0, max).trim();
}

async function verifyAll(items: Record<string, any>[]): Promise<Record<string, any>[]> {
  const results: Record<string, any>[] = [];
  for (let i = 0; i < items.length; i += 6) {
    const batch = items.slice(i, i + 6);
    const settled = await Promise.allSettled(batch.map((item) => verifyCase(item)));
    settled.forEach((outcome, index) => {
      const source = batch[index];
      if (outcome.status === 'fulfilled') {
        results.push(outcome.value);
      } else {
        results.push({ ...source, check_status: COULD_NOT, official_url: '', quote: '', validity_note: VALIDITY_NOTE });
      }
    });
  }
  return results;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const ourSide = clean(body.our_side, 60);
    const court = clean(body.court, 120);
    const goal = clean(body.goal, 120);

    // A case the user named. Precedents is searched in the app first; this is the official
    // site search behind it, and the later appeal is looked for at the same time.
    const namedInput = Array.isArray(body.named_cases) ? body.named_cases.slice(0, 3) : [];
    if (namedInput.length) {
      const list = namedInput
        .map((row: Record<string, any>, index: number) =>
          `${index + 1}. ${clean(typeof row === 'string' ? row : row?.name, 300)}${
            typeof row === 'object' && row?.citation ? ` (${clean(row.citation, 120)})` : ''
          }`
        )
        .join('\n');

      const prompt = `You are identifying cases in a matter in England and Wales.

Find each case below. Give its name exactly and its neutral citation exactly. Then say whether it has been appealed and, if it has, what the later decision was.

Rules:
- Give cases that exist. Never invent a name or a citation. If you cannot identify a case, leave its citation empty.
- Do not give links.
- Do not say whether the case is still good law. Only say whether a later decision overturned, upheld or varied it.
- Set overturned to true only where a later decision overturned or reversed it, and then give that later decision.

CASES:
${list}`;

      const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt,
        add_context_from_internet: true,
        model: 'gemini_3_flash',
        response_json_schema: NAMED_SCHEMA,
      });

      const rows = (Array.isArray(result?.cases) ? result.cases : []).slice(0, 3);
      const toVerify: Record<string, any>[] = [];
      rows.forEach((row: Record<string, any>) => {
        if (clean(row?.citation, 120)) {
          toVerify.push({ name: clean(row.name, 300), citation: clean(row.citation, 120) });
        }
        if (clean(row?.later_citation, 120)) {
          toVerify.push({ name: clean(row.later_case, 300), citation: clean(row.later_citation, 120) });
        }
      });

      const verified = await verifyAll(toVerify.slice(0, 6));
      const byCitation = new Map(verified.map((item) => [clean(item.citation, 120).toLowerCase(), item]));

      // A citation the AI gives can be wrong, and the official page then returns 404. Rather
      // than stop there, ask once more for the correct citation of the cases that failed, and
      // check those in the same way. One extra call, and only when something failed.
      const unresolved = rows.filter((row: Record<string, any>) => {
        const citation = clean(row?.citation, 120);
        if (!citation) return false;
        const item = byCitation.get(citation.toLowerCase());
        return !item || item.check_status === NOT_FOUND || item.check_status === COULD_NOT;
      });

      const corrected = new Map<string, string>();

      if (unresolved.length) {
        const retryPrompt = `You are correcting citations for cases in England and Wales.

These neutral citations did not exist when the official page was opened. Give the correct neutral citation for each case, or leave it empty if you are not sure. Never guess.

${unresolved
  .map(
    (row: Record<string, any>, index: number) =>
      `${index + 1}. ${clean(row?.name, 300)}${
        clean(row?.citation, 120) ? ` (given as ${clean(row.citation, 120)}, which was not found)` : ''
      }`
  )
  .join('\n')}

Rules:
- Give cases that exist. Never invent a name or a citation.
- Do not give links.
- Return one entry per case, in the same order.`;

        const retry = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: retryPrompt,
          add_context_from_internet: true,
          model: 'gemini_3_flash',
          response_json_schema: NAMED_SCHEMA,
        });

        const retryRows = (Array.isArray(retry?.cases) ? retry.cases : []).slice(0, unresolved.length);
        const retryVerified = await verifyAll(
          retryRows
            .filter((row: Record<string, any>) => clean(row?.citation, 120))
            .map((row: Record<string, any>) => ({ name: clean(row.name, 300), citation: clean(row.citation, 120) }))
            .slice(0, 3)
        );
        retryVerified.forEach((item) => byCitation.set(clean(item.citation, 120).toLowerCase(), item));

        unresolved.forEach((row: Record<string, any>, index: number) => {
          const original = clean(row?.citation, 120).toLowerCase();
          const candidate = clean(retryRows[index]?.citation, 120);
          const item = candidate ? byCitation.get(candidate.toLowerCase()) : null;
          if (candidate && item && item.check_status === FOUND && candidate.toLowerCase() !== original) {
            corrected.set(original, candidate);
          }
        });
      }

      const named = rows.map((row: Record<string, any>) => {
        const original = clean(row?.citation, 120);
        const citation = corrected.get(original.toLowerCase()) || original;
        const main = byCitation.get(citation.toLowerCase());
        const later = byCitation.get(clean(row?.later_citation, 120).toLowerCase());
        return {
          name: main?.name || clean(row?.name, 300),
          citation,
          check_status: main?.check_status || COULD_NOT,
          official_url: main?.official_url || '',
          court_level: main?.court_level || 'Court level not confirmed',
          paragraph_ref: clean(row?.paragraph_ref, 60),
          principle: clean(row?.principle, 1200),
          overturned: Boolean(row?.overturned),
          later_case: clean(row?.later_case, 300),
          later_citation: clean(row?.later_citation, 120),
          later_check_status: later?.check_status || (clean(row?.later_citation, 120) ? COULD_NOT : ''),
          later_official_url: later?.official_url || '',
          note: clean(row?.note, 600),
        };
      });

      return Response.json({
        named,
        checked: verified.length,
        found: verified.filter((item) => item.check_status === 'Found on official source').length,
      });
    }

    const points = (Array.isArray(body.points) ? body.points : [])
      .map((point: Record<string, any>) => ({
        id: clean(point?.id, 80),
        title: clean(point?.title, 300),
        what_is_wrong: clean(point?.what_is_wrong, 1200),
        why_it_matters: clean(point?.why_it_matters, 1200),
        already_decided: clean(point?.already_decided, 20),
      }))
      .filter((point: Record<string, any>) => point.id && point.title)
      .slice(0, MAX_POINTS);

    if (!points.length) return Response.json({ error: 'Keep at least one point first.' }, { status: 400 });

    const prompt = `You are finding the highest authority for points in a case in England and Wales.

Our side: ${ourSide || 'not stated'}
Court: ${court || 'not stated'}
What we want to do: ${goal || 'not stated'}

For each point below, give:
- up to ${PER_POINT_FOR} cases that support our position (stance: supports);
- up to ${PER_POINT_AGAINST} case that goes against us (stance: against). Always look for the case against us. If there is none, leave the list empty.

For every case give:
- the case name exactly, and the neutral citation exactly (for example [2023] EWCA Civ 12);
- the paragraph relied on;
- the principle in one sentence;
- how well it fits the point: High, Medium or Low;
- whether it was part of the decision or a passing comment;
- a short quotation, copied exactly. Only give a quotation if you are sure of the exact words.

Rules:
- Give cases that exist. Never invent a case name, a citation or a quotation.
- Do not give links.
- Do not state whether a case is still good law.
- Return the point_id exactly as given.

POINTS:
${points
  .map(
    (point, index) =>
      `${index + 1}. point_id: ${point.id}\n   Title: ${point.title}\n   What is wrong: ${point.what_is_wrong || 'not stated'}\n   Why it matters: ${point.why_it_matters || 'not stated'}\n   Already decided by a judge: ${point.already_decided || 'not sure'}`
  )
  .join('\n')}`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      response_json_schema: SCHEMA,
    });

    const byPoint = new Map<string, Record<string, any>[]>();
    let budget = MAX_VERIFY;

    for (const raw of Array.isArray(result?.items) ? result.items : []) {
      const pointId = clean(raw?.point_id, 80);
      if (!points.some((point) => point.id === pointId)) continue;
      const list = byPoint.get(pointId) || [];

      const add = (candidate: Record<string, any>, stance: string, limit: number) => {
        const already = list.filter((item) => item.stance === stance).length;
        if (already >= limit || budget <= 0) return;
        const name = clean(candidate?.name, 300);
        const citation = clean(candidate?.citation, 120);
        if (!name || !citation) return;
        if (list.some((item) => clean(item.citation, 120).toLowerCase() === citation.toLowerCase())) return;
        list.push({
          name,
          citation,
          paragraph_ref: clean(candidate?.paragraph_ref, 60),
          principle: clean(candidate?.principle, 1200),
          fit: clean(candidate?.fit, 40),
          part_of_decision: clean(candidate?.part_of_decision, 200),
          quote: clean(candidate?.quote, 2000),
          stance,
          source: 'AI',
        });
        budget -= 1;
      };

      (Array.isArray(raw?.for_us) ? raw.for_us : []).forEach((candidate: Record<string, any>) =>
        add(candidate, 'supports', PER_POINT_FOR)
      );
      (Array.isArray(raw?.against) ? raw.against : []).forEach((candidate: Record<string, any>) =>
        add(candidate, 'against', PER_POINT_AGAINST)
      );

      byPoint.set(pointId, list);
    }

    const all = [...byPoint.values()].flat();
    const verified = await verifyAll(all);
    const verifiedByCitation = new Map(verified.map((item) => [clean(item.citation, 120).toLowerCase(), item]));

    const items = points.map((point) => ({
      point_id: point.id,
      authorities: (byPoint.get(point.id) || [])
        .map((item) => verifiedByCitation.get(clean(item.citation, 120).toLowerCase()))
        .filter(Boolean),
    }));

    return Response.json({
      items,
      checked: verified.length,
      found: verified.filter((item) => item.check_status === 'Found on official source').length,
    });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}