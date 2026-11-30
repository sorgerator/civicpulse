const initialState = {
  config: {
    city: { name: 'Sarajevo', lat: 43.8563, lng: 18.4131, zoom: 13 },
    demoMode: true,
    taxonomy: { allowedTransitions: {} },
  },
  user: null,
  issues: [],
  pagination: { total: 0, limit: 25, offset: 0 },
  analytics: null,
  selectedIssueId: null,
  pickingLocation: false,
  loading: true,
  filters: {
    q: '',
    status: '',
    category: '',
    severity: '',
    sort: 'newest',
    limit: 25,
    offset: 0,
  },
};

let state = structuredClone(initialState);
const listeners = new Set();

export function getState() {
  return state;
}

export function setState(patch) {
  state = typeof patch === 'function' ? patch(state) : { ...state, ...patch };
  for (const listener of listeners) {
    listener(state);
  }
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
