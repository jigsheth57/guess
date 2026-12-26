import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import ShinyText from '../rb/ShinyText.jsx';
import StarBorder from '../rb/StarBorder.jsx';
import GradientText from '../rb/GradientText.jsx';

const send = (cmd, extra = {}) => fetch('/api/cmd', { method: 'POST', body: JSON.stringify({ cmd, ...extra }) });
const CAT = { person: '🧑 PERSON', place: '📍 PLACE', movie: '🎬 MOVIE' };
const IN_GAME = ['countdown', 'playing', 'interlude', 'loading', 'paused'];

/* Fade/slide a view in whenever it appears. */
function View({ children, ...rest }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const kids = ref.current.children;
    const t = gsap.from(kids, { y: 28, opacity: 0, duration: 0.6, stagger: 0.07, ease: 'power3.out', clearProps: 'all' });
    return () => t.kill();
  }, []);
  return <div ref={ref} {...rest}>{children}</div>;
}

/* Tap feedback on the big buttons. */
function press(e) {
  gsap.fromTo(e.currentTarget, { scale: 0.94 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1,0.5)' });
}

export default function Host() {
  const [s, setS] = useState(null);
  const [names, setNames] = useState({ a: 'Team 1', b: 'Team 2' });

  // Display state arrives over SSE. The server re-sends it every second, so if nothing arrives for a
  // few seconds (or the stream errors) the connection is treated as down.
  useEffect(() => {
    const es = new EventSource('/api/events?role=host');
    let dead;
    const arm = () => { clearTimeout(dead); dead = setTimeout(() => setS(null), 4000); };
    es.addEventListener('state', e => { setS(JSON.parse(e.data)); arm(); });
    es.onerror = () => { clearTimeout(dead); setS(null); };
    arm();
    return () => { clearTimeout(dead); es.close(); };
  }, []);

  const live = !!s && s._age !== undefined && s._age < 4;
  const ph = s?.phase;
  const inGame = live && IN_GAME.includes(ph);
  const on = ph === 'playing';
  const view = !live ? 'wait' : ph === 'lobby' ? 'lobby' : inGame ? 'game' : ph === 'ended' ? 'end' : 'wait';
  const winner = s && (s.scoreA === s.scoreB ? "It's a tie!" : (s.scoreA > s.scoreB ? s.nameA : s.nameB) + ' wins!');

  const start = async () => {
    await send('names', { a: names.a || 'Team 1', b: names.b || 'Team 2' });
    send('start');
  };

  return (
    <div className="hwrap">
      <div className="hbar">
        <span>
          <i className={'dot' + (live ? ' on' : '')} />
          {s ? (live ? 'Connected to game screen' : 'Game screen not open') : 'No connection'}
          {live && !s.sound ? ' · 🔇 click TV screen once for sound' : ''}
        </span>
        <span>{inGame ? 'Round ' + s.round : ''}</span>
      </div>

      {view === 'wait' && (
        <View><div className="hmsg"><ShinyText text="Connecting to the game screen…" color="#9aa3c7" shineColor="#fff" speed={2.5} /></div></View>
      )}

      {view === 'lobby' && (
        <View key="lobby">
          <div className="hmsg"><GradientText colors={['#fff', '#ffd23f', '#ff6b3d', '#fff']} animationSpeed={6}>You're the host.</GradientText><br />Set team names, then start when everyone's ready.</div>
          <div className="names">
            <input value={names.a} onChange={e => setNames({ ...names, a: e.target.value })} placeholder="Team 1 name" maxLength={18} />
            <input value={names.b} onChange={e => setNames({ ...names, b: e.target.value })} placeholder="Team 2 name" maxLength={18} />
          </div>
          <StarBorder className="hb-star go" color="#34d399" backgroundColor="#16a34a" textColor="#fff" radius={14} duration={3} onClick={e => { press(e); start(); }}>▶ START GAME</StarBorder>
        </View>
      )}

      {view === 'game' && (
        <View key="game">
          <div className="card">
            <div className="cat"><span>{CAT[s.category] || ''}</span><span>{ph === 'playing' ? `worth ${s.points} pt${s.points > 1 ? 's' : ''}` : ''}</span></div>
            <div className="ans">{s.answer || '—'}</div>
            <div className="hint">{ph === 'countdown' ? 'Get ready…' : s.hint ? '(' + s.hint + ')' : ''}</div>
          </div>
          <div className="stats">
            <div><b>{s.timeLeft}</b><span>SECONDS</span></div>
            <div><b>{s.pct}%</b><span>REVEALED</span></div>
            <div><b>{s.scoreA} – {s.scoreB}</b><span>SCORE</span></div>
          </div>
          <div className="hbtns">
            <button className="hb a" disabled={!on} onClick={e => { press(e); send('correctA'); }}>✔ <span>{s.nameA}</span><small>+{s.points}</small></button>
            <button className="hb b" disabled={!on} onClick={e => { press(e); send('correctB'); }}>✔ <span>{s.nameB}</span><small>+{s.points}</small></button>
            <button className="hb skip" disabled={!on} onClick={e => { press(e); send('skip'); }}>⏭ Skip</button>
            <button className="hb skip" disabled={!(on || ph === 'paused')} onClick={e => { press(e); send('pause'); }}>{ph === 'paused' ? '▶ Resume' : '⏸ Pause'}</button>
          </div>
        </View>
      )}

      {view === 'end' && (
        <View key="end">
          <div className="hmsg"><b style={{ fontSize: 28 }}>{winner}</b><br />{s.scoreA} – {s.scoreB}</div>
          <StarBorder className="hb-star go" color="#34d399" backgroundColor="#16a34a" textColor="#fff" radius={14} duration={3} onClick={e => { press(e); send('start'); }}>↻ NEW GAME</StarBorder>
        </View>
      )}

      {(inGame || view === 'end') && (
        <div className="hbtns" style={{ marginTop: 22 }}>
          <button className="hb warn" style={{ gridColumn: '1/-1' }}
            onClick={() => confirm('Quit this game and go back to the lobby?') && send('reset')}>Quit to lobby</button>
        </div>
      )}
    </div>
  );
}
