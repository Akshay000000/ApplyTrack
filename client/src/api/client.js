// Thin wrapper over fetch. Every non-2xx response becomes an ApiError that
// carries the server's message and per-field details, so forms can show them.
export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Is the API running?');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.error?.message || `Request failed (${res.status})`, data?.error?.details || []);
  }
  return data;
}

export const api = {
  list: (params, signal) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    return request(`/applications?${qs}`, { signal });
  },
  get: (id) => request(`/applications/${id}`),
  create: (data) => request('/applications', { method: 'POST', body: data }),
  update: (id, data) => request(`/applications/${id}`, { method: 'PUT', body: data }),
  changeStatus: (id, status, note) =>
    request(`/applications/${id}/status`, { method: 'PATCH', body: note ? { status, note } : { status } }),
  remove: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
  stats: () => request('/applications/stats'),
};
