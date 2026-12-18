import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ui, init, command } from './engine.js';
import RobotSvg from './RobotSvg.jsx';
import Aurora from '../rb/Aurora.jsx';
import GradientText from '../rb/GradientText.jsx';
import ShinyText from '../rb/ShinyText.jsx';
import StarBorder from '../rb/StarBorder.jsx';
import CountUp from '../rb/CountUp/CountUp.jsx';
import BlurText from '../rb/BlurText/BlurText.jsx';

/* Run a GSAP timeline when an element mounts; reverts cleanly on unmount. */
function useIntro(build, deps = []) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const ctx = gsap.context(() => build(ref.current), ref);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/* ---------- team panel ---------- */
function Team({ id, name, score, pop }) {
  const ref = useRef(null);
  const plus = useRef(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    gsap.from(ref.current, { y: 60, opacity: 0, duration: 0.9, ease: 'power3.out', delay: id === 'A' ? 0.1 : 0.25 });
  }, [id]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!pop || pop.team !== id) return;
    const el = ref.current;
    gsap.timeline()
      .to(el, { scale: 1.07, boxShadow: '0 0 6vw #ffd23f', duration: 0.25, ease: 'power2.out' })
      .to(el, { scale: 1, boxShadow: '0 0 0 #ffd23f00', duration: 0.8, ease: 'elastic.out(1,0.45)' });
    gsap.fromTo(plus.current, { opacity: 0, y: '3vh', scale: 0.6 },
      { keyframes: [{ opacity: 1, y: 0, scale: 1.25, duration: 0.3, ease: 'back.out(3)' }, { opacity: 0, y: '-6vh', duration: 1, delay: 0.5, ease: 'power1.in' }] });
  }, [pop, id]);
  return (
    <div className={'team ' + id.toLowerCase()} ref={ref}>
      <div className="plus" ref={plus}>{pop && pop.team === id ? '+' + pop.pts : ''}</div>
      <div className="name">{name}</div>
      <div className="score">
        <CountUp to={score} from={0} duration={0.9} trigger="load" mode="roll" />
      </div>
    </div>
  );
}

/* ---------- stage: managed imperatively by the engine, so React never re-renders it ---------- */
const Stage = memo(function Stage() {
  return (
    <div id="stageBox">
      <div id="stage">
        <img id="blur" alt="" />
        <canvas id="sharp" />
        <div id="robot" className="off"><RobotSvg /></div>
        <Banner />
      </div>
    </div>
  );
});

function Banner() {
  const { banner } = ui.use();
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!banner) return;
    const tl = gsap.timeline();
    tl.fromTo(ref.current, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out' })
      .from(ref.current.querySelector('small'), { y: 14, opacity: 0, duration: 0.4, ease: 'power2.out' }, '-=0.2');
    return () => tl.kill();
  }, [banner]);
  return (
    <div id="answerBanner" ref={ref} className={banner ? 'show' : ''}>
      {banner && <>{banner.answer}<small>{banner.sub}</small></>}
    </div>
  );
}

/* ---------- overlays ---------- */
function Lobby({ s }) {
  const ref = useIntro(root => {
    const q = gsap.utils.selector(root);
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from(q('.title'), { y: 50, opacity: 0, scale: 0.9, duration: 0.9 })
      .from(q('.sub'), { y: 24, opacity: 0, duration: 0.6 }, '-=0.45')
      .from(q('.btn-wrap'), { y: 24, opacity: 0, scale: 0.9, duration: 0.6, ease: 'back.out(2)' }, '-=0.3')
      .from(q('.qrcard'), { x: 80, opacity: 0, rotate: 4, duration: 0.8 }, '-=0.8');
    gsap.to(q('.qrcard'), { y: -8, duration: 2.4, ease: 'sine.inOut', repeat: -1, yoyo: true });
  });
  return (
    <div className="overlay show" id="lobby" ref={ref}>
      <div>
        <div className="title">
          <GradientText colors={['#ffffff', '#ffd23f', '#ff6b3d', '#ffd23f', '#ffffff']} animationSpeed={6}>GUESS</GradientText>
          <span> ?</span>
        </div>
        <div className="sub">Two teams. 120 seconds.<br />Name the blurry picture before the robot cleans it up!<br />
          <b>6 pts</b> under ⅓ revealed &nbsp;·&nbsp; <b>3 pts</b> under ⅔ &nbsp;·&nbsp; <b>1 pt</b> after</div>
        <div className="btn-wrap">
          <StarBorder className="btn-star" color="#ffd23f" radius={50} duration={3} onClick={() => command({ cmd: 'start' })}>
            ▶ START GAME
          </StarBorder>
        </div>
        <div id="hostStat" className={s.hostOk ? 'ok' : 'no'}>
          {s.hostOk ? '✅ Host connected' : <>📱 <ShinyText text="Waiting for host…" color="#fbbf24" shineColor="#fff7d6" speed={2.5} /></>}
        </div>
        <div id="empty">{s.empty}</div>
      </div>
      <div className="qrcard">
        <h3>Host: scan to join</h3>
        <div id="qr" dangerouslySetInnerHTML={{ __html: s.qr || '' }} />
        <p>{s.hostUrl}</p>
      </div>
    </div>
  );
}

function Countdown({ s }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const go = s.cd === 'GO!';
    gsap.fromTo(ref.current,
      { scale: go ? 0.4 : 1.8, opacity: 0, rotate: go ? -8 : 0 },
      { scale: 1, opacity: 1, rotate: 0, duration: go ? 0.5 : 0.45, ease: go ? 'back.out(3)' : 'power3.out' });
    if (!go) gsap.to(ref.current, { scale: 0.85, opacity: 0.6, duration: 0.5, delay: 0.45, ease: 'power1.in' });
  }, [s.cdN, s.cd]);
  return (
    <div className="overlay show" id="countdown">
      <div id="cdNum" ref={ref}>{s.cd}</div>
    </div>
  );
}

function Paused() {
  const ref = useIntro(root => gsap.from(root.firstChild, { scale: 0.7, opacity: 0, duration: 0.5, ease: 'back.out(2)' }));
  return <div className="overlay show" id="paused" ref={ref}><h1>⏸ PAUSED</h1></div>;
}

function End({ s }) {
  const ref = useIntro(root => {
    const q = gsap.utils.selector(root);
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from(q('.final > div'), { y: 80, opacity: 0, stagger: 0.18, duration: 0.8 }, 0.5)
      .from(q('.sub'), { opacity: 0, duration: 0.6 }, 1.2);
  });
  return (
    <div className="overlay show" id="end" ref={ref}>
      <h1><BlurText text={s.winner} trigger="load" animateBy="words" delay={150} /></h1>
      <div className="final">
        <div className="a"><span>{s.nameA}</span><b><CountUp to={s.scoreA} duration={1.6} delay={0.6} trigger="load" /></b></div>
        <div className="b"><span>{s.nameB}</span><b><CountUp to={s.scoreB} duration={1.6} delay={0.6} trigger="load" /></b></div>
      </div>
      <div className="sub">Host: tap “New game” on your phone &nbsp;(or press R)</div>
    </div>
  );
}

/* ---------- app ---------- */
export default function App() {
  const s = ui.use();
  const game = useRef(null);

  useEffect(() => {
    let off;
    init().then(f => { off = f; });
    return () => off && off();
  }, []);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.center > *', { y: -30, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out' });
    }, game);
    return () => ctx.revert();
  }, []);

  return (
    <>
      <div className="bg">
        <Aurora colorStops={['#2a3cff', '#ff6b3d', '#2ea0ff']} amplitude={1.1} blend={0.6} speed={0.6}
          height={0.5} brightness={0.9} mouseInteraction={false} dpr={1} paused={s.overlay === null} />
      </div>
      <div id="game" ref={game}>
        <Team id="A" name={s.nameA} score={s.scoreA} pop={s.pop} />
        <div className="center">
          <div className="timerwrap">
            <div id="timer" className={s.low ? 'low' : ''}>{s.seconds}<small>SECONDS</small></div>
            <div id="timebar"><i /></div>
          </div>
          <Stage />
          <div className="footer">
            <div id="cat">{s.category}</div>
            <div id="pts" className={s.points === 6 ? '' : 'p' + s.points}>{s.points} {s.points === 1 ? 'PT' : 'PTS'}</div>
            <div id="meter"><i /><b /><b /></div>
          </div>
        </div>
        <Team id="B" name={s.nameB} score={s.scoreB} pop={s.pop} />
      </div>
      <div id="round">{s.round ? 'Round ' + s.round : ''}</div>

      {s.overlay === 'lobby' && <Lobby s={s} />}
      {s.overlay === 'countdown' && <Countdown s={s} />}
      {s.overlay === 'paused' && <Paused />}
      {s.overlay === 'end' && <End s={s} />}
      {s.soundNeeded && <div id="sound">🔇 Click the screen once to enable sound</div>}
    </>
  );
}
