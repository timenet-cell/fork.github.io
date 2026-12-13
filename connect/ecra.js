// "Keep Fork on your Home Screen": o ecra que aparece logo a seguir a entrar, so num telemovel que ainda nao abre a Fork
// como app. As regras sao puras (testadas sem browser); `abre` so liga o que ja esta no index.html.
(() => {
  const CHAVE = 'fork-p2p-home';   // posta por Done ou Not now: nunca mais aparece
  const iOS = (ua, toques = 0) => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1);   // iPadOS diz-se Mac
  // 'iphone', 'android' ou null (computador).
  const plataforma = (ua, toques) => /Android/.test(ua) ? 'android' : iOS(ua, toques) ? 'iphone' : null;
  // Chrome, Firefox, Edge... no iOS e os browsers dentro de outras apps nao sao o Safari.
  const safari = ua => /Safari\//.test(ua) && /Version\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\//.test(ua);
  const deveMostrar = ({ ua, toques, standalone, flag }) => !standalone && !flag && !!plataforma(ua, toques);

  // Os passos (HTML fixo, sem nada do utilizador). `instalar` = o browser deu o beforeinstallprompt: ha botao, nao passos.
  const tecla = t => '<span class="tecla">' + t + '</span>';
  function passos(tab, { ua, toques, instalar }) {
    if (tab === 'android') return instalar ? [] : [
      'Tap the ' + tecla('⋮') + ' menu.',
      'Tap ' + tecla('Add to Home screen') + ' (or ' + tecla('Install app') + ').',
      'Tap <b>Add</b>.'];
    const fora = iOS(ua, toques) && !safari(ua);
    return [
      (fora ? 'Open <b>forkgate.io/connect</b> in Safari, then tap ' : 'In Safari, tap ') + tecla('Share ⬆') + ' at the bottom of the screen.',
      'Scroll down and tap ' + tecla('Add to Home Screen ⊞') + '.',
      'Tap <b>Add</b>. Open Fork from its icon from now on.'];
  }

  let pedido = null, redesenha = () => {};   // o beforeinstallprompt guardado (pode chegar com o ecra ja aberto)
  if (globalThis.addEventListener) addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e; redesenha(); });

  // Resolve quando a pessoa carrega em Done ou Not now; ja resolvido se nao ha ecra a mostrar.
  function abre({ guarda }) {
    const ua = navigator.userAgent, toques = navigator.maxTouchPoints || 0;
    const standalone = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
    if (!deveMostrar({ ua, toques, standalone, flag: guarda.get(CHAVE) })) return Promise.resolve();
    const $ = id => document.getElementById(id);
    let tab = plataforma(ua, toques);
    return new Promise(fim => {
      const fecha = () => { guarda.set(CHAVE, '1'); redesenha = () => {}; document.body.classList.remove('casa'); $('casa').classList.add('hidden'); fim(); };
      redesenha = () => {
        for (const t of ['iphone', 'android']) $('casa-' + t).setAttribute('aria-selected', String(t === tab));
        const lista = passos(tab, { ua, toques, instalar: !!pedido });
        $('casa-passos').innerHTML = lista.map(p => '<li><span>' + p + '</span></li>').join('');
        $('casa-passos').classList.toggle('hidden', !lista.length);
        $('casa-instalar').classList.toggle('hidden', !!lista.length);
      };
      $('casa-iphone').onclick = () => { tab = 'iphone'; redesenha(); };
      $('casa-android').onclick = () => { tab = 'android'; redesenha(); };
      $('casa-instalar').onclick = async () => {
        const p = pedido; pedido = null;   // o prompt so serve uma vez: recusado, ficam os passos
        try { p.prompt(); if ((await p.userChoice).outcome === 'accepted') return fecha(); } catch {}
        redesenha();
      };
      $('casa-feito').onclick = fecha;
      $('casa-depois').onclick = fecha;
      redesenha();
      document.body.classList.add('casa'); $('casa').classList.remove('hidden');
    });
  }

  globalThis.ForkHome = { CHAVE, plataforma, safari, deveMostrar, passos, abre };
})();
