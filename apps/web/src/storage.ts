import { api, initialState, type Auth, type StudioState, type Plan, type SessionInput, type Session, type AttemptInput, type Attempt } from '../../../packages/shared';

const GUEST = 'interview-studio-guest-v1';
const AUTH = 'interview-studio-auth-v1';
export const apiBase = import.meta.env.VITE_API_URL || (['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:8000/api' : '');
export function readGuest(): StudioState {
  try { const saved = localStorage.getItem(GUEST); return saved ? JSON.parse(saved) as StudioState : initialState(); }
  catch { return initialState(); }
}
export function writeGuest(state: StudioState) { localStorage.setItem(GUEST, JSON.stringify(state)); }
export function readAuth(): Auth | null {
  try { const value = sessionStorage.getItem(AUTH); return value ? JSON.parse(value) as Auth : null; } catch { return null; }
}
export function writeAuth(auth: Auth | null) {
  if (auth) sessionStorage.setItem(AUTH, JSON.stringify(auth)); else sessionStorage.removeItem(AUTH);
}
export const remote = {
  authenticate: (mode: 'login' | 'register', username: string, password: string) => api<Auth>(apiBase, 'auth/' + mode + '/', 'POST', { username, password }),
  state: (token: string) => api<StudioState>(apiBase, 'state/', 'GET', undefined, token),
  plan: (token: string, plan: Plan) => api<Plan>(apiBase, 'plan/', 'PUT', plan, token),
  session: (token: string, session: SessionInput) => api<Session>(apiBase, 'sessions/', 'POST', session, token),
  attempt: (token: string, attempt: AttemptInput) => api<Attempt>(apiBase, 'attempts/', 'POST', attempt, token),
};
