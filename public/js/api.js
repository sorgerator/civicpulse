const API_BASE = '/api/v1';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    ...options,
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.code = data?.error?.code;
    error.details = data?.error?.details;
    throw error;
  }

  return data;
}

export const api = {
  getConfig: () => request('/config'),
  getMe: () => request('/auth/me'),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  listIssues: (filters = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params.set(key, String(value));
      }
    }
    const qs = params.toString();
    return request(`/issues${qs ? `?${qs}` : ''}`);
  },
  getIssue: (id) => request(`/issues/${encodeURIComponent(id)}`),
  createIssue: (payload) =>
    request('/issues', { method: 'POST', body: JSON.stringify(payload) }),
  updateIssue: (id, payload) =>
    request(`/issues/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteIssue: (id) =>
    request(`/issues/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  toggleUpvote: (id) =>
    request(`/issues/${encodeURIComponent(id)}/upvote`, { method: 'POST' }),
  transitionStatus: (id, payload) =>
    request(`/issues/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getAnalytics: () => request('/analytics'),
};
