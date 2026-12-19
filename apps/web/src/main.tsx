import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  technologies, stages, difficulties, questions, challenges, focuses, readiness, recommended, focusPriorities, loadWorkspace, ApiError,
  type StudioState, type Plan, type Auth, type Question, type SessionInput, type AttemptInput,
} from '../../../packages/shared';
import { apiBase, configuredEndpoint, saveEndpoint, readAuth, writeAuth, remote } from './storage';
import { Icon } from './icons';
import './styles.css';

type View = 'overview' | 'bank' | 'coding' | 'sessions' | 'review' | 'plan';
const nav: { id: View; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'bank', label: 'Question bank', icon: 'book' },
  { id: 'coding', label: 'Coding practice', icon: 'code' },
  { id: 'sessions', label: 'Mock sessions', icon: 'mic' },
  { id: 'review', label: 'Weak-area review', icon: 'review' },
  { id: 'plan', label: 'Role plan', icon: 'sliders' },
];
const short: Record<string, string> = { React: 'Re', TypeScript: 'TS', Django: 'Dj', 'React Native': 'RN', 'Tailwind CSS': 'Tw', PostgreSQL: 'Pg' };
const colors = ['#0e7490', '#2563eb', '#15803d', '#7c3aed', '#0891b2', '#496b9d'];
const date = (v: string) => new Date(v).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
function Button({ children, onClick, primary = false, disabled = false }: { children: React.ReactNode; onClick?: () => void; primary?: boolean; disabled?: boolean }) {
  return <button type="button" className={primary ? 'btn-primary' : 'btn'} onClick={onClick} disabled={disabled}>{children}</button>;
}
function Heading({ tag, title, description, action }: { tag: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{tag}</div><h1>{title}</h1><p className="muted">{description}</p></div>{action}</div>;
}
function App() {
  const [auth, setAuth] = useState<Auth | null>(readAuth);
  const [initial, setInitial] = useState<StudioState | null>(null);
  const [loading, setLoading] = useState(!!auth);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!auth) { setLoading(false); return; }
    let live = true;
    setLoading(true); setError('');
    loadWorkspace(apiBase, auth.token).then(s => { if (live) setInitial(s); }).catch(e => {
      if (!live) return;
      if (e instanceof ApiError && e.status === 401) { writeAuth(null); setAuth(null); setInitial(null); }
      setError(e instanceof Error ? e.message : 'Could not load Django data.');
    }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [auth, retry]);
  const signOut = () => { writeAuth(null); setAuth(null); setInitial(null); setError(''); };
  const signIn = async (mode: 'login' | 'register', username: string, password: string) => {
    const next = await remote.authenticate(mode, username, password);
    writeAuth(next); setAuth(next);
  };
  if (loading) return <main className="p-8"><p role="status">Loading your Django workspace…</p></main>;
  if (auth && initial) return <Workspace auth={auth} initial={initial} signOut={signOut}/>;
  if (auth) return <main className="p-8"><section className="card"><p role="alert">{error || 'Unable to load your workspace.'}</p>
    <Button primary onClick={() => setRetry(n => n + 1)}>Retry</Button> <Button onClick={signOut}>Sign out</Button></section></main>;
  return <Login signIn={signIn} initialError={error}/>;
}
function Login({ signIn, initialError }: { signIn: (m: 'login' | 'register', u: string, p: string) => Promise<void>; initialError: string }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState(''); const [password, setPassword] = useState('');
  const [endpoint, setEndpointValue] = useState(configuredEndpoint());
  const [error, setError] = useState(initialError); const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState(!apiBase);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await signIn(mode, username, password); } catch (e) { setError(e instanceof Error ? e.message : 'Sign in failed.'); }
    finally { setBusy(false); }
  };
  const configure = (e: React.FormEvent) => {
    e.preventDefault();
    try { saveEndpoint(endpoint); window.location.reload(); } catch (e) { setError(e instanceof Error ? e.message : 'Invalid URL.'); }
  };
  return <main className="min-h-screen grid place-items-center p-4"><section className="card w-full max-w-md">
    <div className="eyebrow">Interview Studio</div><h1 className="mt-2">{settings ? 'Connect Django' : mode === 'login' ? 'Sign in' : 'Create account'}</h1>
    <p className="muted mb-4">Your questions, plans and practice records come from Django.</p>
    <a className="link" href="https://ludmilpaulo.github.io/senior-interview-studio/privacy.html">Privacy policy</a>
    {error && <p role="alert" className="empty mb-3">{error}</p>}
    {settings ? <form onSubmit={configure}><label className="field">Django API URL<input type="url" required value={endpoint} onChange={e => setEndpointValue(e.target.value)} placeholder="https://your-api.example/api"/></label>
      <button className="btn-primary" type="submit">Connect API</button>
      {apiBase && <button className="link ml-3" type="button" onClick={() => setSettings(false)}>Cancel</button>}
    </form> : <>
      <form onSubmit={submit}>
        <label className="field">Username<input required autoComplete="username" value={username} onChange={e => setUsername(e.target.value)}/></label>
        <label className="field">Password<input required type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)}/></label>
        <button className="btn-primary" type="submit" disabled={busy}>{mode === 'login' ? 'Sign in' : 'Register'}</button>
        <button className="link ml-3" type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Create account' : 'Use existing account'}</button>
      </form>
      {!import.meta.env.DEV && !import.meta.env.VITE_API_URL && <button className="link mt-4" onClick={() => setSettings(true)}>Change API URL</button>}
    </>}
  </section></main>;
}
function Workspace({ auth, initial, signOut }: { auth: Auth; initial: StudioState; signOut: () => void }) {
  const [view, setView] = useState<View>(() => new URLSearchParams(window.location.search).has('delete') ? 'plan' : 'overview');
  const [state, setState] = useState<StudioState>(initial);
  const [selected, setSelected] = useState<Question | null>(null);
  const [filterTech, setFilterTech] = useState('All technologies');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 3500); };
  const navigate = (v: View) => { setView(v); window.scrollTo(0, 0); };
  const practice = (q: Question) => { setSelected(q); navigate('sessions'); };
  const reviewTech = (t: string) => { setFilterTech(t); navigate('bank'); };
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong.');
      if (e instanceof ApiError && e.status === 401) signOut();
    } finally { setBusy(false); }
  };
  const saveSession = (input: SessionInput) => run(async () => {
    const record = await remote.session(auth.token, input);
    setState(s => ({ ...s, sessions: [record, ...s.sessions] })); setSelected(null); toast('Session saved.');
  });
  const saveAttempt = (input: AttemptInput) => run(async () => {
    const record = await remote.attempt(auth.token, input);
    setState(s => ({ ...s, attempts: [record, ...s.attempts] })); toast('Challenge attempt saved.');
  });
  const savePlan = (plan: Plan) => run(async () => {
    const saved = await remote.plan(auth.token, plan);
    setState(s => ({ ...s, plan: saved })); toast('Role plan saved.');
  });
  const current = nav.find(n => n.id === view)!;
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-logo"><Icon name="code" width={24} height={24}/></div><div><strong>Interview Studio</strong><small>Senior workspace</small></div></div>
      <div className="nav-caption">Workspace</div>
      <nav aria-label="Workspace navigation" className="navigation">{nav.map(n =>
        <button key={n.id} className={view === n.id ? 'nav-active' : ''} onClick={() => { if (n.id === 'bank') setFilterTech('All technologies'); if (n.id === 'sessions') setSelected(null); navigate(n.id); }}><Icon name={n.icon}/><span>{n.label}</span></button>
      )}</nav>
      <div className="sidebar-note"><div className="flex items-center gap-2 text-slate-300"><Icon name="target" width={17} height={17}/> Target role</div><strong>{state.plan.role}</strong><button onClick={() => navigate('plan')}>Edit role plan</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{current.label}</b></div>
        <button className="account" onClick={signOut}><Icon name="user" width={17} height={17}/>{auth.username} · Sign out</button>
      </header>
      <div className="page">
        {view === 'overview' && <Overview state={state} go={navigate} practice={practice} reviewTech={reviewTech}/>}
        {view === 'bank' && <Bank tech={filterTech} setTech={setFilterTech} practice={practice}/>}
        {view === 'coding' && <Coding save={saveAttempt} busy={busy} attempts={state.attempts}/>}
        {view === 'sessions' && <Sessions selected={selected} state={state} save={saveSession} busy={busy}/>}
        {view === 'review' && <Review state={state} reviewTech={reviewTech} practice={practice}/>}
        {view === 'plan' && <>
          <RolePlan plan={state.plan} save={savePlan} busy={busy}/>
          <DeleteAccount busy={busy} remove={password => run(async () => { await remote.deleteAccount(auth.token, password); signOut(); })}/>
        </>}
      </div>
    </main>
    {notice && <div className="toast" role="status">{notice}</div>}
  </div>;
}
function DeleteAccount({ busy, remove }: { busy: boolean; remove: (password: string) => void }) {
  const [password, setPassword] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  return <section className="card mt-4"><h2>Delete account</h2>
    <p className="muted mb-3">Permanently delete your account, plans and practice records.</p>
    <form onSubmit={e => { e.preventDefault(); if (confirmed && password) remove(password); }}>
      <label className="field">Current password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}/></label>
      <label className="field"><span><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> I understand this cannot be undone</span></label>
      <button type="submit" className="btn" disabled={busy || !confirmed || !password}>Delete permanently</button>
    </form>
  </section>;
}
function Overview({ state, go, practice, reviewTech }: { state: StudioState; go: (v: View) => void; practice: (q: Question) => void; reviewTech: (t: string) => void }) {
  const next = recommended(state);
  const distinct = new Set(state.sessions.map(s => s.question_id).filter(Boolean)).size;
  const average = state.sessions.length ? (state.sessions.reduce((a, s) => a + s.confidence, 0) / state.sessions.length).toFixed(1) + '/5' : '—';
  const weak = [...technologies].sort((a, b) => readiness(state, a) - readiness(state, b)).slice(0, 3);
  return <>
    <Heading tag="Your preparation" title="Practice dashboard" description="Build confidence for senior engineering interviews."/>
    <div className="hero"><div className="hero-art" aria-hidden="true"><span/><span/><span/></div><div className="hero-content">
      <div className="hero-label"><Icon name="spark" width={15} height={15}/> Recommended practice</div>
      <h2>{next.title}</h2><p>{next.tech} · {next.difficulty} · {next.stage}</p>
      <Button primary onClick={() => practice(next)}>Practice question</Button>
    </div></div>
    <div className="stats">
      {[['Mock sessions', String(state.sessions.length), 'Saved reflections', 'mic'], ['Questions practised', String(distinct), 'Unique questions', 'book'], ['Confidence', average, 'Self-rated average', 'target'], ['Coding attempts', String(state.attempts.length), 'Saved challenges', 'code']].map(([label, value, hint, icon]) =>
        <div className="stat" key={label}><div className="stat-top"><span>{label}</span><i><Icon name={icon}/></i></div><strong>{value}</strong><small>{hint}</small></div>)}
    </div>
    <div className="dashboard-grid">
      <section className="card"><div className="card-heading"><div><h2>Technology readiness</h2><p className="muted">Based on your confidence ratings and role plan.</p></div><button className="link" onClick={() => go('plan')}>Edit plan</button></div>
        <div className="topic-list">{technologies.map((t, i) => <button className="topic-row" key={t} onClick={() => reviewTech(t)}>
          <span className="tech-mark" style={{ color: colors[i], background: colors[i] + '15' }}>{short[t]}</span>
          <b>{t}</b><span className="progress"><i style={{ width: readiness(state, t) + '%', background: colors[i] }}/></span><span className="pct">{readiness(state, t)}%</span>
        </button>)}</div>
      </section>
      <div className="stack"><section className="card"><div className="card-heading"><div><h2>Review priorities</h2><p className="muted">Start with the topics needing attention.</p></div></div>
        <div className="review-list">{weak.map(t => <div className="review-row" key={t}><div><b>{t}</b><small>{readiness(state, t) ? readiness(state, t) + '% confidence' : 'Not rated yet'}</small></div><button className="link" onClick={() => reviewTech(t)}>Review</button></div>)}</div>
      </section><section className="card"><div className="card-heading"><div><h2>Recent sessions</h2><p className="muted">Your latest reflections.</p></div><button className="link" onClick={() => go('sessions')}>View all</button></div>
        {state.sessions.length ? state.sessions.slice(0, 3).map(s => <div className="review-row" key={s.id}><div><b>{s.tech}</b><small>{s.prompt}</small></div><span className="pill">{s.confidence}/5</span></div>) : <p className="empty">No sessions yet. Practice a question to get started.</p>}
      </section></div>
    </div>
    <section className="card mt-4"><div className="card-heading"><div><h2>Practice formats</h2><p className="muted">Choose how you want to work today.</p></div></div><div className="quick-grid">
      {([['bank','book','Question bank','Explore guided prompts'],['coding','code','Timed coding','Save code and review explanations'],['sessions','mic','Mock session','Record answers and feedback']] as [View,string,string,string][]).map(([v, icon, title, desc]) =>
        <button className="quick" key={v} onClick={() => go(v)}><Icon name={icon}/><span><b>{title}</b><small>{desc}</small></span></button>)}
    </div></section>
  </>;
}
function Bank({ tech, setTech, practice }: { tech: string; setTech: (t: string) => void; practice: (q: Question) => void }) {
  const [difficulty, setDifficulty] = useState('All difficulties');
  const [stage, setStage] = useState('All stages');
  const [search, setSearch] = useState('');
  const [revealed, setRevealed] = useState<string[]>([]);
  const list = questions.filter(q => (tech === 'All technologies' || q.tech === tech) && (difficulty === 'All difficulties' || q.difficulty === difficulty) && (stage === 'All stages' || q.stage === stage) && (q.title + q.tech).toLowerCase().includes(search.toLowerCase()));
  return <><Heading tag="Practice library" title="Question bank" description="Filter senior interview prompts and reveal guided talking points."/>
    <div className="filters"><input aria-label="Search questions" placeholder="Search questions" value={search} onChange={e => setSearch(e.target.value)}/>
      <select aria-label="Technology" value={tech} onChange={e => setTech(e.target.value)}>{['All technologies', ...technologies].map(x => <option key={x}>{x}</option>)}</select>
      <select aria-label="Difficulty" value={difficulty} onChange={e => setDifficulty(e.target.value)}>{['All difficulties', ...difficulties].map(x => <option key={x}>{x}</option>)}</select>
      <select aria-label="Interview stage" value={stage} onChange={e => setStage(e.target.value)}>{['All stages', ...stages].map(x => <option key={x}>{x}</option>)}</select>
    </div>
    <p className="muted mb-3">{list.length} questions</p><div className="question-grid">{list.map(q => <article className="card question" key={q.id}>
      <div className="flex flex-wrap gap-2"><span className="pill">{q.tech}</span><span className="pill">{q.difficulty}</span><span className="pill">{q.stage}</span></div>
      <h3>{q.title}</h3>
      {revealed.includes(q.id) && <ul className="guidance">{q.guidance.map(g => <li key={g}>{g}</li>)}</ul>}
      <div className="flex flex-wrap gap-2 mt-4"><Button primary onClick={() => practice(q)}>Record answer</Button><Button onClick={() => setRevealed(v => v.includes(q.id) ? v.filter(x => x !== q.id) : [...v, q.id])}>{revealed.includes(q.id) ? 'Hide guidance' : 'Show guidance'}</Button></div>
    </article>)}</div>{!list.length && <p className="empty">No questions match these filters.</p>}
  </>;
}
function Coding({ save, busy, attempts }: { save: (a: AttemptInput) => void; busy: boolean; attempts: StudioState['attempts'] }) {
  const [id, setId] = useState(challenges[0].id);
  const challenge = challenges.find(c => c.id === id)!;
  const [code, setCode] = useState(''); const [notes, setNotes] = useState('');
  const [elapsed, setElapsed] = useState(0); const [start, setStart] = useState<number | null>(null);
  const [show, setShow] = useState(false);
  const seconds = elapsed + (start ? Math.floor((Date.now() - start) / 1000) : 0);
  const [, tick] = useState(0);
  useEffect(() => { if (!start) return; const timer = window.setInterval(() => tick(n => n + 1), 500); return () => clearInterval(timer); }, [start]);
  const remaining = Math.max(0, challenge.minutes * 60 - seconds);
  useEffect(() => {
    if (start && remaining === 0) { setElapsed(challenge.minutes * 60); setStart(null); }
  }, [start, remaining, challenge.minutes]);
  const pause = () => { if (start) { setElapsed(seconds); setStart(null); } else if (remaining) setStart(Date.now()); };
  const change = (value: string) => { setId(value); setStart(null); setElapsed(0); setCode(''); setNotes(''); setShow(false); };
  return <><Heading tag="Deliberate practice" title="Coding practice" description="Timebox a task, record your approach, and review each line."/>
    <div className="filters"><select aria-label="Choose challenge" value={id} onChange={e => change(e.target.value)}>{challenges.map(c => <option key={c.id} value={c.id}>{c.tech} · {c.title}</option>)}</select></div>
    <div className="dashboard-grid"><section className="card"><span className="pill">{challenge.tech} · {challenge.difficulty}</span><h2 className="mt-3">{challenge.title}</h2>
      <ul className="guidance">{challenge.requirements.map(r => <li key={r}>{r}</li>)}</ul>
      <div className="timer">{String(Math.floor(remaining / 60)).padStart(2, '0')}:{String(remaining % 60).padStart(2, '0')}</div>
      <div className="flex gap-2"><Button primary onClick={pause}>{start ? 'Pause timer' : 'Start timer'}</Button><Button onClick={() => { setStart(null); setElapsed(0); }}>Reset timer</Button></div>
      <label className="field mt-4">Your code<textarea className="code-editor" value={code} onChange={e => setCode(e.target.value)} placeholder="Write your solution here…"/></label>
      <label className="field">Notes<textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Trade-offs, tests, and next steps"/></label>
      <Button primary disabled={busy} onClick={() => save({ challenge_id: id, code, notes, duration_seconds: Math.min(seconds, 86400) })}>Save attempt</Button>
    </section><section className="card"><div className="card-heading"><div><h2>Line-by-line explanation</h2><p className="muted">Try the task before revealing the example.</p></div></div>
      <Button onClick={() => setShow(!show)}>{show ? 'Hide example' : 'Reveal example'}</Button>
      {show && <div className="explain-list">{challenge.lines.map((l, i) => <div key={i}><span>{i + 1}</span><div><code>{l.code}</code><p>{l.explanation}</p></div></div>)}</div>}
      <p className="muted mt-4">{attempts.filter(a => a.challenge_id === id).length} saved attempts for this challenge.</p>
    </section></div>
  </>;
}
function Sessions({ selected, state, save, busy }: { selected: Question | null; state: StudioState; save: (s: SessionInput) => void; busy: boolean }) {
  const [tech, setTech] = useState(selected?.tech || technologies[0]); const [stage, setStage] = useState(selected?.stage || stages[0]);
  const [prompt, setPrompt] = useState(selected?.title || ''); const [qid, setQid] = useState(selected?.id || '');
  const [answer, setAnswer] = useState(''); const [feedback, setFeedback] = useState(''); const [confidence, setConfidence] = useState(3);
  const [elapsed, setElapsed] = useState(0); const [started, setStarted] = useState<number | null>(null);
  const duration = elapsed + (started ? Math.floor((Date.now() - started) / 1000) : 0);
  const [, refreshClock] = useState(0);
  useEffect(() => {
    if (!started) return;
    const interval = window.setInterval(() => refreshClock(n => n + 1), 500);
    return () => clearInterval(interval);
  }, [started]);
  const chooseQuestion = (id: string) => {
    const q = questions.find(item => item.id === id);
    if (!q) { setQid(''); setPrompt(''); return; }
    setTech(q.tech); setStage(q.stage); setPrompt(q.title); setQid(q.id);
    setElapsed(0); setStarted(null);
  };
  useEffect(() => { if (selected) { setTech(selected.tech); setStage(selected.stage); setPrompt(selected.title); setQid(selected.id); } }, [selected]);
  const submit = () => {
    if (!prompt.trim()) return;
    save({ question_id: qid, tech, stage, prompt: prompt.trim(), answer, feedback, confidence, duration_seconds: Math.min(duration, 86400) });
  };
  return <><Heading tag="Answer and reflect" title="Mock sessions" description="Speak through a prompt, then record your answer and feedback."/>
    <section className="card"><h2>Record a session</h2><p className="muted mb-4">Use a question from the bank or enter your own prompt.</p>
      <label className="field">Choose a bank prompt<select value={qid} onChange={e => chooseQuestion(e.target.value)}>
        <option value="">Custom prompt</option>{questions.map(q => <option key={q.id} value={q.id}>{q.tech} · {q.title}</option>)}
      </select></label>
      <div className="flex flex-wrap items-center gap-3 mb-4"><span className="font-mono text-sm">Session time {String(Math.floor(duration / 60)).padStart(2, '0')}:{String(duration % 60).padStart(2, '0')}</span>
        <Button onClick={() => { if (started) { setElapsed(duration); setStarted(null); } else setStarted(Date.now()); }}>{started ? 'Pause' : 'Start timer'}</Button>
        <Button onClick={() => { setElapsed(0); setStarted(null); }}>Reset</Button>
      </div>
      <div className="form-grid"><label className="field">Technology<select value={tech} onChange={e => { setTech(e.target.value); setQid(''); }}>{technologies.map(t => <option key={t}>{t}</option>)}</select></label>
        <label className="field">Interview stage<select value={stage} onChange={e => setStage(e.target.value)}>{stages.map(t => <option key={t}>{t}</option>)}</select></label>
        <label className="field wide">Question or challenge<input value={prompt} maxLength={500} onChange={e => { setPrompt(e.target.value); setQid(''); }} placeholder="Enter a prompt"/></label>
        <label className="field wide">Your answer<textarea value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Capture your explanation and design choices…"/></label>
        <label className="field">Confidence<select value={confidence} onChange={e => setConfidence(Number(e.target.value))}>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n} / 5</option>)}</select></label>
        <label className="field">Feedback<textarea value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="One improvement for next time"/></label>
      </div>
      <Button primary disabled={busy || !prompt.trim()} onClick={submit}>Save session</Button>
    </section>
    <section className="card mt-4"><h2>Saved sessions</h2><p className="muted mb-3">Your answers and feedback are stored in this workspace.</p>
      {state.sessions.length ? state.sessions.map(s => <article className="history" key={s.id}><div className="flex flex-wrap gap-2"><span className="pill">{s.tech}</span><span className="pill">{s.confidence}/5</span><span className="muted">{date(s.created_at)}</span></div><h3>{s.prompt}</h3><p>{s.answer || 'No answer notes recorded.'}</p>{s.feedback && <p><b>Feedback</b> {s.feedback}</p>}</article>) : <p className="empty">No saved sessions yet.</p>}
    </section>
  </>;
}
function Review({ state, reviewTech, practice }: { state: StudioState; reviewTech: (t: string) => void; practice: (q: Question) => void }) {
  const weak = [...technologies].sort((a,b) => readiness(state,a) - readiness(state,b)).slice(0,3);
  return <><Heading tag="Focused review" title="Weak-area review" description="Revisit lower-confidence topics and record another attempt."/>
    <div className="question-grid">{weak.map(t => { const q = questions.find(x => x.tech === t)!; return <article className="card question" key={t}>
      <span className="pill">{readiness(state,t) ? readiness(state,t) + '% confidence' : 'Not rated yet'}</span><h3>{t}</h3><p className="muted">{q.title}</p>
      <div className="flex gap-2 mt-4"><Button primary onClick={() => practice(q)}>Record answer</Button><Button onClick={() => reviewTech(t)}>All questions</Button></div>
    </article>; })}</div>
  </>;
}
function RolePlan({ plan, save, busy }: { plan: Plan; save: (p: Plan) => void; busy: boolean }) {
  const [draft, setDraft] = useState<Plan>(() => structuredClone(plan));
  const [dirty, setDirty] = useState(false);
  useEffect(() => { setDraft(structuredClone(plan)); setDirty(false); }, [plan]);
  const update = (patch: Partial<Plan>) => { setDraft(d => ({ ...d, ...patch })); setDirty(true); };
  return <><Heading tag="Adapt your preparation" title="Role plan" description="Set your target role and the priority of each technology."/>
    <section className="card"><h2>Target role</h2><div className="form-grid mt-3">
      <label className="field">Role title<input value={draft.role} onChange={e => update({ role: e.target.value })} maxLength={150}/></label>
      <label className="field">Primary focus<select value={draft.focus} onChange={e => update({ focus: e.target.value, priorities: focusPriorities(e.target.value) })}>{focuses.map(x => <option key={x}>{x}</option>)}</select></label>
      <label className="field wide">Role notes<textarea value={draft.notes} onChange={e => update({ notes: e.target.value })} placeholder="Company context, interview date, or skills to emphasise"/></label>
    </div></section>
    <section className="card mt-4"><h2>Technology emphasis</h2><p className="muted mb-3">Changing focus sets suggested priorities. You can adjust them before saving.</p>
      {technologies.map(t => <div className="plan-row" key={t}><b>{t}</b>
        <label className="field">Priority<select value={draft.priorities[t]} onChange={e => update({ priorities: { ...draft.priorities, [t]: Number(e.target.value) } })}>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n} / 5</option>)}</select></label>
        <label className="field">Confidence<input type="number" min={0} max={100} value={draft.confidence[t]} onChange={e => update({ confidence: { ...draft.confidence, [t]: Math.min(100, Math.max(0, Number(e.target.value))) } })}/></label>
      </div>)}
      <Button primary disabled={busy || !dirty || !draft.role.trim()} onClick={() => save(draft)}>Save role plan</Button>
    </section>
  </>;
}
createRoot(document.getElementById('root')!).render(<App/>);
