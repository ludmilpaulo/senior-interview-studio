import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  api, ApiError, loadWorkspace, challenges, focuses, difficulties, questions, readiness, recommended, stages, technologies, focusPriorities,
  type Auth, type Plan, type Question, type StudioState, type SessionInput, type AttemptInput,
} from '../../packages/shared';

type Page = 'Overview' | 'Questions' | 'Coding' | 'Sessions' | 'Review' | 'Role plan';
const pages: Page[] = ['Overview', 'Questions', 'Coding', 'Sessions', 'Review', 'Role plan'];
const base = process.env.EXPO_PUBLIC_API_URL || 'https://kudya.pythonanywhere.com/api';
const authKey = 'studio-auth-v1';

function Action({ title, onPress, secondary = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.secondary, disabled && { opacity: .5 }]}>
    <Text style={[styles.actionText, secondary && styles.secondaryText]}>{title}</Text>
  </Pressable>;
}
function Field({ label, value, onChange, multiline = false, placeholder = '', secure = false }: {
  label: string; value: string; onChange: (s: string) => void; multiline?: boolean; placeholder?: string; secure?: boolean;
}) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} multiline={multiline}
      secureTextEntry={secure} autoCapitalize="none" placeholder={placeholder} style={[styles.input, multiline && styles.multiline]}/>
  </View>;
}
function Choice({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (s: string) => void }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
    {options.map(o => <Pressable key={o} accessibilityRole="button" onPress={() => onChange(o)} style={[styles.chip, value === o && styles.chipOn]}>
      <Text style={[styles.chipText, value === o && styles.chipTextOn]}>{o}</Text>
    </Pressable>)}
  </ScrollView></View>;
}
function Card({ children }: { children: React.ReactNode }) { return <View style={styles.card}>{children}</View>; }
function Title({ title, sub }: { title: string; sub: string }) {
  return <View style={styles.heading}><Text style={styles.title}>{title}</Text><Text style={styles.muted}>{sub}</Text></View>;
}

export default function App() {
  return <SafeAreaProvider><Root /></SafeAreaProvider>;
}

function Root() {
  const [auth, setAuth] = useState<Auth | null>(null);
  const [state, setState] = useState<StudioState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const saved = await SecureStore.getItemAsync(authKey);
        if (!saved || !base) return;
        const a = JSON.parse(saved) as Auth;
        if (live) setAuth(a);
        const s = await loadWorkspace(base, a.token);
        if (live) setState(s);
      } catch (e) {
        if (!live) return;
        if (e instanceof ApiError && e.status === 401) {
          await SecureStore.deleteItemAsync(authKey); setAuth(null);
        }
        setError(e instanceof Error ? e.message : 'Could not load Django data.');
      } finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  }, [retry]);
  const signIn = async () => {
    if (!base || busy) return;
    setBusy(true); setError('');
    try {
      const a = await api<Auth>(base, 'auth/' + (register ? 'register/' : 'login/'), 'POST', { username, password });
      const s = await loadWorkspace(base, a.token);
      await SecureStore.setItemAsync(authKey, JSON.stringify(a));
      setAuth(a); setState(s); setPassword('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign in failed.'); }
    finally { setBusy(false); }
  };
  const signOut = async () => {
    await SecureStore.deleteItemAsync(authKey);
    setAuth(null); setState(null); setError(''); setPassword('');
  };
  if (loading) return <SafeAreaView style={styles.root}><ActivityIndicator /></SafeAreaView>;
  if (auth && state) return <Workspace auth={auth} initial={state} signOut={signOut}/>;
  if (auth) return <SafeAreaView style={styles.root}><Card>
    <Text style={styles.message}>{error || 'Could not load your workspace.'}</Text>
    <Action title="Retry" onPress={() => { setLoading(true); setError(''); setRetry(n => n + 1); }}/>
    <Action secondary title="Sign out" onPress={signOut}/>
  </Card></SafeAreaView>;
  return <SafeAreaView style={styles.root}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <Title title={register ? 'Create account' : 'Sign in'} sub="Connect to your Django interview workspace."/>
      <Card>
        {!base && <Text style={styles.message}>Set EXPO_PUBLIC_API_URL to your Django HTTPS API URL.</Text>}
        {!!error && <Text accessibilityRole="alert" style={styles.message}>{error}</Text>}
        <Field label="Username" value={username} onChange={setUsername}/>
        <Field label="Password" value={password} onChange={setPassword} secure/>
        <Action title={register ? 'Register' : 'Sign in'} onPress={signIn} disabled={busy || !base}/>
        <Action secondary title={register ? 'Use existing account' : 'Create account'} onPress={() => { setRegister(!register); setError(''); }}/>
        <Action secondary title="Privacy policy" onPress={() => { void Linking.openURL('https://ludmilpaulo.github.io/senior-interview-studio/privacy.html'); }}/>
      </Card>
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}

function Workspace({ auth, initial, signOut }: { auth: Auth; initial: StudioState; signOut: () => void }) {
  const [page, setPage] = useState<Page>('Overview');
  const [state, setState] = useState<StudioState>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [tech, setTech] = useState('All'); const [difficulty, setDifficulty] = useState('All');
  const [stage, setStage] = useState('All'); const [search, setSearch] = useState('');
  const [reveal, setReveal] = useState('');
  const [selected, setSelected] = useState<Question | null>(null);
  const [challengeId, setChallengeId] = useState(challenges[0].id);
  const [code, setCode] = useState(''); const [notes, setNotes] = useState('');
  const [seconds, setSeconds] = useState(0); const [started, setStarted] = useState<number | null>(null);
  const [solution, setSolution] = useState(false);
  const [draft, setDraft] = useState<Plan>(initial.plan);
  const [deletePassword, setDeletePassword] = useState('');
  const challenge = challenges.find(c => c.id === challengeId)!;
  const elapsed = seconds + (started ? Math.floor((Date.now() - started) / 1000) : 0);
  const remaining = Math.max(0, challenge.minutes * 60 - elapsed);
  useEffect(() => {
    if (!started) return;
    const timer = setInterval(() => {
      if (Math.floor((Date.now() - started) / 1000) + seconds >= challenge.minutes * 60) {
        setSeconds(challenge.minutes * 60); setStarted(null);
      } else setSeconds(v => v);
      // Force a render while the wall-clock timer runs.
      setTick(v => v + 1);
    }, 500);
    return () => clearInterval(timer);
  }, [started, seconds, challenge.minutes]);
  const [, setTick] = useState(0);
  const notify = (m: string) => { setMessage(m); setTimeout(() => setMessage(''), 4000); };
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); } catch (e) { notify(e instanceof Error ? e.message : 'Request failed.'); if (e instanceof ApiError && e.status === 401) await signOut(); } finally { setBusy(false); }
  };
  const commit = async (next: StudioState) => {
    setState(next); setDraft(next.plan);
  };
  const practice = (q: Question) => { setSelected(q); setPage('Sessions'); };
  const saveSession = (input: SessionInput) => run(async () => {
    const record = await api<StudioState['sessions'][number]>(base, 'sessions/', 'POST', input, auth.token);
    await commit({ ...state, sessions: [record, ...state.sessions] }); notify('Session saved.'); setSelected(null);
  });
  const saveAttempt = () => run(async () => {
    const input: AttemptInput = { challenge_id: challengeId, code, notes, duration_seconds: Math.min(elapsed, 86400) };
    const record = await api<StudioState['attempts'][number]>(base, 'attempts/', 'POST', input, auth.token);
    await commit({ ...state, attempts: [record, ...state.attempts] }); notify('Attempt saved.');
  });
  const savePlan = () => run(async () => {
    const p = await api<Plan>(base, 'plan/', 'PUT', draft, auth.token);
    await commit({ ...state, plan: p }); notify('Role plan saved.');
  });
  const deleteAccount = () => Alert.alert('Delete account permanently?', 'Your account and all saved practice data will be deleted.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete permanently', style: 'destructive', onPress: () => run(async () => {
      await api(base, 'auth/delete/', 'POST', { password: deletePassword }, auth.token);
      await signOut();
    }) },
  ]);
  const changeChallenge = (id: string) => {
    setChallengeId(id); setCode(''); setNotes(''); setSeconds(0); setStarted(null); setSolution(false);
  };
  const weak = [...technologies].sort((a,b) => readiness(state,a) - readiness(state,b)).slice(0,3);
  const filtered = questions.filter(q => (tech === 'All' || q.tech === tech) && (difficulty === 'All' || q.difficulty === difficulty) && (stage === 'All' || q.stage === stage) && q.title.toLowerCase().includes(search.toLowerCase()));
  const next = recommended(state);
  return <SafeAreaView style={styles.root}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={styles.header}><View><Text style={styles.brand}>Interview Studio</Text><Text style={styles.muted}>Senior workspace</Text></View>
      <Pressable accessibilityRole="button" onPress={signOut} style={styles.chip}><Text style={styles.chipText}>{auth.username} · Sign out</Text></Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.navScroll} contentContainerStyle={styles.nav}>
      {pages.map(p => <Pressable key={p} accessibilityRole="button" onPress={() => setPage(p)} style={[styles.navItem, p === page && styles.navOn]}><Text style={[styles.navText, p === page && styles.chipTextOn]}>{p}</Text></Pressable>)}
    </ScrollView>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {!!message && <Text accessibilityRole="alert" style={styles.message}>{message}</Text>}
      {page === 'Overview' && <>
        <Title title="Practice dashboard" sub="Build confidence for senior engineering interviews."/>
        <View style={styles.hero}><Text style={styles.heroLabel}>RECOMMENDED PRACTICE</Text><Text style={styles.heroTitle}>{next.title}</Text>
          <Text style={styles.heroSub}>{next.tech} · {next.difficulty}</Text><Action title="Practice question" onPress={() => practice(next)}/></View>
        <Card><Text style={styles.cardTitle}>Your progress</Text><Text style={styles.muted}>{state.sessions.length} sessions · {state.attempts.length} coding attempts</Text>
          <Text style={styles.label}>Technology readiness</Text>
          {technologies.map(t => <View key={t} style={styles.topic}><View style={styles.row}><Text style={styles.topicName}>{t}</Text><Text style={styles.muted}>{readiness(state,t)}%</Text></View>
            <View style={styles.track}><View style={[styles.fill, { width: (readiness(state,t) + '%') as `${number}%` }]}/></View></View>)}
        </Card>
        <Card><Text style={styles.cardTitle}>Review priorities</Text>{weak.map(t => <Action key={t} secondary title={t + ' · Review'} onPress={() => { setTech(t); setPage('Questions'); }}/>)}</Card>
      </>}
      {page === 'Questions' && <>
        <Title title="Question bank" sub="Filter prompts and reveal guided talking points."/>
        <Field label="Search" value={search} onChange={setSearch} placeholder="Search questions"/>
        <Choice label="Technology" options={['All', ...technologies]} value={tech} onChange={setTech}/>
        <Choice label="Difficulty" options={['All', ...difficulties]} value={difficulty} onChange={setDifficulty}/>
        <Choice label="Stage" options={['All', ...stages]} value={stage} onChange={setStage}/>
        <Text style={styles.muted}>{filtered.length} questions</Text>
        {filtered.map(q => <Card key={q.id}><Text style={styles.tag}>{q.tech} · {q.difficulty} · {q.stage}</Text><Text style={styles.cardTitle}>{q.title}</Text>
          {reveal === q.id && q.guidance.map(g => <Text key={g} style={styles.paragraph}>• {g}</Text>)}
          <Action title="Record answer" onPress={() => practice(q)}/><Action secondary title={reveal === q.id ? 'Hide guidance' : 'Show guidance'} onPress={() => setReveal(reveal === q.id ? '' : q.id)}/>
        </Card>)}
      </>}
      {page === 'Coding' && <>
        <Title title="Coding practice" sub="Timebox a challenge and review each line."/>
        <Choice label="Challenge" options={challenges.map(c => c.id)} value={challengeId} onChange={changeChallenge}/>
        <Card><Text style={styles.tag}>{challenge.tech} · {challenge.difficulty}</Text><Text style={styles.cardTitle}>{challenge.title}</Text>
          {challenge.requirements.map(r => <Text key={r} style={styles.paragraph}>• {r}</Text>)}
          <Text style={styles.timer}>{String(Math.floor(remaining/60)).padStart(2,'0')}:{String(remaining%60).padStart(2,'0')}</Text>
          <Action title={started ? 'Pause timer' : 'Start timer'} disabled={!remaining} onPress={() => { if (started) { setSeconds(elapsed); setStarted(null); } else setStarted(Date.now()); }}/>
          <Action secondary title="Reset timer" onPress={() => { setSeconds(0); setStarted(null); }}/>
          <Field label="Your code" value={code} onChange={setCode} multiline/><Field label="Notes" value={notes} onChange={setNotes} multiline/>
          <Action title="Save attempt" onPress={saveAttempt} disabled={busy}/>
        </Card><Card><Text style={styles.cardTitle}>Line-by-line explanation</Text><Action secondary title={solution ? 'Hide example' : 'Reveal example'} onPress={() => setSolution(!solution)}/>
          {solution && challenge.lines.map((l,i) => <View key={i} style={styles.explain}><Text style={styles.code}>{i+1}  {l.code}</Text><Text style={styles.paragraph}>{l.explanation}</Text></View>)}
        </Card>
      </>}
      {page === 'Sessions' && <SessionScreen selected={selected} state={state} save={saveSession} busy={busy}/>}
      {page === 'Review' && <>
        <Title title="Weak-area review" sub="Revisit topics with the lowest confidence."/>
        {weak.map(t => { const q = questions.find(x => x.tech === t)!; return <Card key={t}><Text style={styles.tag}>{t} · {readiness(state,t)}%</Text>
          <Text style={styles.cardTitle}>{q.title}</Text><Action title="Record answer" onPress={() => practice(q)}/>
          <Action secondary title="Browse topic" onPress={() => { setTech(t); setPage('Questions'); }}/></Card>; })}
      </>}
      {page === 'Role plan' && <>
        <Title title="Role plan" sub="Adjust your target role and technology priorities."/>
        <Card><Field label="Target role" value={draft.role} onChange={role => setDraft(d => ({ ...d, role }))}/>
          <Choice label="Primary focus" options={focuses} value={draft.focus} onChange={focus => setDraft(d => ({ ...d, focus, priorities: focusPriorities(focus) }))}/>
          <Field label="Role notes" value={draft.notes} onChange={v => setDraft(d => ({ ...d, notes: v }))} multiline/>
        </Card><Card><Text style={styles.cardTitle}>Technology emphasis</Text>
          {technologies.map(t => <View key={t} style={styles.explain}><Text style={styles.topicName}>{t}</Text>
            <Choice label="Priority" options={['1','2','3','4','5']} value={String(draft.priorities[t])} onChange={v => setDraft(d => ({ ...d, priorities: { ...d.priorities, [t]: Number(v) } }))}/>
            <Field label="Starting confidence (0–100)" value={String(draft.confidence[t])} onChange={v => setDraft(d => ({ ...d, confidence: { ...d.confidence, [t]: Math.min(100, Math.max(0, Number(v) || 0)) } }))}/>
          </View>)}
          <Action title="Save role plan" onPress={savePlan} disabled={busy || !draft.role.trim()}/>
        </Card>
        <Card><Text style={styles.cardTitle}>Account and privacy</Text>
          <Action secondary title="Privacy policy" onPress={() => { void Linking.openURL('https://ludmilpaulo.github.io/senior-interview-studio/privacy.html'); }}/>
          <Field label="Confirm password to delete account" value={deletePassword} onChange={setDeletePassword} secure/>
          <Action title="Delete account" onPress={deleteAccount} disabled={busy || !deletePassword}/>
        </Card>
      </>}
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}
function SessionScreen({ selected, state, save, busy }: { selected: Question | null; state: StudioState; save: (s: SessionInput) => void; busy: boolean }) {
  const [tech, setTech] = useState(selected?.tech || technologies[0]); const [stage, setStage] = useState(selected?.stage || stages[0]);
  const [prompt, setPrompt] = useState(selected?.title || ''); const [qid, setQid] = useState(selected?.id || '');
  const [answer, setAnswer] = useState(''); const [feedback, setFeedback] = useState(''); const [confidence, setConfidence] = useState('3');
  const [seconds, setSeconds] = useState(0); const [started, setStarted] = useState<number | null>(null);
  const [, tick] = useState(0);
  const duration = seconds + (started ? Math.floor((Date.now() - started) / 1000) : 0);
  useEffect(() => {
    if (!started) return;
    const timer = setInterval(() => tick(n => n + 1), 500);
    return () => clearInterval(timer);
  }, [started]);
  const nextPrompt = () => {
    const pool = questions.filter(q => q.tech === tech && q.stage === stage);
    const q = pool.find(item => item.id !== qid) || pool[0];
    if (q) { setPrompt(q.title); setQid(q.id); setSeconds(0); setStarted(null); }
  };
  useEffect(() => { if (selected) { setTech(selected.tech); setStage(selected.stage); setPrompt(selected.title); setQid(selected.id); } }, [selected]);
  return <>
    <Title title="Mock sessions" sub="Record your answer, confidence, and feedback."/>
    <Card><Text style={styles.cardTitle}>Record a session</Text>
      <Choice label="Technology" options={technologies} value={tech} onChange={v => { setTech(v); setQid(''); }}/>
      <Choice label="Stage" options={stages} value={stage} onChange={setStage}/>
      <Action secondary title="Choose a matching prompt" onPress={nextPrompt}/>
      <Text style={styles.timer}>{String(Math.floor(duration/60)).padStart(2,'0')}:{String(duration%60).padStart(2,'0')}</Text>
      <Action secondary title={started ? 'Pause session timer' : 'Start session timer'} onPress={() => { if (started) { setSeconds(duration); setStarted(null); } else setStarted(Date.now()); }}/>
      <Field label="Prompt" value={prompt} onChange={v => { setPrompt(v); setQid(''); }}/>
      <Field label="Answer" value={answer} onChange={setAnswer} multiline/><Field label="Feedback" value={feedback} onChange={setFeedback} multiline/>
      <Choice label="Confidence" options={['1','2','3','4','5']} value={confidence} onChange={setConfidence}/>
      <Action title="Save session" disabled={busy || !prompt.trim()} onPress={() => save({ question_id: qid, tech, stage, prompt: prompt.trim(), answer, feedback, confidence: Number(confidence), duration_seconds: Math.min(duration, 86400) })}/>
    </Card>
    <Card><Text style={styles.cardTitle}>Saved sessions</Text>{state.sessions.length ? state.sessions.map(s => <View key={s.id} style={styles.explain}>
      <Text style={styles.tag}>{s.tech} · {s.confidence}/5</Text><Text style={styles.topicName}>{s.prompt}</Text><Text style={styles.paragraph}>{s.answer}</Text><Text style={styles.muted}>{s.feedback}</Text>
    </View>) : <Text style={styles.muted}>No sessions saved yet.</Text>}</Card>
  </>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f6fa' },
  header: { backgroundColor: '#14233a', padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: '#fff', fontSize: 20, fontWeight: '700' },
  navScroll: { flexGrow: 0, backgroundColor: '#243650' }, nav: { paddingHorizontal: 10, paddingVertical: 8, gap: 6 },
  navItem: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10 }, navOn: { backgroundColor: '#4264db' },
  navText: { color: '#c6d2e3', fontWeight: '600' }, chipTextOn: { color: '#fff' },
  content: { padding: 16, gap: 12, paddingBottom: 40 }, heading: { gap: 3, marginBottom: 4 },
  title: { fontSize: 27, color: '#17263b', fontWeight: '700' }, muted: { color: '#718096', fontSize: 13 },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e0e6ef', padding: 16, gap: 8 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#17263b' }, tag: { color: '#4264db', fontSize: 12, fontWeight: '700' },
  hero: { backgroundColor: '#263e82', borderRadius: 16, padding: 18, gap: 9 },
  heroLabel: { color: '#c4d1ff', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '700' }, heroSub: { color: '#d4dfff' },
  action: { backgroundColor: '#4264db', padding: 11, borderRadius: 10, alignItems: 'center', marginTop: 3 },
  actionText: { color: '#fff', fontWeight: '700' }, secondary: { backgroundColor: '#eef2fa' }, secondaryText: { color: '#344b75' },
  field: { gap: 6, marginVertical: 4 }, label: { fontSize: 13, fontWeight: '700', color: '#53657b' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d7dfea', borderRadius: 9, padding: 10, color: '#17263b' },
  multiline: { minHeight: 85, textAlignVertical: 'top' }, chips: { gap: 6, paddingVertical: 3 },
  chip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: '#eaf0fa' },
  chipOn: { backgroundColor: '#4264db' }, chipText: { color: '#344b75', fontSize: 12, fontWeight: '600' },
  topic: { gap: 5, marginVertical: 3 }, row: { flexDirection: 'row', justifyContent: 'space-between' },
  topicName: { fontSize: 14, fontWeight: '700', color: '#27374d' },
  track: { height: 7, backgroundColor: '#edf1f7', borderRadius: 8, overflow: 'hidden' },
  fill: { height: 7, backgroundColor: '#526fe0', borderRadius: 8 },
  paragraph: { color: '#52637b', fontSize: 14, lineHeight: 21 }, timer: { fontSize: 30, fontWeight: '700', color: '#17263b' },
  explain: { borderTopWidth: 1, borderColor: '#e6eaf0', paddingTop: 9, gap: 5 },
  code: { backgroundColor: '#17263b', color: '#e6efff', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', padding: 9, borderRadius: 7 },
  message: { backgroundColor: '#e4ebff', color: '#27448d', padding: 10, borderRadius: 8 },
});
