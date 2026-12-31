// Proving a case exists is done here, in code, never from an AI answer. The official
// link is built from the neutral citation with citationUrl.ts, that one page is opened
// with a 15 second timeout, and the citation and the main words of both party names are
// matched against the top of the page. No crawling and no bulk search.

import { buildCaseLink } from './citationUrl.ts';

export const FOUND = 'Found on official source';
export const MISMATCH = 'MISMATCH - do not use';
export const NOT_FOUND = 'NOT FOUND - do not use';
export const COULD_NOT = 'Could not check';
export const NOT_CHECKED = 'Added by me - not checked';

export const VALIDITY_NOTE = 'Check whether it has been overruled or appealed.';

const TIMEOUT_MS = 15000;
const TOP_OF_PAGE = 9000;
const USER_AGENT = 'JurisAI/1.0 (citation check)';

const STOP = new Set([
  'the', 'and', 'of', 'for', 'ltd', 'limited', 'plc', 'llp', 'mr', 'mrs', 'ms', 'dr',
  're', 'in', 'on', 'v', 'vs', 'ors', 'an', 'appellant', 'respondent', 'claimant', 'defendant',
]);

export function norm(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// "Smith v Jones [2023] EWCA Civ 12" becomes "2023 ewca civ 12".
export function citationNeedle(citation: string): string {
  const match = String(citation || '').match(/\[\s*(\d{4})\s*\]\s*([A-Za-z]+(?:\s+[A-Za-z]+)*)\s+(\d+)/);
  if (match) return norm(`${match[1]} ${match[2]} ${match[3]}`);
  return norm(citation);
}

function sideWords(side: string): string[] {
  // Bracketed role words such as "(Appellant)" are already in the stop list, so the
  // words inside a party's own brackets, as in "R (on the application of Miller)", stay.
  return norm(side)
    .split(' ')
    .filter((word) => word.length > 2 && !STOP.has(word));
}

// The main words of both party names, which the official page must show near the top.
export function partyWords(title: string): { left: string[]; right: string[] } {
  const versus = String(title || '').match(/^(.+?)\s+v\.?\s+(.+?)(?:\s*\[|$)/i);
  if (!versus) return { left: [], right: [] };
  return { left: sideWords(versus[1]), right: sideWords(versus[2]) };
}

// Court level comes from the citation alone. UKPC, Scottish and Northern Irish cases are
// persuasive only.
export function courtLevel(citation: string): { level: string; rank: number; persuasive: boolean } {
  const match = String(citation || '').match(/\[\s*(\d{4})\s*\]\s+([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+(\d+)/);
  if (!match) return { level: 'Court level not confirmed', rank: 9, persuasive: false };
  const code = match[2].replace(/\s+/g, ' ').toUpperCase();

  if (code === 'UKSC' || code === 'UKHL') return { level: 'Supreme Court', rank: 1, persuasive: false };
  // "EWCA Civ" and "EWCA Crim" are still the Court of Appeal, and "EWHC (Comm)" is still the
  // High Court: the division is not a different court.
  if (code === 'EWCA' || code.startsWith('EWCA ')) return { level: 'Court of Appeal', rank: 2, persuasive: false };
  if (code === 'EWHC' || code.startsWith('EWHC ')) return { level: 'High Court', rank: 3, persuasive: false };
  if (code === 'UKUT' || code === 'EAT') return { level: 'Upper Tribunal / EAT', rank: 4, persuasive: false };
  if (code === 'UKFTT' || code === 'UKFT' || code === 'UT' || code === 'FTT') {
    return { level: 'First-tier tribunal', rank: 5, persuasive: false };
  }
  if (code === 'UKPC') return { level: 'Privy Council - persuasive only', rank: 7, persuasive: true };
  if (['CSOH', 'CSIH', 'HCJ', 'HCJAC', 'SC'].includes(code)) {
    return { level: 'Scottish court - persuasive only', rank: 7, persuasive: true };
  }
  if (['NIQB', 'NICA', 'NICR', 'NIFAM', 'NI'].includes(code)) {
    return { level: 'Northern Irish court - persuasive only', rank: 7, persuasive: true };
  }
  return { level: `Other court (${code}) - persuasive only`, rank: 8, persuasive: true };
}

// One page, one request, 15 seconds.
export async function verifyCase(input: Record<string, any>): Promise<Record<string, any>> {
  const citation = String(input.citation || '').trim();
  const url = buildCaseLink(citation);
  const court = courtLevel(citation);
  const base = { ...input, court_level: court.level, court_rank: court.rank, persuasive: court.persuasive, validity_note: VALIDITY_NOTE };

  if (!url) {
    return {
      ...base,
      official_url: '',
      check_status: COULD_NOT,
      quote: '',
      check_note: 'No official link could be built from this citation, so it was not opened. Check it by hand.',
    };
  }

  try {
    const response = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (response.status === 404) {
      return { ...base, official_url: url, check_status: NOT_FOUND, quote: '', check_note: 'The official page returns 404.' };
    }
    if (!response.ok) {
      return { ...base, official_url: url, check_status: COULD_NOT, quote: '', check_note: 'The official page did not open. This is not a finding that the case does not exist.' };
    }

    const html = await response.text();
    const plain = norm(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' '));
    const top = plain.slice(0, TOP_OF_PAGE);

    const needle = citationNeedle(citation);
    const citationOk = Boolean(needle) && plain.includes(needle);

    const names = partyWords(input.name || '');
    const leftOk = names.left.length > 0 && names.left.every((word) => top.includes(word));
    const rightOk = names.right.length > 0 && names.right.every((word) => top.includes(word));

    let status = MISMATCH;
    let note = 'The official page exists, but its citation or party names differ. Do not use this citation as it stands.';

    if (citationOk && leftOk && rightOk) {
      status = FOUND;
      note = 'The official page shows this citation and both party names.';
    } else if (citationOk && (leftOk || rightOk)) {
      status = COULD_NOT;
      note = 'The citation matches but only one party name could be found near the top of the page. Check it by hand.';
    } else if (!citationOk) {
      status = MISMATCH;
      note = 'The citation on the official page does not match. Do not use this citation.';
    }

    const quote = String(input.quote || '');
    const quoteOk = quote && plain.includes(norm(quote));

    return {
      ...base,
      official_url: url,
      check_status: status,
      quote: quoteOk ? quote : '',
      check_note: quote && !quoteOk ? `${note} The suggested quotation is not on that page and has been removed.` : note,
    };
  } catch (_error) {
    // A timeout, a network failure or anything else: never treated as found, and never a
    // statement that the case does not exist.
    return {
      ...base,
      official_url: url,
      check_status: COULD_NOT,
      quote: '',
      check_note: 'The official page could not be checked in time. This is not a finding that the case does not exist.',
    };
  }
}