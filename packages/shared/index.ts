import catalog from './catalog.json';

export const technologies = catalog.technologies;
export const stages = catalog.stages;
export const difficulties = catalog.difficulties;
export const questions = catalog.questions;
export const challenges = catalog.challenges;
export type Question = typeof questions[number];
export type Challenge = typeof challenges[number];
export type Plan = {
  role: string; focus: string; notes: string;
  priorities: Record<string, number>; confidence: Record<string, number>;
};
export type SessionInput = {
  question_id: string; tech: string; stage: string; prompt: string;
  answer: string; feedback: string; confidence: number; duration_seconds: number;
};
export type Session = SessionInput & { id: number; created_at: string };
export type AttemptInput = {
  challenge_id: string; code: string; notes: string; duration_seconds: number;
};
export type Attempt = AttemptInput & { id: number; created_at: string };
export type StudioState = { plan: Plan; sessions: Session[]; attempts: Attempt[] };
export type Auth = { token: string; username: string };

export function focusPriorities(focus: string): Record<string, number> {
  const presets: Record<string, number[]> = {
    'Full-stack': [5, 5, 5, 3, 3, 4],
    Frontend: [5, 5, 2, 2, 5, 2],
    Backend: [2, 5, 5, 1, 1, 5],
    Mobile: [4, 5, 2, 5, 2, 2],
    'Data systems': [2, 4, 4, 1, 1, 5],
  };
  return Object.fromEntries(technologies.map((t, i) => [t, (presets[focus] || presets['Full-stack'])[i]]));
}
export function initialState(): StudioState {
  return {
    plan: {
      role: 'Senior Full-Stack Engineer', focus: 'Full-stack', notes: '',
      priorities: focusPriorities('Full-stack'),
      confidence: Object.fromEntries(technologies.map(t => [t, 0])),
    },
    sessions: [], attempts: [],
  };
}
export function readiness(state: StudioState, tech: string): number {
  const scores = state.sessions.filter(s => s.tech === tech).map(s => s.confidence * 20);
  return scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : (state.plan.confidence[tech] || 0);
}
export function recommended(state: StudioState): Question {
  const completed = new Set(state.sessions.map(s => s.question_id));
  return [...questions].sort((a, b) => {
    const score = (q: Question) => (completed.has(q.id) ? 1000 : 0) + readiness(state, q.tech) - (state.plan.priorities[q.tech] || 3) * 4;
    return score(a) - score(b);
  })[0];
}
export async function api<T>(base: string, path: string, method = 'GET', data?: unknown, token?: string): Promise<T> {
  if (!base) throw new Error('Configure the Django API URL to use an account.');
  const response = await fetch(base.replace(/\/$/, '') + '/' + path.replace(/^\//, ''), {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  let result: any;
  try { result = await response.json(); } catch { throw new Error('The API returned an unexpected response.'); }
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result as T;
}
