// A fila do tunel (pagina -> anfitriao): no maximo 6 pedidos em voo. Uma rajada como a do Studio (1 pagina + 24
// ficheiros de uma vez) ia toda para a fila de UMA stream ordenada: uma perda bloqueava tudo o que estava atras ate ao
// RTO e a primeira pagina ficava 4-6x mais lenta. Saiu de index.html para se poder testar sem browser
// (tests/tunel.test.mjs); a pagina so a liga ao `log` dela.
(function () {
  const MAX_PEDIDOS = 6;
  const T = {
    MAX_PEDIDOS,
    /// Onde o registo vai parar (a pagina aponta-o para o `log`; nos testes fica calado).
    log: () => {},
    /// Numero do ultimo pedido: a pagina usa-o para nao escrever 500 linhas no registo.
    _tid: 0,
    /// Um pedido novo: entra na fila e sai ja, se houver lugar.
    pede(c, m, port) {
      if (!c.dc || c.dc.readyState !== 'open') { port.postMessage({ t: 'err', msg: 'Not connected to your device.' }); return; }
      const id = 't' + (++T._tid);
      (c.fila ||= []).push({ id, m, port });
      c.ativos = c.ativos || 0;
      port.onmessage = ev => {
        if (!(ev.data && ev.data.t === 'cancel')) return;
        const i = c.fila.findIndex(x => x.id === id);
        if (i >= 0) { c.fila.splice(i, 1); return; }                                  // ainda na fila: nunca chegou a sair
        if (c.pend && c.pend[id]) { delete c.pend[id]; c.ativos--; try { c.dc.send(JSON.stringify({ t: 'cancel', id })); } catch {} T.bomba(c); }
      };
      T.bomba(c);
    },
    /// Manda o que couber (MAX_PEDIDOS em voo) e para; um fim ou um cancelamento voltam a chamar isto.
    bomba(c) {
      while (c.ativos < MAX_PEDIDOS && c.fila && c.fila.length && c.dc && c.dc.readyState === 'open') {
        const { id, m, port } = c.fila.shift();
        (c.pend ||= {})[id] = port; c.ativos++;
        (c.info ||= {})[id] = { path: m.path, t: performance.now(), bytes: 0 };
        if (T._tid <= 40 || T._tid % 25 === 0) T.log('tunnel \u2192 ' + id + ' ' + m.method + ' ' + m.path.slice(0, 70));
        // Um pedido e UMA mensagem do canal de dados (o corpo do PUT vai em base64): acima do limite do SCTP o send()
        // falha e o pedido ficava pendurado ate ao fim do tempo, sem ninguem saber porque. Agora recusa-se logo, com o
        // motivo; quem envia ficheiros grandes parte-os em pedidos pequenos.
        const txt = JSON.stringify({ t: 'req', id, method: m.method, path: m.path, headers: m.headers || {}, body: m.body || null, bin: true, gz: typeof DecompressionStream === 'function' });
        const limite = Math.min((c.pc && c.pc.sctp && c.pc.sctp.maxMessageSize) || 65536, 65536) - 1024;
        let falha = txt.length > limite ? `This request is too large for the connection (${Math.round(txt.length / 1024)} KB, limit ${Math.round(limite / 1024)} KB). Send it in smaller parts.` : null;
        if (!falha) { try { c.dc.send(txt); } catch (e) { falha = 'The connection could not send this request (' + (e && e.message || e) + ').'; } }
        if (falha) { T.log('tunnel \u2717 ' + id + ' ' + m.method + ' ' + m.path.slice(0, 60) + ' ' + falha); delete c.pend[id]; delete c.info[id]; c.ativos = Math.max(0, c.ativos - 1); port.postMessage({ t: 'err', msg: falha }); }
      }
    },
    /// Um pedido acabou (a ultima moldura chegou): liberta o lugar e manda o proximo da fila.
    fim(c, id) {
      const port = c.pend && c.pend[id]; if (!port) return;
      port.postMessage({ t: 'done' }); delete c.pend[id]; c.ativos = Math.max(0, c.ativos - 1);
      const inf = c.info && c.info[id];
      if (inf) { if (T._tid <= 40 || performance.now() - inf.t > 2000) T.log('tunnel \u2190 ' + id + ' ' + inf.path.slice(0, 50) + ' ' + Math.round(inf.bytes / 1024) + ' KB in ' + Math.round(performance.now() - inf.t) + ' ms'); delete c.info[id]; }
      T.bomba(c);
    },
    /// Uma mensagem do anfitriao: frame binario `[tam id][id][ultimo][bytes]` ou JSON `res` (corpo em base64, a 1.a
    /// moldura traz o estado e os cabecalhos). `aparte(c, m)` recebe o JSON que nao e deste fila (sent/put, ou um `res` sem pedido pendente).
    resposta(c, dados, aparte) {
      if (typeof dados !== 'string') {
        const v = new Uint8Array(dados), n = v[0], id = new TextDecoder().decode(v.subarray(1, 1 + n));
        const port = c.pend && c.pend[id]; if (!port) return;
        const corpo = v.slice(2 + n);                                      // copia: o buffer da mensagem nao e nosso
        if (corpo.length) { port.postMessage({ t: 'chunk', buf: corpo.buffer }, [corpo.buffer]); const inf = c.info && c.info[id]; if (inf) inf.bytes += corpo.length; }
        if (v[1 + n] === 1) T.fim(c, id);
        return;
      }
      let m; try { m = JSON.parse(dados); } catch { return; }
      if (m.t !== 'res') { if (aparte) aparte(c, m); return; }
      const port = c.pend && c.pend[m.id];
      if (!port) { if (aparte) aparte(c, m); return; }
      if (m.seq === 0) port.postMessage({ t: 'head', status: m.status, headers: m.headers || {} });
      if (m.body) { const bin = atob(m.body), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); port.postMessage({ t: 'chunk', buf: u.buffer }, [u.buffer]); const inf = c.info && c.info[m.id]; if (inf) inf.bytes += u.length; }
      if (m.last) T.fim(c, m.id);
    },
    /// A ligacao caiu/fechou: quem espera (em voo ou na fila) recebe o erro; os ficheiros a subir tambem.
    fecha(c, msg) {
      clearInterval(c.pingT);
      for (const p of Object.values(c.pend || {})) { try { p.postMessage({ t: 'err', msg }); } catch {} }
      for (const x of c.fila || []) { try { x.port.postMessage({ t: 'err', msg }); } catch {} }
      for (const cx of Object.values(c.caixas || {})) { try { cx.recebe({ ok: false, error: msg }); } catch {} }
      c.pend = {}; c.fila = []; c.ativos = 0;
    },
  };
  globalThis.ForkTunel = T;
})();
