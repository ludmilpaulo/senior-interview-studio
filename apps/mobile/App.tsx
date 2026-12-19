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
    <View style={styles.header}><View style={styles.brandRow}><View style={styles.brandMark}><Text style={styles.brandMarkText}>{'</>'}</Text></View><View><Text style={styles.brand}>Interview Studio</Text><Text style={styles.headerSub}>Senior practice workspace</Text></View></View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Sign out ${auth.username}`} onPress={signOut} style={styles.profileButton}><View style={styles.avatar}><Text style={styles.avatarText}>{auth.username.slice(0, 1).toUpperCase()}</Text></View></Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.navScroll} contentContainerStyle={styles.nav}>
      {pages.map(p => <Pressable key={p} accessibilityRole="button" onPress={() => setPage(p)} style={[styles.navItem, p === page && styles.navOn]}><Text style={[styles.navText, p === page && styles.chipTextOn]}>{p}</Text></Pressable>)}
    </ScrollView>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {!!message && <Text accessibilityRole="alert" style={styles.message}>{message}</Text>}
      {page === 'Overview' && <>
        <Title title="Your next strong interview starts here." sub="A focused plan for senior software engineering roles."/>
        <View style={styles.hero}><View style={styles.heroOrb}/><View style={styles.heroBadge}><Text style={styles.heroBadgeText}>✦  TODAY'S RECOMMENDATION</Text></View><Text style={styles.heroTitle}>{next.title}</Text>
          <Text style={styles.heroSub}>{next.tech}  ·  {next.difficulty}  ·  {next.stage}</Text><Action title="Start practice  →" onPress={() => practice(next)}/></View>
        <View style={styles.miniStats}><View style={styles.miniStat}><Text style={styles.miniStatValue}>{state.sessions.length}</Text><Text style={styles.miniStatLabel}>Mock sessions</Text></View><View style={styles.statDivider}/><View style={styles.miniStat}><Text style={styles.miniStatValue}>{state.attempts.length}</Text><Text style={styles.miniStatLabel}>Coding attempts</Text></View></View>
        <Card><View style={styles.sectionHeading}><View><Text style={styles.cardTitle}>Technology readiness</Text><Text style={styles.muted}>Confidence across your focus areas</Text></View><Text style={styles.sectionIcon}>↗</Text></View>
          {technologies.map(t => <View key={t} style={styles.topic}><View style={styles.row}><Text style={styles.topicName}>{t}</Text><Text style={styles.muted}>{readiness(state,t)}%</Text></View>
            <View style={styles.track}><View style={[styles.fill, { width: (readiness(state,t) + '%') as `${number}%` }]}/></View></View>)}
        </Card>
        <Card><View style={styles.sectionHeading}><View><Text style={styles.cardTitle}>Focus next</Text><Text style={styles.muted}>Quick review for your growth areas</Text></View><Text style={styles.sectionIcon}>◎</Text></View>{weak.map(t => <Action key={t} secondary title={t + '  ·  Review topic'} onPress={() => { setTech(t); setPage('Questions'); }}/>)}</Card>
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
  root: { flex: 1, backgroundColor: '#f5f7fb' },
  header: { backgroundColor: '#fff', paddingHorizontal: 18, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: '#e9edf4' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, brandMark: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#183d3a', alignItems: 'center', justifyContent: 'center' }, brandMarkText: { color: '#a5f3d0', fontSize: 17, fontWeight: '800' },
  brand: { color: '#172b2a', fontSize: 16, fontWeight: '800', letterSpacing: -.3 }, headerSub: { color: '#84918f', fontSize: 11, marginTop: 2 },
  profileButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }, avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#e8f2ee', alignItems: 'center', justifyContent: 'center' }, avatarText: { color: '#176353', fontWeight: '800' },
  navScroll: { flexGrow: 0, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e9edf4' }, nav: { paddingHorizontal: 14, paddingVertical: 10, gap: 7 },
  navItem: { minHeight: 40, justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 12 }, navOn: { backgroundColor: '#e8f4ef' },
  navText: { color: '#697874', fontWeight: '700', fontSize: 12 }, chipTextOn: { color: '#146151' },
  content: { padding: 18, gap: 14, paddingBottom: 48 }, heading: { gap: 6, marginBottom: 2 },
  title: { fontSize: 27, lineHeight: 33, color: '#172b2a', fontWeight: '800', letterSpacing: -.7 }, muted: { color: '#7a8985', fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#e7ece9', padding: 18, gap: 10, shadowColor: '#183d3a', shadowOpacity: .045, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#1c302e', letterSpacing: -.25 }, tag: { color: '#16725e', fontSize: 12, fontWeight: '800', letterSpacing: .2 },
  hero: { backgroundColor: '#123d38', borderRadius: 23, padding: 21, gap: 11, overflow: 'hidden' }, heroOrb: { position: 'absolute', width: 180, height: 180, right: -70, top: -75, borderRadius: 90, borderWidth: 1, borderColor: '#ffffff22', backgroundColor: '#ffffff08' },
  heroBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20, backgroundColor: '#ffffff18' }, heroBadgeText: { color: '#b8ead8', fontSize: 10, fontWeight: '800', letterSpacing: .8 },
  heroLabel: { color: '#b8ead8', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 21, lineHeight: 28, fontWeight: '800', maxWidth: 340 }, heroSub: { color: '#c4d9d3', fontSize: 13 },
  action: { minHeight: 48, backgroundColor: '#16725e', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  actionText: { color: '#fff', fontWeight: '800', fontSize: 14 }, secondary: { backgroundColor: '#eef5f1' }, secondaryText: { color: '#286052' },
  field: { gap: 7, marginVertical: 5 }, label: { fontSize: 12, fontWeight: '800', color: '#52645f', letterSpacing: .15 },
  input: { minHeight: 48, backgroundColor: '#fbfcfb', borderWidth: 1, borderColor: '#dce5e1', borderRadius: 13, paddingHorizontal: 13, paddingVertical: 11, color: '#1c302e', fontSize: 15 },
  multiline: { minHeight: 105, textAlignVertical: 'top' }, chips: { gap: 8, paddingVertical: 4 },
  chip: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 12, backgroundColor: '#f0f3f2' },
  chipOn: { backgroundColor: '#176c59' }, chipText: { color: '#5d6d68', fontSize: 12, fontWeight: '700' },
  topic: { gap: 7, marginVertical: 5 }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topicName: { fontSize: 14, fontWeight: '700', color: '#2a3d39' },
  track: { height: 8, backgroundColor: '#edf2ef', borderRadius: 8, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: '#28a47f', borderRadius: 8 },
  paragraph: { color: '#5c6f69', fontSize: 14, lineHeight: 22 }, timer: { fontSize: 32, fontWeight: '800', color: '#183d3a', fontVariant: ['tabular-nums'] },
  explain: { borderTopWidth: 1, borderColor: '#e8eeeb', paddingTop: 11, gap: 7 },
  code: { backgroundColor: '#172b2a', color: '#e6f4ee', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', padding: 11, borderRadius: 10 },
  message: { backgroundColor: '#e6f2ed', color: '#176151', padding: 12, borderRadius: 12 },
  miniStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: '#fff', borderColor: '#e7ece9', borderWidth: 1, borderRadius: 18, paddingVertical: 13 }, miniStat: { alignItems: 'center', gap: 2 }, miniStatValue: { color: '#183d3a', fontSize: 19, fontWeight: '800' }, miniStatLabel: { color: '#84918c', fontSize: 11, fontWeight: '600' }, statDivider: { width: 1, height: 28, backgroundColor: '#e7ece9' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }, sectionIcon: { color: '#14715c', fontSize: 21, fontWeight: '700' },
});
