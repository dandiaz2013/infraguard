// What a case's label means, and which of the four groups it belongs in. The labels are
// set in code by the function, never by the AI.

export const FOUND = 'Found on official source';
export const MISMATCH = 'MISMATCH - do not use';
export const NOT_FOUND = 'NOT FOUND - do not use';
export const COULD_NOT = 'Could not check';
export const NOT_CHECKED = 'Added by me - not checked';
export const VALIDITY_NOTE = 'Check whether it has been overruled or appealed.';

export const AUTHORITY_GROUPS = [
  { key: 'supports', label: 'Supports us' },
  { key: 'against', label: 'Against us' },
  { key: 'not_checked', label: 'Not checked yet' },
  { key: 'do_not_use', label: 'Do not use' },
];

export function authorityGroup(authority) {
  const status = authority?.check_status || NOT_CHECKED;
  if (status === MISMATCH || status === NOT_FOUND) return 'do_not_use';
  if (status !== FOUND) return 'not_checked';
  return authority?.stance === 'supports' ? 'supports' : 'against';
}

export function statusClass(status) {
  if (status === FOUND) return 'bg-green-100 text-green-800 border-green-200';
  if (status === MISMATCH || status === NOT_FOUND) return 'bg-red-100 text-red-800 border-red-200';
  if (status === NOT_CHECKED) return 'bg-slate-100 text-slate-700 border-slate-200';
  return 'bg-amber-100 text-amber-800 border-amber-200';
}

export function fitRank(fit) {
  const value = String(fit || '').toLowerCase();
  if (value.startsWith('high')) return 1;
  if (value.startsWith('med')) return 2;
  if (value.startsWith('low')) return 3;
  return 4;
}

// Fit to the point, then court, then part of the decision, then newest.
export function sortAuthorities(list = []) {
  return [...list].sort((a, b) => {
    const fit = fitRank(a.fit) - fitRank(b.fit);
    if (fit !== 0) return fit;
    const court = (a.court_rank || 9) - (b.court_rank || 9);
    if (court !== 0) return court;
    const decision = (a.part_of_decision || '').toLowerCase().includes('decision') ? 1 : 2;
    const other = (b.part_of_decision || '').toLowerCase().includes('decision') ? 1 : 2;
    if (decision !== other) return decision - other;
    return String(b.citation || '').localeCompare(String(a.citation || ''));
  });
}