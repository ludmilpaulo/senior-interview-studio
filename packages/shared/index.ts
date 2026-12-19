// Import types only. The catalog itself is delivered by the authenticated Django API.
type CatalogFile = typeof import('../../backend/practice/catalog.json');
export type Question = CatalogFile['questions'][number];
export type Challenge = CatalogFile['challenges'][number];
export type Catalog = CatalogFile & { focus_presets: Record<string, Record<string, number>> };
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

export let technologies: string[] = [];
export let stages: string[] = [];
export let difficulties: string[] = [];
export let questions: Question[] = [];
export let challenges: Challenge[] = [];
export let focuses: string[] = [];
let presets: Catalog['focus_presets'] = {};
export function setCatalog(catalog: Catalog) {
  technologies = catalog.technologies;
  stages = catalog.stages;
  difficulties = catalog.difficulties;
  questions = catalog.questions;
  challenges = catalog.challenges;
  presets = catalog.focus_presets;
  focuses = Object.keys(presets);
}
export function focusPriorities(focus: string): Record<string, number> {
  return { ...(presets[focus] || presets['Full-stack'] || {}) };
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
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function api<T>(base: string, path: string, method = 'GET', data?: unknown, token?: string): Promise<T> {
  if (!base) throw new Error('Configure the Django API URL to continue.');
  let response: Response;
  try {
    response = await fetch(base.replace(/\/$/, '') + '/' + path.replace(/^\//, ''), {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  } catch { throw new Error('Cannot reach Django. Check the API URL and connection.'); }
  let result: { error?: string };
  try { result = await response.json(); } catch { throw new ApiError('The API returned an unexpected response.', response.status); }
  if (!response.ok) throw new ApiError(result.error || 'Request failed.', response.status);
  return result as T;
}
export async function loadWorkspace(base: string, token: string): Promise<StudioState> {
  const [catalog, state] = await Promise.all([
    api<Catalog>(base, 'catalog/', 'GET', undefined, token),
    api<StudioState>(base, 'state/', 'GET', undefined, token),
  ]);
  setCatalog(catalog);
  return state;
}
