import { useEffect, useState } from 'react';
import { api, getToken, setToken } from '../lib/api.js';

export default function TokenGate({ children }) {
  const [status, setStatus] = useState(getToken() ? 'checking' : 'locked');
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    const lock = () => setStatus('locked');
    window.addEventListener('cc-unauthorized', lock);
    return () => window.removeEventListener('cc-unauthorized', lock);
  }, []);

  useEffect(() => {
    if (status !== 'checking') return undefined;
    let retry;
    const check = () =>
      api('/auth/check').then(
        () => setStatus('ok'),
        (err) => {
          if (err.status === 401) return;
          setError(err.message);
          retry = setTimeout(check, 3000); // kiosk bisa hidup sebelum server siap
        },
      );
    check();
    return () => clearTimeout(retry);
  }, [status]);

  if (status === 'ok') return children;

  const submit = (event) => {
    event.preventDefault();
    if (!value.trim()) return;
    setToken(value.trim());
    setError(null);
    setStatus('checking');
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="card flex w-full max-w-sm flex-col gap-3 p-6">
        <h1 className="text-lg font-semibold">Command Center</h1>
        <label htmlFor="token" className="text-sm text-neutral-400">
          Masukkan APP_TOKEN dari backend/.env. Cukup sekali per perangkat.
        </label>
        <input id="token" type="password" className="input" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        {error && <p role="alert" className="text-sm text-amber-400">{error}</p>}
        <button className="btn btn-primary" disabled={status === 'checking'}>
          {status === 'checking' ? 'Memeriksa…' : 'Masuk'}
        </button>
      </form>
    </main>
  );
}
