import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildCaseLink } from '../../shared/citationUrl.ts';

// Legal research. The AI only proposes authorities and a stance. Everything that
// proves a case exists is done here, in code: the official link is built from the
// neutral citation, that one page is opened with a 15 second timeout, and the citation
// and party names are matched against it. An AI-supplied link is never opened.

const FOUND = 'Found on official source';
const MISMATCH = 'MISMATCH - do not use';
const NOT_FOUND = 'NOT FOUND - do not use';
const COULD_NOT = 'Could not check';
const STATUTE_CHECK = 'Check on legislation.gov.uk or justice.gov.uk';

const VALIDITY_NOTE = 'Check whether it has been overruled or appealed.';

const TIMEOUT_MS = 15000;
const MAX_FOR_US = 6;
const MAX_AGAINST = 5;

const AUTHORITY = {
  type: 'object',
  properties: {
    type: { type: 'string' },
    citation: { type: 'string' },
    title: { type: 'string' },
    court: { type: 'string' },
    year: { type: 'string' },
    stance: { type: 'string' },
    legal_principle: { type: 'string' },
    relevance: { type: 'string' },
    key_quote: { type: 'string' },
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

const NOTES: Record<string, string> = {
  [FOUND]: 'The official page shows this citation and these party names.',
  [MISMATCH]: 'The official page exists, but its citation or party names differ. Do not use this citation as it stands.',
  [NOT_FOUND]: 'The official page returns 404.',
  [COULD_NOT]: 'This is not a finding that the case does not exist. Check it by hand before use.',
  [STATUTE_CHECK]: 'A provision is not a judgment: check the wording and the commencement date on the official site.',
};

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

// The main party names, without the citation, that the official page must show.
function namesIn(title: string): string[] {
  const versus = String(title || '').match(/^(.+?)\s+v\.?\s+(.+?)(?:\s*\[|$)/i);
  if (versus) {
    const left = norm(versus[1]).split(' ').filter(Boolean).slice(-1)[0] || '';
    const right = norm(versus[2]).split(' ').filter(Boolean)[0] || '';
    return [left, right].filter((word) => word.length > 2);
  }
  return norm(title).split(' ').filter((word) => word.length > 3).slice(0, 2);
}

function isCase(authority: Record<string, any>): boolean {
  return /case law/i.test(String(authority.type || '')) || /\bv\b/i.test(String(authority.title || ''));
}

function labelled(authority: Record<string, any>, label: string, url: string, extra: Record<string, any> = {}) {
  return {
    ...authority,
    url,
    official_url: url,
    official_check: label,
    official_note: NOTES[label] || '',
    validity_note: VALIDITY_NOTE,
    ...extra,
  };
}

// One page, one request, 15 seconds. No crawling and no bulk search.
async function checkCase(authority: Record<string, any>): Promise<Record<string, any>> {
  const citation = String(authority.citation || '');
  const url = buildCaseLink(citation);
  const quote = String(authority.key_quote || '');

  if (!url) {
    return labelled(authority, COULD_NOT, '', {
      key_quote: '',
      official_note: 'No official link could be built from this citation, so it was not opened. Check it by hand.',
    });
  }

  try {
    const response = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (response.status === 404) return labelled(authority, NOT_FOUND, url, { key_quote: '' });
    if (!response.ok) return labelled(authority, COULD_NOT, url, { key_quote: '' });

    const html = await response.text();
    const plain = norm(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' '));

    const needle = citationNeedle(citation);
    const citationOk = Boolean(needle) && plain.includes(needle);
    const names = namesIn(authority.title || '');
    const namesOk = names.length > 0 && names.every((word) => plain.includes(word));

    const label = citationOk && namesOk ? FOUND : MISMATCH;
    const quoteOnPage = quote && plain.includes(norm(quote));

    return labelled(authority, label, url, {
      key_quote: quoteOnPage ? quote : '',
      official_note: quote && !quoteOnPage ? `${NOTES[label]} The suggested quotation is not on that page and has been removed.` : NOTES[label],
    });
  } catch (_error) {
    // A timeout, a network failure or anything else: never treated as found, and never
    // a statement that the case does not exist.
    return labelled(authority, COULD_NOT, url, { key_quote: '' });
  }
}

async function checkList(list: Record<string, any>[], stance: string): Promise<Record<string, any>[]> {
  return Promise.all(
    list.map(async (authority) => {
      const withStance = {
        ...authority,
        stance: authority.stance === 'neutral' && stance === 'supports' ? 'neutral' : stance,
      };
      if (!isCase(withStance)) {
        return labelled(withStance, STATUTE_CHECK, '', { key_quote: '' });
      }
      return checkCase(withStance);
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

    const prompt = `You are a UK legal research assistant. Analyse the following legal issue and propose UK authorities.

Legal Issue/Query: ${researchQuery}

Please provide:
1. Analysis of the core legal issue and area of law
2. A list of authorities that help the user's position
3. A separate list of authorities that go AGAINST the user's position, or that the other side would rely on
4. For each authority give:
   - Type (Case Law, Statute, Statutory Instrument, etc.)
   - The neutral citation in proper form for a case, e.g. [2023] EWCA Civ 12, or the statutory reference
   - The case name exactly as reported, e.g. Smith v Jones, or the title of the provision
   - The court (for a case) or the year of enactment
   - A stance: supports, against or neutral
   - The legal principle or holding, in one or two sentences
   - Why it is relevant to the query
   - One short quotation only if you are certain it is word for word from the judgment; otherwise leave it out

Do NOT give any link or URL: the official link is built separately and checked against the official page. Do NOT say whether an authority is still good law or whether it has been overruled: that is checked separately. Give only authorities you are confident exist, with their citations exactly right.`;

    const research = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      response_json_schema: RESEARCH_SCHEMA,
    });

    const forUs = Array.isArray(research?.authorities) ? research.authorities.slice(0, MAX_FOR_US) : [];
    const against = Array.isArray(research?.authorities_against) ? research.authorities_against.slice(0, MAX_AGAINST) : [];

    return Response.json({
      research: {
        issue_analysis: research?.issue_analysis || null,
        summary: typeof research?.summary === 'string' ? research.summary : '',
        authorities: await checkList(forUs, 'supports'),
        authorities_against: await checkList(against, 'against'),
        validity_note: VALIDITY_NOTE,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});