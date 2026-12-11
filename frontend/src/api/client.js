const API_BASE = import.meta.env.VITE_API_URL || '/api';

const TOKEN_KEY = 'splitledger_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiClientError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, params } = {}) {
  let url = `${API_BASE}${path}`;
  if (params) {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.set(key, String(value));
      }
    }
    const qs = searchParams.toString();
    if (qs) url += `?${qs}`;
  }

  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiClientError(
      payload.message || `Request failed with status ${res.status}`,
      res.status,
      payload.details || null
    );
  }

  return payload.data;
}

export const api = {
  auth: {
    register: (data) => request('/auth/register', { method: 'POST', body: data }),
    login: (data) => request('/auth/login', { method: 'POST', body: data }),
    demoLogin: () => request('/auth/demo-login', { method: 'POST' }),
    me: () => request('/auth/me'),
    searchUsers: (q) => request('/auth/users/search', { params: { q } }),
  },
  dashboard: {
    get: (refresh = false) => request('/dashboard', { params: refresh ? { refresh: 'true' } : undefined }),
  },
  groups: {
    list: (params) => request('/groups', { params }),
    create: (data) => request('/groups', { method: 'POST', body: data }),
    get: (groupId, refresh = false) =>
      request(`/groups/${groupId}`, { params: refresh ? { refresh: 'true' } : undefined }),
    update: (groupId, data) => request(`/groups/${groupId}`, { method: 'PATCH', body: data }),
    remove: (groupId) => request(`/groups/${groupId}`, { method: 'DELETE' }),
    addMember: (groupId, data) => request(`/groups/${groupId}/members`, { method: 'POST', body: data }),
    updateMember: (groupId, userId, data) =>
      request(`/groups/${groupId}/members/${userId}`, { method: 'PATCH', body: data }),
    removeMember: (groupId, userId) =>
      request(`/groups/${groupId}/members/${userId}`, { method: 'DELETE' }),
  },
  expenses: {
    list: (groupId, params) => request(`/groups/${groupId}/expenses`, { params }),
    create: (groupId, data) => request(`/groups/${groupId}/expenses`, { method: 'POST', body: data }),
    update: (groupId, expenseId, data) =>
      request(`/groups/${groupId}/expenses/${expenseId}`, { method: 'PUT', body: data }),
    remove: (groupId, expenseId) =>
      request(`/groups/${groupId}/expenses/${expenseId}`, { method: 'DELETE' }),
  },
  settlements: {
    my: (params) => request('/settlements/my', { params }),
    listForGroup: (groupId, params) => request(`/groups/${groupId}/settlements`, { params }),
    create: (groupId, data) =>
      request(`/groups/${groupId}/settlements`, { method: 'POST', body: data }),
    update: (groupId, settlementId, data) =>
      request(`/groups/${groupId}/settlements/${settlementId}`, { method: 'PATCH', body: data }),
    remove: (groupId, settlementId) =>
      request(`/groups/${groupId}/settlements/${settlementId}`, { method: 'DELETE' }),
  },
};
