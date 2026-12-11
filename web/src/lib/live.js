import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { API_BASE, api, getToken } from './api.js';

const EVENTS = ['todos:updated', 'habits:updated', 'finance:updated', 'pomodoro:updated', 'ai:updated', 'schedule:updated'];
const bus = new EventTarget();
let source;
let connected = false;

const emit = (name) => bus.dispatchEvent(new Event(name));

function setConnected(value) {
  connected = value;
  emit('status');
}

// Satu koneksi SSE dipakai bersama seluruh halaman.
function connect() {
  if (source && source.readyState !== EventSource.CLOSED) return;
  source = new EventSource(`${API_BASE}/api/events?token=${encodeURIComponent(getToken())}`);
  source.onopen = () => {
    setConnected(true);
    emit('resync'); // event bisa terlewat selama terputus
  };
  source.onerror = () => {
    setConnected(false);
    if (source.readyState === EventSource.CLOSED) setTimeout(connect, 5000);
  };
  EVENTS.forEach((name) => source.addEventListener(name, () => emit(name)));
}

export function useConnected() {
  return useSyncExternalStore(
    (notify) => {
      bus.addEventListener('status', notify);
      return () => bus.removeEventListener('status', notify);
    },
    () => connected,
  );
}

// Ambil data dan ambil ulang saat server bilang berubah.
export function useResource(path, event, pollMs = 60000) {
  const [state, setState] = useState({ data: null, error: null, receivedAt: 0 });

  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    try {
      const data = await api(path);
      if (request !== latest.current) return; // sudah ada permintaan yang lebih baru
      setState({ data, error: null, receivedAt: Date.now() });
    } catch (err) {
      if (request !== latest.current) return;
      setState((prev) => ({ ...prev, error: err.message }));
    }
  }, [path]);

  useEffect(() => {
    connect();
    load();
    const names = event ? [event, 'resync'] : ['resync'];
    names.forEach((name) => bus.addEventListener(name, load));
    const timer = setInterval(load, pollMs);
    return () => {
      names.forEach((name) => bus.removeEventListener(name, load));
      clearInterval(timer);
    };
  }, [load, event, pollMs]);

  return { ...state, reload: load };
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function usePomodoro() {
  const { data, error, receivedAt } = useResource('/pomodoro', 'pomodoro:updated', 15000);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!data) return undefined;
    const running = data.status === 'RUNNING';
    const endsAt = receivedAt + data.remainingMs;
    const tick = () => setRemaining(Math.ceil(Math.max(running ? endsAt - Date.now() : data.remainingMs, 0) / 1000));
    tick();
    if (!running) return undefined;
    // Sering dicek, tapi React hanya merender ulang saat angkanya berubah.
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [data, receivedAt]);

  return { session: data, remaining, error };
}

// Untuk tombol/form: cegah klik ganda dan tampilkan error.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}
