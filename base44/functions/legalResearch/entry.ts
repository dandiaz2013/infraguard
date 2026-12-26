import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Legal research. Every case returned is opened at its official link and its name and
// citation are checked against that page before it can be used. Authorities against
// the user's position are returned as well as those for it.

const FOUND = 'Found on official source';
const NOT_FOUND = 'NOT FOUND - do not use';

const AUTHORITY = {
  type: 'object',
  properties: {
    type: { type: 'string' },
    citation: { type: 'string' },
    title: { type: 'string' },
    court: { type: 'string' },
    year: { type: 'string' },
    validity_status: { type: 'string' },
    legal_principle: { type: 'string' },
    relevance: { type: 'string' },
    key_quote: { type: 'string' },
    url: { type: 'string' },
    official_check: { type: 'string' },
  },
};

const RESEARCH_SCHEMA = {
  type: 'object',
  properties: {
    issue_analysis: {
      type: 'object',
      properties: {
        core_issue: { type: 'string' },
        area_of_law: { type: 'string' },
        key_concepts: { type: 'array', items: { type: 'string' } },
      },
    },
    authorities: { type: 'array', items: AUTHORITY },
    authorities_against: { type: 'array', items: AUTHORITY },
    summary: { type: 'string' },
  },
};

const USER_AGENT = 'JurisAI/1.0 (citation check)';

function norm(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// "Smith v Jones [2023] EWCA Civ 12" becomes "2023 ewca civ 12".
function citationNeedle(citation: string): string {
  const match = String(citation || '').match(/\[\s*(\d{4})\s*\]\s*([A-Za-z]+(?:\s+[A-Za-z]+)*)\s+(\d+)/);
  if (match) return norm(`${match[1]} ${match[2]} ${match[3]}`);
  return norm(citation);
}

// The party names, without the citation, that the official page must show.
function namesIn(title: string): string[] {
  const versus = String(title || '').match(/^(.+?)\s+v\.?\s+(.+?)(?:\s*\[|$)/i);
  if (versus) {
    const left = norm(versus[1]).split(' ').filter(Boolean).slice(-1)[0] || '';
    const right = norm(versus[2]).split(' ').filter(Boolean)[0] || '';
    return [left, right].filter((word) => word.length > 2);
  }
  return norm(title).split(' ').filter((word) => word.length > 3).slice(0, 2);
}

async function officialCheck(authority: Record<string, any>): Promise<string> {
  const url = typeof authority.url === 'string' ? authority.url : '';
  if (!/^https?:\/\//i.test(url)) return NOT_FOUND;
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return NOT_FOUND;
    const html = await response.text();
    const plain = norm(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' '));
    const names = namesIn(authority.title);
    const nameOk = names.length > 0 && names.every((word) => plain.includes(word));
    const needle = citationNeedle(authority.citation);
    const citationOk = Boolean(needle) && plain.includes(needle);
    return nameOk && citationOk ? FOUND : NOT_FOUND;
  } catch (_error) {
    return NOT_FOUND;
  }
}

// Only cases are checked against their link; a statute is not a judgment.
async function checkList(list: Record<string, any>[]): Promise<Record<string, any>[]> {
  return Promise.all(
    list.map(async (authority) => {
      if (!/case law/i.test(String(authority.type || ''))) return authority;
      return { ...authority, official_check: await officialCheck(authority) };
    })
  );
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const researchQuery = typeof body.researchQuery === 'string' ? body.researchQuery.trim() : '';
    if (!researchQuery) return Response.json({ error: 'researchQuery is required' }, { status: 400 });

    const prompt = `You are a UK legal research assistant. Analyze the following legal issue and identify relevant UK legal authorities (case law, statutes, regulations).

Legal Issue/Query: ${researchQuery}

Please provide:
1. Analysis of the core legal issue and area of law
2. A list of 5-8 relevant UK legal authorities that support the user's position
3. A separate list of 3-5 authorities that go AGAINST the user's position, or that the other side would rely on
4. For each authority, include:
   - Type (Case Law, Statute, Statutory Instrument, etc.)
   - Full citation in proper UK legal format
   - Court (for cases) or year of enactment
   - Current validity status (Active/Overruled/Distinguished/Superseded)
   - Key legal principle or holding
   - Brief explanation of relevance (2-3 sentences)
   - One important quote if applicable
   - The official link to the full text on the court or legislation site, e.g. https://www.bailii.org/... or https://www.legislation.gov.uk/... Never invent a link.

Focus on recent and binding authorities. Prioritize Supreme Court, Court of Appeal, and High Court decisions. Include relevant statutory provisions. Verify each authority is current and not overruled. Do not describe a case beyond what its citation and principle support.`;

    const research = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      response_json_schema: RESEARCH_SCHEMA,
    });

    const forUs = Array.isArray(research?.authorities) ? research.authorities.slice(0, 10) : [];
    const against = Array.isArray(research?.authorities_against) ? research.authorities_against.slice(0, 10) : [];

    return Response.json({
      research: {
        ...(research && typeof research === 'object' ? research : {}),
        authorities: await checkList(forUs),
        authorities_against: await checkList(against),
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});