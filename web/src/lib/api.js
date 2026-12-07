const { hostname, protocol, origin } = window.location;

// Produksi: halaman dan API satu origin. Dev: host yang sama, port API.
export const API_BASE = !hostname
  ? import.meta.env.VITE_API_URL || 'http://localhost:4000'
  : import.meta.env.DEV
    ? `${protocol}//${hostname}:${import.meta.env.VITE_API_PORT || 4000}`
    : origin;

const KEY = 'cc-token';
export const getToken = () => localStorage.getItem(KEY) || '';
export const setToken = (token) => localStorage.setItem(KEY, token);

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Tidak bisa menghubungi server');
  }
  if (res.status === 401) window.dispatchEvent(new Event('cc-unauthorized'));
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Error ${res.status}`), { status: res.status });
  return data;
}
