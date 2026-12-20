import { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../../api';

export const timeText = (seconds) =>
  [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, '0')).join(':');
export function useRoom(id) {
  const path = '/exams/' + id;
  const [data, set] = useState(null),
    [error, fail] = useState(''),
    [online, network] = useState(false);
  const [now, tick] = useState(Date.now()),
    [latency, rtt] = useState(null);
  const socket = useRef(),
    offset = useRef(0),
    samples = useRef([]),
    current = useRef(0),
    signals = useRef([]);
  const clock = useCallback(() => Date.now() + offset.current, []);
  const accept = useCallback((s, start) => {
    if (start) {
      const delay = Date.now() - start;
      rtt(delay);
      const a = (samples.current = [...samples.current.slice(-4), s.serverNow + delay / 2 - Date.now()]);
      offset.current = [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
      tick(clock());
    }
    if (s.id) set((old) => (!old || s.serverNow >= old.serverNow ? s : old));
    network(true);
  }, []);
  const refresh = useCallback(async () => {
    const start = Date.now();
    try {
      accept(await api.get(path + '/state'), start);
    } catch (e) {
      network(false);
      if (e.status === 403 || e.status === 404) {
        set(null);
        fail(e.message);
      } else if (e.status) fail(e.message);
    }
  }, [path]);
  useEffect(() => {
    let stopped = false,
      retry,
      last = Date.now();
    const connect = async () => {
      try {
        const { ticket } = await api.post(path + '/ticket');
        if (stopped) return;
        const ws = (socket.current = new WebSocket(
          (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/ws' + path + '?ticket=' + ticket,
        ));
        ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', clientNow: Date.now() }));
        ws.onmessage = (e) => {
          last = Date.now();
          const m = JSON.parse(e.data);
          accept(m, m.clientNow);
        };
        ws.onclose = (e) => {
          if (stopped) return;
          if (e.code === 4403) {
            refresh();
            return;
          }
          if (e.code === 4409) {
            window.examOwner = null;
            window.dispatchEvent(new CustomEvent('exam-lock', { detail: id }));
            return;
          }
          retry = setTimeout(connect, 3000);
        };
      } catch (e) {
        if (!stopped) retry = setTimeout(connect, 5000);
      }
    };
    refresh();
    connect();
    const poll = setInterval(() => {
      if (socket.current?.readyState !== 1 || Date.now() - last > 8000) refresh();
    }, 2000);
    const tm = setInterval(() => tick(clock()), 200);
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearInterval(tm);
      clearInterval(poll);
      socket.current?.close();
    };
  }, [path]);
  const status = data?.me?.status;
  useEffect(() => {
    const ping = () => {
      const clientNow = Date.now();
      const m = {
        type: 'ping',
        kind: 'ping',
        clientNow,
        current: current.current,
        route: location.hash,
        focus: document.hasFocus() || document.activeElement?.tagName === 'IFRAME',
        visible: !document.hidden,
        fullscreen: !!document.fullscreenElement,
        devtoolsSignals: signals.current,
      };
      const participant = ['joined', 'ready', 'in_progress'].includes(status);
      if (socket.current?.readyState === 1)
        socket.current.send(JSON.stringify(participant ? m : { type: 'hello', clientNow }));
      else if (participant)
        api
          .post(path + '/events', m)
          .then((s) => accept(s, clientNow))
          .catch(() => network(false));
    };
    const interval = setInterval(ping, 5000);
    return () => clearInterval(interval);
  }, [status, path]);
  const remaining = Math.max(0, Math.ceil(((data?.phase?.endsAt || 0) - (data?.pausedAt || now)) / 1000));
  useEffect(() => {
    if (!remaining && data?.status === 'running') {
      refresh();
      const timer = setInterval(refresh, 1000);
      return () => clearInterval(timer);
    }
  }, [remaining === 0, data?.status]);
  async function command(action, body) {
    fail('');
    try {
      const result = action === 'cancel' ? await api.del(path) : await api.post(path + '/' + action, body);
      if (result.serverNow) accept(result);
      else await refresh();
      return true;
    } catch (e) {
      fail(e.message);
      return false;
    }
  }
  return { path, data, error, fail, remaining, clock, online, network, latency, refresh, command, current, socket, signals };
}
