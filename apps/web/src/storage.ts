import { api, type Auth, type Plan, type SessionInput, type Session, type AttemptInput, type Attempt } from '../../../packages/shared';

const AUTH = 'interview-studio-auth-v2';
const ENDPOINT = 'interview-studio-api-url';
export function readAuth(): Auth | null {
  try { const value = sessionStorage.getItem(AUTH); return value ? JSON.parse(value) as Auth : null; } catch { return null; }
}
export function writeAuth(auth: Auth | null) {
  if (auth) sessionStorage.setItem(AUTH, JSON.stringify(auth)); else sessionStorage.removeItem(AUTH);
}
export function configuredEndpoint(): string {
  try { return localStorage.getItem(ENDPOINT) || ''; } catch { return ''; }
}
export function saveEndpoint(value: string) {
  const url = new URL(value.trim());
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) ||
      url.username || url.password || url.search || url.hash || !url.pathname.replace(/\/$/, '').endsWith('/api')) {
    throw new Error('Enter an HTTPS Django URL ending in /api (HTTP is allowed on localhost).');
  }
  localStorage.setItem(ENDPOINT, url.toString().replace(/\/$/, ''));
  writeAuth(null);
}
export const apiBase = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api' : (configuredEndpoint() || 'https://kudya.pythonanywhere.com/api'));
export const remote = {
  authenticate: (mode: 'login' | 'register', username: string, password: string) => api<Auth>(apiBase, 'auth/' + mode + '/', 'POST', { username, password }),
  deleteAccount: (token: string, password: string) => api<{ status: string }>(apiBase, 'auth/delete/', 'POST', { password }, token),
  plan: (token: string, plan: Plan) => api<Plan>(apiBase, 'plan/', 'PUT', plan, token),
  session: (token: string, session: SessionInput) => api<Session>(apiBase, 'sessions/', 'POST', session, token),
  attempt: (token: string, attempt: AttemptInput) => api<Attempt>(apiBase, 'attempts/', 'POST', attempt, token),
};
