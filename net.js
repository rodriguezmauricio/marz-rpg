// MarzRPG: conexão em tempo real entre a mesa (projetor) e as fichas (celulares).
// A mesa é a autoridade: guarda o estado, sorteia os dados e transmite.
// Os celulares só pedem ações. Supabase Realtime (Broadcast) quando configurado;
// senão, BroadcastChannel entre abas do mesmo navegador (modo local, para testar).
(function () {
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => ALPHA[b % ALPHA.length]).join('');

  function cloudConfig() {
    const c = window.MARZ_SUPABASE || {};
    return c.url && c.key && window.supabase ? c : null;
  }

  // join(code, events, onMsg, onStatus) -> { send(event, payload), mode, close() }
  function join(code, events, onMsg, onStatus) {
    code = cleanCode(code);
    const cfg = cloudConfig();
    let closed = false, status = 'connecting';
    const setStatus = s => { if (s !== status) { status = s; onStatus && onStatus(s); } };
    onStatus && onStatus(status);

    if (!cfg) {
      const bc = new BroadcastChannel('marzrpg-' + code);
      bc.onmessage = e => { const m = e.data; if (m && events.includes(m.event)) onMsg(m.event, m.payload); };
      setTimeout(() => setStatus('online'), 0);
      return { mode: 'local', send: (event, payload) => bc.postMessage({ event, payload }), close: () => bc.close(), status: () => status };
    }

    const client = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 20 } }
    });
    let ch = null, retry = null, queue = [];

    function open() {
      if (closed) return;
      if (ch) { try { client.removeChannel(ch); } catch (e) {} }
      ch = client.channel('marzrpg:' + code, { config: { broadcast: { self: false, ack: false } } });
      for (const ev of events) ch.on('broadcast', { event: ev }, ({ payload }) => onMsg(ev, payload));
      setStatus('connecting');
      ch.subscribe(s => {
        if (s === 'SUBSCRIBED') {
          setStatus('online');
          const q = queue; queue = [];
          q.forEach(([e, p]) => send(e, p));
          onMsg('__joined', null);
        } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') {
          setStatus('offline');
          clearTimeout(retry);
          if (!closed) retry = setTimeout(open, 2500);
        }
      });
    }
    function send(event, payload) {
      if (status !== 'online' || !ch) { queue.push([event, payload]); queue = queue.slice(-20); return; }
      ch.send({ type: 'broadcast', event, payload }).catch(() => {});
    }
    // Celular acordou ou rede voltou: reabre se caiu
    const wake = () => { if (document.visibilityState === 'visible' && status !== 'online') open(); };
    document.addEventListener('visibilitychange', wake);
    addEventListener('online', wake);
    open();
    return { mode: 'cloud', send, close: () => { closed = true; clearTimeout(retry); if (ch) client.removeChannel(ch); }, status: () => status };
  }

  window.MarzNet = { join, newCode, cleanCode, isCloud: () => !!cloudConfig() };
})();
