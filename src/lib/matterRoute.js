// The route a matter takes. The seven gateway issues belong to Set aside / vary only;
// an appeal is rated against the appeal tests instead. Deterministic, no AI.
export const MATTER_ROUTES = ['Set aside / vary', 'First appeal', 'Second appeal', 'Other application'];

export const DEFAULT_ROUTE = 'Set aside / vary';

export const GATEWAY_ROUTE = 'Set aside / vary';

// The route exactly as saved, or an empty string when none has been saved.
export function savedRoute(value) {
  const found = MATTER_ROUTES.find(
    (route) => route.toLowerCase() === String(value || '').trim().toLowerCase()
  );
  return found || '';
}

export function normaliseRoute(value) {
  return savedRoute(value) || DEFAULT_ROUTE;
}

// No route saved, and the matter reads as an appeal: a first appeal. Otherwise
// set aside / vary.
export function resolveRoute(matter = {}) {
  const saved = savedRoute(matter?.matter_route);
  if (saved) return saved;
  const looksLikeAppeal =
    String(matter?.matter_type || '').trim().toLowerCase() === 'appeal' ||
    String(matter?.our_side || '').trim().toLowerCase() === 'appellant' ||
    String(matter?.status || '').trim().toLowerCase() === 'appeal pending';
  return looksLikeAppeal ? 'First appeal' : DEFAULT_ROUTE;
}

export function isAppealRoute(value) {
  const route = normaliseRoute(value);
  return route === 'First appeal' || route === 'Second appeal';
}

export function routeUsesGateway(value) {
  return normaliseRoute(value) === GATEWAY_ROUTE;
}

const APPEAL_COURT = /\b(?:court\s+of\s+appeal|civil\s+division|criminal\s+division|supreme\s+court)\b/i;

export function looksLikeAppealCourt(court = '') {
  return APPEAL_COURT.test(String(court || ''));
}

// Grounds of appeal the user has actually entered, in their own order.
export function enteredGrounds(grounds = []) {
  return (grounds || []).filter((ground) =>
    Boolean(
      String(ground?.type || '').trim() ||
        String(ground?.error || '').trim() ||
        String(ground?.passage_quote || '').trim() ||
        String(ground?.outcome || '').trim()
    )
  );
}

// The route a document is drafted on. Where the court is the Court of Appeal, or
// grounds of appeal have been entered, it is an appeal - never "Set aside / vary".
export function resolveDocumentRoute({ matter = {}, court = '', grounds = [] } = {}) {
  const saved = savedRoute(matter?.matter_route);
  if (isAppealRoute(saved)) return saved;

  const appealSaved = savedRoute(matter?.appeal?.route);
  if (isAppealRoute(appealSaved)) return appealSaved;

  const appealSignal =
    looksLikeAppealCourt(court) ||
    enteredGrounds(grounds).length > 0 ||
    String(matter?.matter_type || '').trim().toLowerCase() === 'appeal' ||
    String(matter?.our_side || '').trim().toLowerCase() === 'appellant' ||
    String(matter?.status || '').trim().toLowerCase() === 'appeal pending';

  if (appealSignal) return 'First appeal';
  return resolveRoute(matter);
}