// The route a matter takes. The seven gateway issues belong to Set aside / vary only;
// an appeal is rated against the appeal tests instead. Deterministic, no AI.
export const MATTER_ROUTES = ['Set aside / vary', 'First appeal', 'Second appeal', 'Other application'];

export const DEFAULT_ROUTE = 'Set aside / vary';

export const GATEWAY_ROUTE = 'Set aside / vary';

export function normaliseRoute(value) {
  const found = MATTER_ROUTES.find(
    (route) => route.toLowerCase() === String(value || '').trim().toLowerCase()
  );
  return found || DEFAULT_ROUTE;
}

export function isAppealRoute(value) {
  const route = normaliseRoute(value);
  return route === 'First appeal' || route === 'Second appeal';
}

export function routeUsesGateway(value) {
  return normaliseRoute(value) === GATEWAY_ROUTE;
}