const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getToken() {
  return sessionStorage.getItem('resolveai_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    let message =
      res.status === 403 || res.status === 401
        ? "Access denied or not approved yet."
        : res.status >= 500
        ? "Unable to reach the server right now. Please try again in a moment."
        : "Something went wrong. Please try again.";
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return null;
  }
  const contentType = res.headers.get('content-type') || '';
  return contentType.includes('application/json') ? res.json() : null;
}

export const api = {
  health: () => request('/health'),
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  googleLogin: (idToken) =>
    request('/auth/google', { method: 'POST', body: JSON.stringify({ idToken }) }),
  register: (name, email, password, role = 'USER') =>
    request('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password, role }) }),
  me: () => request('/auth/me'),

  listTickets: () => request('/tickets'),
  listTicketsPaged: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'ALL') {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString();
    return request(`/tickets/paged${suffix ? `?${suffix}` : ''}`);
  },
  ticketStats: () => request('/tickets/stats'),
  createTicket: (payload) =>
    request('/tickets', { method: 'POST', body: JSON.stringify(payload) }),
  assistDescription: (title, notes = '') =>
    request('/tickets/assist-description', {
      method: 'POST',
      body: JSON.stringify({ title, notes }),
    }),
  updateTicket: (id, payload) =>
    request(`/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  addComment: (id, content, aiAssisted = false, aiHelpful = null) =>
    request(`/tickets/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content, aiAssisted, aiHelpful }),
    }),
  draftReply: (id) => request(`/tickets/${id}/draft-reply`, { method: 'POST' }),
  summarizeTicket: (id) => request(`/tickets/${id}/summarize`, { method: 'POST' }),
  listAgents: () => request('/users/agents'),
  resolveTicket: (id) => request(`/tickets/${id}/resolve`, { method: 'POST' }),
  reopenTicket: (id) => request(`/tickets/${id}/reopen`, { method: 'POST' }),

  listDocuments: () => request('/knowledge/documents'),
  uploadDocument: (file) => {
    const form = new FormData();
    form.append('file', file);
    return request('/knowledge/upload', { method: 'POST', body: form });
  },
  retryDocument: (id) => request(`/knowledge/documents/${id}/retry`, { method: 'POST' }),
  deleteDocument: (id) => request(`/knowledge/documents/${id}`, { method: 'DELETE' }),
  semanticSearch: (query, topK = 3) =>
    request('/knowledge/search', { method: 'POST', body: JSON.stringify({ query, topK }) }),

  mlMetrics: () => request('/ml/metrics'),
  mlPredict: (title, description) =>
    request('/ml/predict', { method: 'POST', body: JSON.stringify({ title, description }) }),

  adminListUsers: () => request('/admin/users'),
  adminCreateUser: (payload) =>
    request('/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateUserRole: (id, role) =>
    request(`/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  adminUpdateUserStatus: (id, active) =>
    request(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ active }) }),
  adminDeleteUser: (id) => request(`/admin/users/${id}`, { method: 'DELETE' }),
};
