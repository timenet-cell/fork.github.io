// forkgate.io/pitch. Textos em ingles; cada numero traz a fonte ao lado. Construir: ver package.json.
import {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {motion, AnimatePresence, MotionConfig, animate, useInView, useMotionValueEvent, useScroll, useSpring, useTransform} from 'motion/react';

const COR = {studio: '#0A6CFF', labels: '#6D28D9', music: '#00B85C', manager: '#F59300', events: '#E5232B'};
const MAIL = 'mailto:hello@forkgate.io?subject=Fork';
const Garfo = ({s = 24, ...p}) => <svg className="g" width={s} height={s} viewBox="14 14 72 72" aria-hidden="true" {...p}>
  <path strokeWidth="10" d="M39.5 25.5V41a10.5 10.8 0 0 0 21 0V25.5M50 52V74.5"/><path strokeWidth="5.8" d="M28.2 27a16 16 0 0 0 0 23M71.8 27a16 16 0 0 1 0 23"/></svg>;
const entre = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const suave = (v) => v < .5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2;

function useMedida(ref) {
  const [m, setM] = useState({w: 1280, h: 800});
  useEffect(() => { const o = new ResizeObserver(([e]) => setM({w: e.contentRect.width, h: e.contentRect.height})); o.observe(ref.current); return () => o.disconnect(); }, []);
  return m;
}
function usePasso(ref) {
  const {scrollYProgress} = useScroll({target: ref, offset: ['start start', 'end end']});
  return useSpring(scrollYProgress, {stiffness: 140, damping: 28, restDelta: .0005});
}
const Entra = ({children, d = 0, ...p}) => <motion.div initial={{opacity: 0, y: 28}} whileInView={{opacity: 1, y: 0}} viewport={{once: true, margin: '0px 0px -12% 0px'}} transition={{duration: .7, delay: d, ease: [.2, .7, .2, 1]}} {...p}>{children}</motion.div>;

/* 1. Os pedacos espalhados juntam-se num so registo */
const PEDACOS = [
  {a: 'studio', t: 'Credits', onde: 'In a chat', em: 'The artist and everyone credited', pc: [-.72, -.6], tel: [-.46, -.76], r: -7},
  {a: 'labels', t: 'Contract', onde: 'In an inbox', em: 'Signed by the artist and the label', pc: [.7, -.64], tel: [.44, -.62], r: 6},
  {a: 'labels', t: 'Release', onde: 'In a spreadsheet', em: 'A title, a label and a date', pc: [-.8, .04], tel: [-.4, -.47], r: 4},
  {a: 'manager', t: 'Booking', onde: 'In a phone call', em: 'Accepted for the artist', pc: [.8, .0], tel: [.42, .5], r: -5},
  {a: 'studio', t: 'Playlist', onde: 'On a USB stick', em: 'Day X, N plays', pc: [-.62, .68], tel: [-.44, .64], r: 7},
  {a: 'music', t: 'Sales', onde: 'In a store report', em: 'Copy 42, with its owner', pc: [.62, .66], tel: [.38, .79], r: -6},
];
function Pedaco({i, d, p, m, tel, g}) {
  const k = useTransform(p, v => suave(entre(v, .2 + i * .045, .45 + i * .045)));
  const [sx, sy] = tel ? d.tel : d.pc, ex = -g.larg / 2 + g.ped / 2 + (tel ? 8 : 10), ey = g.topo + g.cab + g.lin * (i + .5) - m.h / 2;
  const x = useTransform(k, v => sx * m.w / 2 * (1 - v) + ex * v), y = useTransform(k, v => sy * m.h / 2 * (1 - v) + ey * v);
  const rotate = useTransform(k, v => d.r * (1 - v)), solto = useTransform(k, v => 1 - v);
  const fundo = useTransform(k, [.55, 1], ['rgba(255,255,255,1)', 'rgba(255,255,255,0)']), texto = useTransform(k, [.6, .95], ['#141414', '#ffffff']);
  const cor = useTransform(k, [.5, 1], ['#9A9A9A', COR[d.a]]), sombra = useTransform(k, v => `0 ${10 * (1 - v)}px ${30 * (1 - v)}px rgba(0,0,0,${.12 * (1 - v)})`);
  const onde = useTransform(k, [.2, .5], [1, 0]), desce = useTransform(k, [.4, .8], [0, 10]), det = useTransform(k, [.9, 1], [0, 1]);
  return <>
    <motion.div className="ped" style={{x, y, rotate, width: g.ped, height: 58}}>
      <motion.div className="ped-in" style={{background: fundo, color: texto, boxShadow: sombra, '--k': solto, animationDelay: `${-i * 1.3}s`}}>
        <motion.span style={{color: cor, display: 'flex'}}><Garfo s={30}/></motion.span>
        <motion.span className="ped-t" style={{y: desce}}><b>{d.t}</b><motion.i style={{opacity: onde}}>{d.onde}</motion.i></motion.span>
      </motion.div>
    </motion.div>
    <motion.p className="det" style={{opacity: det, left: `calc(50% - ${g.larg / 2 - g.ped - 6}px)`, top: g.topo + g.cab + g.lin * i, height: g.lin, width: g.larg - g.ped - 22}}>{d.em}</motion.p>
  </>;
}
function Abertura() {
  const ref = useRef(), palco = useRef(), m = useMedida(palco), p = usePasso(ref), tel = m.w < 760;
  const larg = Math.min(600, m.w - 32), lin = m.h < 740 ? 54 : 62, cab = tel ? 76 : 88, alt = cab + lin * 6 + 14;
  const g = {larg, lin, cab, ped: tel ? 158 : 200, topo: Math.max(tel ? 170 : 176, (m.h - alt) / 2 + 56)};
  const o1 = useTransform(p, [.06, .2], [1, 0]), y1 = useTransform(p, [.06, .2], [0, -40]), on = useTransform(p, v => v > .2 ? 'none' : 'auto');
  const oc = useTransform(p, [.19, .27], [0, 1]), sc = useTransform(p, [.2, .42], [.92, 1]), o2 = useTransform(p, [.62, .74], [0, 1]), y2 = useTransform(p, [.62, .74], [24, 0]);
  return <section ref={ref} className="alto" style={{height: '340vh'}}><div className="palco" ref={palco}>
    <motion.div className="heroi" style={{opacity: o1, y: y1, pointerEvents: on}}>
      <motion.h1 initial={{opacity: 0, y: 24}} animate={{opacity: 1, y: 0}} transition={{duration: .9, ease: [.2, .7, .2, 1]}}>Every track has a story. Nobody has all of it.</motion.h1>
      <motion.p className="lede" initial={{opacity: 0}} animate={{opacity: 1}} transition={{delay: .5, duration: .8}}>Fork brings it together.</motion.p>
    </motion.div>
    <motion.div className="cartao" style={{opacity: oc, scale: sc, width: larg, height: alt, top: g.topo, marginLeft: -larg / 2}}>
      <div className="cab" style={{height: cab}}><b>Track Y</b><span>Fork Core</span></div>
      {PEDACOS.map((_, i) => <hr key={i} style={{top: cab + lin * i}}/>)}
    </motion.div>
    {PEDACOS.map((d, i) => <Pedaco key={d.t} {...{i, d, p, m, tel, g}}/>)}
    <motion.h2 className="sobre" style={{opacity: o2, y: y2, bottom: `calc(100% - ${g.topo - 26}px)`}}>Now it is one record.</motion.h2>
  </div></section>;
}

/* 2. O problema, com fonte */
const ORDEM = Array.from({length: 100}, (_, i) => (i * 37 + 11) % 100);
const SITIOS = ['Clubs.', 'Festivals.', 'Concerts.', 'Private events.', 'Bars.', 'Hotels.', 'Shops.'];
const Troca = ({k, children}) => <AnimatePresence mode="wait"><motion.div key={k} initial={{opacity: 0, y: 18}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: -12}} transition={{duration: .28}}>{children}</motion.div></AnimatePresence>;
function Problema() {
  const ref = useRef(), p = usePasso(ref), [e, setE] = useState({l: 0, b: 0, n: 100});
  useMotionValueEvent(p, 'change', v => { const l = Math.round(7 * entre(v, .01, .15)), b = v > .76 ? 2 : v > .33 ? 1 : 0, n = Math.round(100 - 72 * suave(entre(v, .38, .6))); setE(o => o.l === l && o.b === b && o.n === n ? o : {l, b, n}); });
  return <section ref={ref} className="alto preto" style={{height: '540vh'}}><div className="palco prob">
    <div className="cem" aria-hidden="true">{ORDEM.map((o, i) => <span key={i} className={o < e.n ? '' : 'fora'}><Garfo s="100%"/></span>)}</div>
    <div className="dito"><Troca k={e.b}>{e.b === 0 ? <>
      <h2 className="sitios">{SITIOS.flatMap((t, i) => [<span key={t} className={e.l > i ? 'on' : ''}>{t}</span>, ' '])}</h2>
      <p className="num medio">€3.6B</p>
      <p className="sub">collected worldwide in 2025 for music played live and in public. Every genre.</p>
      <p className="fonte">Source: <a href="https://www.musicweek.com/publishing/read/cisac-music-collections-up-12-in-2025-to-eur14-billion/095400">CISAC, 2026, via Music Week</a></p>
    </> : e.b === 2 ? <>
      <p className="num medio">3 years</p>
      <h2>to claim it. Then it is shared out to others.</h2>
      <p className="sub">In 2025, 106,000 UK performances had money collected and not yet paid out, because nobody could match the songs. Fork is built to write them down on the night.</p>
      <p className="fonte">UK live royalties. Source: The Guardian, 2025, via <a href="https://news.pollstar.com/2025/07/22/report-uk-performing-rights-society-failed-to-pay-out-millions/">Pollstar</a></p>
    </> : <>
      <motion.p className="num medio" initial={false} animate={{opacity: e.n < 100 ? 1 : 0}}>{100 - e.n}%</motion.p>
      <Troca k={e.n === 28}><h2>{e.n === 28 ? 'of a club\'s license never reaches the right artists.' : 'The license is paid. Where does it go?'}</h2></Troca>
      <p className="sub">95% of DJ sets are never reported. So the money follows radio and charts, often to artists who were not played.</p>
      <p className="fonte">UK audit by Fair Play, 2025. The 72% includes 21% in administration. Sources: <a href="https://www.hypebot.com/why-72-of-nightclub-licence-fees-never-reach-the-right-artists/">Hypebot</a> and <a href="https://www.musicradar.com/music-tech/uk-electronic-musicians-arent-getting-the-royalties-they-deserve-and-underground-scenes-are-subsidising-mainstream-producers-according-to-a-new-report">MusicRadar</a></p>
    </>}</Troca></div>
  </div></section>;
}

/* 3. O que esta separado, junto */
const PARES = [
  ['studio', 'Credits agreed in a chat', 'Each person confirms their own credit, inside the project', 'Built'],
  ['labels', 'The same release typed into every form', 'Written once in Studio, ready in Labels', 'Next'],
  ['events', 'A set nobody wrote down', 'One playlist, and every track gets its plays', 'Next'],
  ['music', 'A stream the fan never owns', 'A copy to keep or sell on, with a share for the artist', 'In testing'],
];
const Pares = () => <section className="wrap sec"><Entra><h2>What was apart, together.</h2></Entra>
  <div className="pares">{PARES.map(([a, antes, depois, e]) => {
    const v = {viewport: {once: true, margin: '0px 0px -22% 0px'}}, t = {type: 'spring', stiffness: 90, damping: 17};
    return <div className="par" key={a}>
      <motion.div className="antes" initial={{x: '-9%', opacity: 0, rotate: -1.5}} whileInView={{x: 0, opacity: 1, rotate: 0}} {...v} transition={t}><p>{antes}</p></motion.div>
      <motion.span className="no" style={{background: COR[a]}} initial={{scale: 0}} whileInView={{scale: 1}} {...v} transition={{type: 'spring', stiffness: 260, damping: 15, delay: .45}}><Garfo s={34}/></motion.span>
      <motion.div className="depois" initial={{x: '9%', opacity: 0, rotate: 1.5}} whileInView={{x: 0, opacity: 1, rotate: 0}} {...v} transition={t}><p>{depois}</p><small>{e}</small></motion.div>
    </div>; })}</div></section>;

/* A entrada da Labels: uma decisao, o resto anda sozinho (packages/labels-flow) */
const PASSOS = [['A demo arrives', 'Through the label\'s own form'], ['The reply goes out', 'The artist knows it got there'], ['The A&R listens', 'Yes or no'], ['Details come in', 'The artist fills them in once'], ['The contract goes out', 'Already filled in'], ['It comes back signed', 'Filed with the track']];
function Entrada() {
  const ref = useRef(), p = usePasso(ref), [n, setN] = useState(0);
  useMotionValueEvent(p, 'change', v => setN(Math.round(6 * entre(v, .06, .84))));
  const fio = useTransform(p, v => entre(v, .06, .84));
  return <section ref={ref} className="alto" style={{height: '300vh'}}><div className="palco entrada">
    <p className="eti">Fork Labels<small>In testing</small></p><h2>The A&R picks the music. The rest is automatic.</h2>
    <p className="sub">Every demo gets its reply. The chosen ones go all the way to a signed contract.</p>
    <div className="linha"><span className="trilho"/><motion.span className="trilho cheia" style={{'--f': fio}}/>
      <ol>{PASSOS.map(([t, o], i) => { const on = n > i, eu = i === 2; return <li key={t} className={(on ? 'on' : '') + (eu ? ' eu' : '')}>
        <motion.span className="bola" initial={false} animate={{scale: on ? 1 : .62}} transition={{type: 'spring', stiffness: 320, damping: 16}}>{eu ? <b>A&R</b> : <Garfo s={36}/>}</motion.span><div><h3>{t}</h3><p>{o}</p></div></li>; })}</ol></div>
  </div></section>;
}

/* 4. O Core: dez ligacoes passam a cinco */
const NOS = [['studio', 'Studio', 'Producers'], ['labels', 'Labels', 'Record labels'], ['music', 'Music', 'Listeners'], ['events', 'Events', 'Organizers'], ['manager', 'Manager', 'Managers']]
  .map(([a, n, q], i) => { const t = -Math.PI / 2 + i * 2 * Math.PI / 5; return {a, n, q, x: 300 + 222 * Math.cos(t), y: 308 + 222 * Math.sin(t)}; });
const C = {x: 300, y: 308};
const FIOS = NOS.flatMap((A, i) => NOS.slice(i + 1).map((B, j) => ({A, B, s: ((i * 3 + j * 5) % 2 ? 1 : -1) * (26 + (i * 7 + j * 11) % 30)})));
function Fio({f: {A, B, s}, q}) {
  const d = useTransform(q, v => {
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, L = Math.hypot(B.x - A.x, B.y - A.y), nx = -(B.y - A.y) / L * s, ny = (B.x - A.x) / L * s, l = (a, b) => a + (b - a) * v;
    return `M${A.x} ${A.y}Q${l((A.x + mx) / 2 + nx, (A.x + C.x) / 2)} ${l((A.y + my) / 2 + ny, (A.y + C.y) / 2)} ${l(mx, C.x)} ${l(my, C.y)}Q${l((B.x + mx) / 2 - nx, (B.x + C.x) / 2)} ${l((B.y + my) / 2 - ny, (B.y + C.y) / 2)} ${B.x} ${B.y}`;
  });
  return <motion.path d={d} className="fio"/>;
}
function Nucleo() {
  const ref = useRef(), p = usePasso(ref), q = useTransform(p, v => suave(entre(v, .22, .62))), [junto, setJ] = useState(false);
  useMotionValueEvent(q, 'change', v => setJ(v > .93));
  const esc = useTransform(q, [.45, 1], [0, 1]);
  return <section ref={ref} id="core" className="alto" style={{height: '300vh'}}><div className="palco nucleo">
    <div className="fala"><p className="eti">Fork Core<small>Next</small></p><AnimatePresence mode="wait"><motion.div key={junto} initial={{opacity: 0, y: 18}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: -14}} transition={{duration: .3}}>
      {junto ? <><h2>One Core. Five connections.</h2><p className="sub">Each app says what it knows, once. Core keeps it with the track, and the others already have it.</p></>
        : <><h2>Five apps. Ten connections.</h2><p className="sub">If every app has to talk to every other, each new link is one more place to lose something.</p></>}
    </motion.div></AnimatePresence></div>
    <svg className="rede" viewBox="0 0 600 600" role="img" aria-label="Studio, Labels, Music, Events and Manager connect through Fork Core">
      {FIOS.map((f, i) => <Fio key={i} f={f} q={q}/>)}
      {NOS.map((n, i) => <motion.path key={n.a} d={`M${n.x} ${n.y}L${C.x} ${C.y}`} stroke={COR[n.a]} strokeWidth="4" fill="none" initial={false} animate={{pathLength: junto ? 1 : 0, opacity: junto ? 1 : 0}} transition={{duration: .5, delay: junto ? i * .07 : 0}}/>)}
      {junto && NOS.map((n, i) => <motion.circle key={n.a} r="7" fill={COR[n.a]} initial={{cx: n.x, cy: n.y, opacity: 0}} animate={{cx: [n.x, C.x], cy: [n.y, C.y], opacity: [0, 1, 1, 0]}} transition={{duration: 1.5, delay: .5 + i * .32, repeat: Infinity, repeatDelay: .5, ease: 'easeInOut'}}/>)}
      <motion.g style={{scale: esc, transformOrigin: '300px 308px'}}><rect x="240" y="248" width="120" height="120" rx="28" fill="#141414"/><g transform="translate(256 264)" color="#fff"><Garfo s={88}/></g></motion.g>
      {NOS.map(n => <g key={n.a} transform={`translate(${n.x} ${n.y})`}><rect x="-66" y="-62" width="132" height="124" rx="24" fill="#fff" className="no-caixa"/><g transform="translate(-26 -56)" color={COR[n.a]}><Garfo s={52}/></g><text y="20" className="no-n">{n.n}</text><text y="44" className="no-q">{n.q}</text></g>)}
    </svg></div></section>;
}

/* 5. Uma noite, vinte faixas */
const SEM = [3, 7, 9, 14, 18];
const FONTES = [['events', 'The event', 'Club, festival or private, with its license'], ['manager', 'The act', 'Accepted, with its receipt'], ['studio', 'The playlist', 'Signed by the artist']];
function Noite() {
  const ref = useRef(), p = usePasso(ref), [e, setE] = useState({s: 0, n: 0, c: 0});
  useMotionValueEvent(p, 'change', v => { const s = Math.round(3 * entre(v, .02, .16)), n = Math.round(20 * entre(v, .2, .66)), c = Math.round(5 * entre(v, .78, .94)); setE(o => o.s === s && o.n === n && o.c === c ? o : {s, n, c}); });
  const fase = e.c ? 3 : e.n === 20 ? 2 : e.n ? 1 : 0;
  const F = ['The apps already know it happened.', 'The artist sends one playlist. Every track gets its plays.', '5 tracks are not on Fork yet. Their plays wait for them.', 'The author proves it is theirs. The history is already there.'];
  return <section ref={ref} className="alto" style={{height: '420vh'}}><div className="palco noite">
    <div className="fala"><h2>One set, 20 tracks.</h2><p className="sub">Techno, ambient, hip-hop or jazz. Any DJ, any genre.</p>
      <div className="fontes">{FONTES.map(([a, t, o], i) => <motion.div key={a} initial={false} animate={{opacity: e.s > i ? 1 : .28, x: e.s > i ? 0 : -10}}><span style={{color: e.s > i ? COR[a] : '#9A9A9A'}}><Garfo s={34}/></span><p><b>{t}</b><i>{o}</i></p></motion.div>)}</div>
      <div className="frase"><AnimatePresence mode="wait"><motion.p key={fase} initial={{opacity: 0, y: 12}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: -10}} transition={{duration: .25}}>{F[fase]}</motion.p></AnimatePresence></div></div>
    <div className="vinte">{Array.from({length: 20}, (_, i) => { const k = SEM.indexOf(i), meu = k < 0 || k < e.c, on = i < e.n;
      return <div key={i} className={'cx' + (on && !meu ? ' sem' : '')}><AnimatePresence>{on && <motion.div key={meu ? 'm' : 's'} className={meu ? 'cheio' : 'vazio'} initial={{scale: .2, opacity: 0}} animate={{scale: 1, opacity: 1}} exit={{opacity: 0}} transition={{type: 'spring', stiffness: 300, damping: 20}}><Garfo s="62%"/><small>+1</small></motion.div>}</AnimatePresence></div>; })}</div>
  </div></section>;
}

/* A pen fecha o circulo: o leitor ja grava o que tocou, a Fork le a lista e o DJ tem as ferramentas de graca */
const VOLTA = [
  ['studio', 'Make it', 'In Fork Studio', 300, 92, 'The track is done, and it is already in your DJ library.'],
  ['studio', 'Put it on a stick', 'Same app', 502, 300, 'Make the playlist and export it. No moving files from app to app.'],
  ['events', 'Play it', 'Any venue', 300, 508, 'The player saves your set to the stick. It already does this today.'],
  ['music', 'Plays come back', 'To every author', 98, 300, 'Plug the stick in again and, with your yes, each track gets its plays.'],
];
function Volta() {
  const ref = useRef(), p = usePasso(ref), [f, setF] = useState(0), arco = useTransform(p, [.04, .86], [0, 1]);
  useMotionValueEvent(p, 'change', v => setF(Math.min(3, Math.floor(4 * entre(v, .02, .9)))));
  return <section ref={ref} className="alto" style={{height: '340vh'}}><div className="palco nucleo volta">
    <div className="fala"><p className="eti">Fork Studio for DJs<small>Next</small></p><h2>From the studio to the set, in one app.</h2>
      <p className="sub">Free for DJs, in return for the playlist.</p>
      <div className="frase"><AnimatePresence mode="wait"><motion.p key={f} initial={{opacity: 0, y: 12}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: -10}} transition={{duration: .25}}>{VOLTA[f][5]}</motion.p></AnimatePresence></div>
      <p className="fonte">Play history on the stick: <a href="https://www.manualsdir.com/manuals/26153/pioneer-cdj-2000.html?page=19">CDJ-2000 manual</a></p></div>
    <svg className="rede" viewBox="0 0 600 600" role="img" aria-label="A circle: make the track, put it on a stick, play it, and the plays come back to every author">
      <circle cx="300" cy="300" r="208" fill="none" stroke="#DADADA" strokeWidth="4"/>
      <motion.circle cx="300" cy="300" r="208" fill="none" stroke="#141414" strokeWidth="6" strokeLinecap="round" style={{pathLength: arco, rotate: -90, transformOrigin: '300px 300px'}}/>
      <g transform="translate(240 240)"><rect width="120" height="120" rx="28" fill="#141414"/><g transform="translate(16 16)" color="#fff"><Garfo s={88}/></g></g>
      {VOLTA.map(([a, t, o, x, y], i) => <motion.g key={t} initial={false} animate={{opacity: f >= i ? 1 : .45}}><g transform={`translate(${x} ${y})`}><rect x="-94" y="-46" width="188" height="92" rx="24" fill={f === i ? COR[a] : '#fff'} className="no-caixa"/><text y="-3" className="no-n" style={{fill: f === i ? (a === 'music' ? '#141414' : '#fff') : '#141414'}}>{t}</text><text y="23" className="no-q" style={{fill: f === i ? (a === 'music' ? '#141414' : '#fff') : '#5C5C5C'}}>{o}</text></g></motion.g>)}
    </svg></div></section>;
}

/* 6. Porque investir */
function Conta({ate, casas = 0, antes = '', depois = ''}) {
  const ref = useRef(), vis = useInView(ref, {once: true, margin: '0px 0px -15% 0px'}), [v, setV] = useState(0);
  useEffect(() => { if (vis) { const a = animate(0, ate, {duration: 1.4, ease: [.2, .7, .2, 1], onUpdate: setV}); return () => a.stop(); } }, [vis]);
  return <span ref={ref}>{antes}{v.toFixed(casas)}{depois}</span>;
}
/* O custo de servir musica: por ouvinte e por ano, sem direitos. Contas: 447/3/159 = 0,94; 0,00325 x 12 = 0,04 */
const BARRAS = [['Spotify', '$0.94', 1, '#BDBDBD', 'Cloud servers, per listener, per year'], ['Fork', '$0.04', .0426, COR.music, 'Accounts, per listener, per year. Estimate']];
const Custo = () => <section className="wrap sec"><Entra><h2>Everything in one place. No music servers.</h2>
    <p className="sub">Spotify was founded in 2006 and streamed 211 billion hours in 2025 from rented servers. Fork starts in 2026, for the fast internet homes have today: the music is built to come from other listeners' computers.</p></Entra>
  <div className="custo">{BARRAS.map(([n, v, w, c, t], i) => <div key={n}>
    <h3>{n}</h3><div className="fita"><motion.span style={{background: c, width: w * 78 + '%'}} initial={{scaleX: 0}} whileInView={{scaleX: 1}} viewport={{once: true, margin: '0px 0px -15% 0px'}} transition={{duration: 1.3, delay: i * .5, ease: [.2, .7, .2, 1]}}/><b>{v}</b></div><p>{t}</p></div>)}</div>
  <p className="fonte">Neither includes royalties. Spotify: the minimum Google Cloud spend it disclosed in 2018, $447M over three years (<a href="https://www.cnbc.com/2018/03/20/spotify-will-spend-nearly-450-million-on-google-cloud-over-3-years.html">CNBC</a>), divided by its 159M listeners then (<a href="https://www.billboard.com/?p=8448797">Billboard</a>). Hours: <a href="https://companiesmarketcap.com/spotify/sec-reports-20f/0001628280-26-006874/">Spotify annual report, 2025</a>. Fork: <a href="https://supabase.com/pricing">list price</a> of each account above 100,000, before data, payments and support.</p>
  <Entra className="rz esc veloz"><p className="num">1 second</p><div><h3>A full track in CD quality</h3><p>470 Mbit/s from one computer to another, in our simulator with a fast line. Real homes depend on their own connection.</p></div></Entra>
</section>;

const Investir = () => <section className="wrap sec"><Entra><h2>Why invest in Fork</h2></Entra>
  <div className="razoes">
    <Entra className="rz esc"><p className="num"><Conta ate={198} antes="$" depois="B"/></p><h3>Music worldwide by 2035, every genre</h3><p>Up from $112.5B in 2025, forecasts <a href="https://www.hypebot.com/goldman-sachs-2026-music-report-the-monetization-era/">Goldman Sachs</a>. Electronic music alone was worth $15.1B, says the <a href="https://www.beatportal.com/articles/1386171-ims-business-report-2026-global-electronic-music-industry-now-worth-15.1-billion">IMS Business Report</a>.</p></Entra>
    <Entra className="rz" d={.08}><p className="num"><Conta ate={10} depois="%"/></p><h3>Fork earns when artists do</h3><p>Our share of each sale and resale. Paid plans start at €2.99 a month.</p></Entra>
    <Entra className="rz"><p className="num">€0</p><h3>To publish a track</h3><p>Files live on people's own computers. Fork has no file servers to pay for.</p></Entra>
    <Entra className="rz" d={.08}><p className="num"><Conta ate={5}/><em> in 1</em></p><h3>Built once, used five times</h3><p>Five apps share one code base, one account and one network.</p></Entra>
  </div></section>;

/* A entrada invertida: independentes primeiro */
const Inverso = () => <section className="wrap sec"><Entra><h2>We start with the independents.</h2><p className="sub">They own their music, so they can say yes today.</p></Entra>
  <div className="razoes um"><Entra className="rz esc"><p className="num"><Conta ate={14.3} casas={1} antes="$" depois="B"/></p><h3>Music owned by independent labels and artists</h3><p>46.7% of the recorded music market in 2023, says <a href="https://www.hypebot.com/independent-music-market-share/">MIDiA Research</a>.</p></Entra></div>
  <ol className="onde">{[['First', 'DJs, artists and independent labels.'], ['Then', 'Their listeners. Each copy is built to be signed to its buyer.'], ['Later', 'The majors, when they want to come.']].map(([t, o], i) => <li key={t}>
    <motion.span className="barra" initial={{scaleX: 0}} whileInView={{scaleX: 1}} viewport={{once: true, margin: '0px 0px -15% 0px'}} transition={{duration: .7, delay: i * .45, ease: 'easeInOut'}} style={{opacity: [1, .5, .2][i]}}/><Entra d={i * .3}><h3>{t}</h3><p>{o}</p></Entra></li>)}</ol></section>;

const Onde = () => <section className="wrap sec"><Entra><h2>Where we are</h2></Entra>
  <ol className="onde">{[['Today', 'Fork Studio is in public beta, on Mac and Windows.'], ['In testing', 'Labels, Manager, Events and Music.'], ['Next', 'Fork Core in all five, starting with one real event.']].map(([t, o], i) => <li key={t}>
    <motion.span className="barra" initial={{scaleX: 0}} whileInView={{scaleX: 1}} viewport={{once: true, margin: '0px 0px -15% 0px'}} transition={{duration: .7, delay: i * .45, ease: 'easeInOut'}} style={{opacity: [1, .5, .2][i]}}/><Entra d={i * .3}><h3>{t}</h3><p>{o}</p></Entra></li>)}</ol></section>;

/* As cinco apps: escolhe-se uma e veem-se os casos de uso. Sozinho, passa de caso em caso e de app em app ate alguem tocar */
const APPS = [
  {a: 'studio', n: 'Studio', e: 'In public beta', l: ['../download/', 'Download for Mac and Windows'], c: [['Find any project in seconds', 'Every Ableton project in one place, with its progress.'], ['Make the cover as you go', 'Pick a style and generate the art. In testing.'], ['Listen without opening Ableton', 'Play a project with EQ and pitch.']]},
  {a: 'labels', n: 'Labels', e: 'In testing', c: [['A demo arrives', 'The A&R listens and decides.'], ['From yes to release day', 'Every step of every release, in order.'], ['Nothing gets forgotten', 'Contracts, masters, artwork and stores on one checklist.']]},
  {a: 'manager', n: 'Manager', e: 'In testing', c: [['See what comes next', 'Gigs, invoices and posts on one page.'], ['One gig, one page', 'Fee, contract, rider and invoice together.'], ['Know who still owes you', 'Paid, sent and overdue, linked to each gig.']]},
  {a: 'events', n: 'Events', e: 'In testing', c: [['Plan the site', 'Stages, exits and capacity on one map.'], ['Book the line-up', 'Artists, times and fees, confirmed one by one.'], ['Keep the licenses in order', 'Each permit with its document and date.']]},
  {a: 'music', n: 'Music', e: 'In testing', c: [['Follow the artists you love', 'Their new releases, in one place.'], ['All your music together', 'What you have and what you buy, in one playlist.']]},
];
function Apps() {
  const ref = useRef(), vis = useInView(ref, {amount: .35}), [[i, j], ir] = useState([0, 0]), [so, setSo] = useState(true), app = APPS[i], foto = `img/${app.a}-${j + 1}.webp`;
  useEffect(() => { if (!vis || !so || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const t = setTimeout(() => ir(j + 1 < app.c.length ? [i, j + 1] : [(i + 1) % APPS.length, 0]), 4200); return () => clearTimeout(t); }, [vis, so, i, j]);
  useEffect(() => { if (vis) app.c.forEach((_, k) => { new Image().src = `img/${app.a}-${k + 1}.webp`; }); }, [vis, i]);
  const toca = (a, b) => { setSo(false); ir([a, b]); };
  return <section ref={ref} id="apps" className="wrap sec"><Entra><h2>Five apps. Pick one.</h2></Entra>
    <div className="escolhe" role="group" aria-label="Choose an app">{APPS.map((x, k) => <button key={x.a} aria-pressed={k === i} style={k === i && (x.a === 'manager' || x.a === 'music') ? {color: '#141414'} : undefined} onClick={() => toca(k, 0)}>
      {k === i && <motion.i layoutId="escolhida" style={{background: COR[x.a]}} transition={{type: 'spring', stiffness: 380, damping: 34}}/>}<span>{x.n}</span></button>)}</div>
    <div className="ecra"><AnimatePresence initial={false}><motion.img key={foto} src={foto} width="1800" height="1125" alt={`Fork ${app.n}: ${app.c[j][0]}`} initial={{opacity: 0, scale: 1.025}} animate={{opacity: 1, scale: 1}} exit={{opacity: 0}} transition={{duration: .55, ease: [.2, .7, .2, 1]}}/></AnimatePresence><span className="luzes" aria-hidden="true"><i/><i/><i/></span></div>
    <div className="casos">{app.c.map(([t, o], k) => <button key={app.a + k} aria-pressed={k === j} onClick={() => toca(i, k)}><i><motion.b key={`${i}${j}${so}`} style={{background: COR[app.a]}} initial={{scaleX: k === j && so ? 0 : +(k === j)}} animate={{scaleX: +(k === j)}} transition={{duration: k === j && so ? 4.2 : .2, ease: 'linear'}}/></i><strong>{t}</strong><span>{o}</span></button>)}</div>
    <p className="pe"><span>Fork {app.n}. {app.e}. Shown with sample data.</span><a className="bt" href={app.l ? app.l[0] : MAIL}>{app.l ? app.l[1] : `Ask to see ${app.n}`}</a></p></section>;
}

const Fim = () => <section className="preto fim"><div className="ondas" aria-hidden="true">{[0, 1, 2].map(i => <span key={i} style={{animationDelay: `${i * 1.1}s`}}/>)}<Garfo s={120}/></div>
  <Entra><h2>Help us put it together.</h2><a className="bt claro" href={MAIL}>Talk to us</a><p className="fonte">hello@forkgate.io</p></Entra></section>;

// /core e #core levam direto ao Core (a seccao so existe depois de o React desenhar)
const App = () => { useEffect(() => { if (location.hash === '#core') document.getElementById('core').scrollIntoView(); }, []); return <MotionConfig reducedMotion="user">
  <header><a className="logo" href="../" aria-label="Fork home"><Garfo s={28}/>Fork</a><a className="bt" href={MAIL}>Talk to us</a></header>
  <main><Abertura/><Problema/><Pares/><Entrada/><Nucleo/><Noite/><Volta/><Custo/><Inverso/><Investir/><Onde/><Apps/><Fim/></main></MotionConfig>; };
createRoot(document.getElementById('app')).render(<App/>);
