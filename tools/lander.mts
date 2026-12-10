#!/usr/bin/env node
/**
 * The queued lander (PLAN-build-regroup.md point 7; kickoffs/s205 row 1). It runs on NAS-LAB, is woken only by
 * Forgejo's webhooks, and checks and merges one pull request to master at a time. It keeps no state of its own:
 * every pass reads the open pull requests, their labels and its own comments, so a restart or a lost event heals
 * on the next event. No timer, no retry loop, no sleep: a failed step leaves the labels as they are.
 */
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHECKING_LABEL, SHA, forgejoClient, repositoryApi, type Label, type Pull, type Reply } from './land.mts';

export const LANDER_VERSION = '1.2.1';
/** The one status context the master rule requires. */
export const CONTEXT = 'ci / linux (pull_request)';
/** `freeze` marks a release freeze issue and `release` the release pull request (PLAN-lander-release-freeze r6, D1 and D3). */
export const LABELS = { queued: 'lander: queued', checking: CHECKING_LABEL, red: 'lander: red', held: 'lander: held',
  freeze: 'lander: freeze', release: 'lander: release' } as const;
const COLORS: Record<string, string> = { [LABELS.queued]: '#8caaee', [LABELS.checking]: '#e5c890', [LABELS.red]: '#e78284', [LABELS.held]: '#ca9ee6',
  [LABELS.freeze]: '#81c8be', [LABELS.release]: '#a6d189' };
const BODY_LIMIT = 5 * 1024 * 1024;
const USAGE = 'usage: node tools/lander.mts serve | reset <pull request number> | nudge';

/** `source`, when set, names where the secrets came from for the one start line; it never holds a value. */
export type Secrets = { token: string; webhook: string; source?: string };
type Comment = { id: number; body: string; user?: { login?: string } };
type Issue = { number: number; labels?: Label[]; pull_request?: unknown };
/** An open freeze issue with the lander's own comments on it, read once per pass. */
type Freeze = { number: number; said: string[] };
type Run = { id: number; index_in_repo: number; workflow_id: string; event: string; commit_sha: string;
  status: string; event_payload: string | { label?: { name?: string }; pull_request?: { number?: number } } };

/** The webhook signature: HMAC-SHA256 of the raw body, hex, compared in constant time. */
export function signatureValid(secret: string, body: Buffer, signature: string | undefined): boolean {
  if (!secret || !signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac('sha256', secret).update(body).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

/** The lander's folder in its Infisical project: CREDENTIAL is the Forgejo token, PASSWORD the webhook secret. */
const INFISICAL_ENVIRONMENT = 'prod';
const INFISICAL_FOLDER = '/forgejo-lander';

/**
 * The two secrets from Infisical, read at start and again after a Forgejo 401: a machine-identity sign-in
 * (universal auth) with the Client ID and Client Secret from the file LANDER_INFISICAL_IDENTITY_FILE names, then
 * one read of the folder. The address and the project are settings, never constants here. A refusal names the step
 * and the HTTP status only; no reply body, header, Client Secret, access token or value is ever printed.
 */
export async function readInfisicalSecrets(env: NodeJS.ProcessEnv = process.env): Promise<Secrets> {
  const address = env['LANDER_INFISICAL_URL'] ?? '';
  let base: URL | undefined;
  try { base = new URL(address); } catch { /* refused below */ }
  if (!base || !(base.protocol === 'https:' || (base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname))))
    throw Error('Set LANDER_INFISICAL_URL to the Infisical address: https://, or http:// only for 127.0.0.1 or localhost');
  const project = env['LANDER_INFISICAL_PROJECT'] ?? '';
  if (!project || /\s/.test(project)) throw Error('Set LANDER_INFISICAL_PROJECT to the Infisical project ID');
  const file = env['LANDER_INFISICAL_IDENTITY_FILE'] ?? '';
  if (!file) throw Error('Set LANDER_INFISICAL_IDENTITY_FILE to the file holding the Infisical Client ID and Client Secret');
  let identity: string[];
  try { identity = fs.readFileSync(file, 'utf8').split('\n'); } catch { throw Error(`The identity file ${file} could not be read`); }
  if (identity.length !== 2 || identity.some(line => !line || /\s/.test(line)))
    throw Error(`The identity file ${file} must hold exactly two lines, Client ID then Client Secret, with no whitespace and no trailing newline`);
  let [clientId, clientSecret] = identity as [string, string];
  identity = [];
  let accessToken = '';
  const call = async (step: string, route: string, init: RequestInit) => {
    let response: Response;
    try { response = await fetch(new URL(route, base!.origin), { ...init, redirect: 'error', signal: AbortSignal.timeout(30_000) }); }
    catch { throw Error(`Infisical ${step} got no answer (a network failure, a time-out or a redirect)`); }
    if (!response.ok) { await response.body?.cancel(); throw Error(`Infisical ${step} refused (HTTP ${response.status})`); }
    try { return { status: response.status, data: await response.json() as any }; }
    catch { throw Error(`Infisical ${step} answer is not JSON (HTTP ${response.status})`); }
  };
  try {
    const signIn = await call('sign-in', '/api/v1/auth/universal-auth/login', { method: 'POST',
      body: new URLSearchParams({ clientId, clientSecret }) });
    clientSecret = '';
    accessToken = typeof signIn.data?.accessToken === 'string' ? signIn.data.accessToken : '';
    if (!accessToken) throw Error(`Infisical sign-in answer holds no access token (HTTP ${signIn.status})`);
    const query = new URLSearchParams({ workspaceId: project, environment: INFISICAL_ENVIRONMENT, secretPath: INFISICAL_FOLDER });
    const read = await call('read', `/api/v3/secrets/raw?${query}`, { headers: { Authorization: `Bearer ${accessToken}` } });
    const list: unknown = read.data?.secrets;
    if (!Array.isArray(list)) throw Error(`Infisical read answer holds no secrets list (HTTP ${read.status})`);
    const pick = (key: string): string => {
      const found = list.filter(s => s?.secretKey === key);
      if (found.length !== 1) throw Error(`Infisical read: secret ${key} is ${found.length ? 'there more than once' : 'missing'} (HTTP ${read.status})`);
      if (found[0].secretValueHidden === true) throw Error(`Infisical read: secret ${key} is hidden from this identity (HTTP ${read.status})`);
      const value = found[0].secretValue;
      if (typeof value !== 'string' || !value || /\s/.test(value)) throw Error(`Infisical read: secret ${key} is empty or holds whitespace (HTTP ${read.status})`);
      return value;
    };
    return { token: pick('CREDENTIAL'), webhook: pick('PASSWORD'),
      source: `Infisical (identity file ${file}; sign-in HTTP ${signIn.status}; read HTTP ${read.status})` };
  } finally { clientId = ''; clientSecret = ''; accessToken = ''; }
}

export interface LanderOptions {
  repoUrl: string;
  login: string;
  readSecrets: () => Promise<Secrets>;
  say?: (line: string) => void;
}

/** Read bounded run pages and refuse a repeated run instead of looping on an ignored page parameter. */
export async function readAllRuns(get: (route: string) => Promise<unknown>): Promise<Run[]> {
  const runs: Run[] = [];
  const seen = new Set<number>();
  for (let page = 1; ; page++) {
    const reply = await get(`/actions/runs?limit=50&page=${page}`) as {workflow_runs?: Run[]; total_count?: number};
    if (!Array.isArray(reply?.workflow_runs) || !Number.isSafeInteger(reply.total_count) || reply.total_count! < 0)
      throw Error('Forgejo run list is invalid');
    for (const run of reply.workflow_runs) {
      if (!Number.isSafeInteger(run?.id) || run.id < 1) throw Error('Forgejo run list is invalid');
      if (seen.has(run.id)) throw Error('Forgejo run list repeated a run from an earlier page');
      seen.add(run.id); runs.push(run);
    }
    const total = reply.total_count!;
    if (runs.length === total) return runs;
    if (runs.length > total || reply.workflow_runs.length < 50)
      throw Error(`Forgejo run list count mismatch: received ${runs.length}, expected ${total}`);
  }
}

export function createLander(options: LanderOptions) {
  const { api } = repositoryApi(options.repoUrl);
  let secrets: Secrets | undefined;
  let stale = false;
  let accountMismatch = false;
  const scrub = (text: string) => {
    let out = text.replace(/[\r\n]+/g, ' ');
    for (const value of [secrets?.token, secrets?.webhook]) if (value) out = out.split(value).join('[redacted]');
    return out;
  };
  const say = (line: string) => (options.say ?? console.log)(scrub(`lander: ${line}`));
  const repo = forgejoClient(api, () => secrets?.token ?? '');
  // A 401 marks the secrets stale; the next pass signs in to Infisical and reads them again.
  const request = async (route: string, method = 'GET', body?: object, text = false): Promise<Reply> => {
    if (accountMismatch) throw Error('LANDER_LOGIN mismatch; no further writes until restarted');
    let reply: Reply;
    if (text) {
      const response = await fetch(api + route, { method, redirect: 'error', signal: AbortSignal.timeout(30_000),
        headers: { Authorization: `token ${secrets?.token ?? ''}` } });
      reply = { code: response.status, ok: response.ok, data: null, text: await response.text() };
    } else reply = await repo.request(route, method, body);
    if (reply.code === 401) { stale = true; throw Error(`Forgejo refused the token (HTTP 401) on ${method} ${route}; secrets read again on the next event`); }
    return reply;
  };
  const get = async (route: string) => {
    const reply = await request(route);
    if (!reply.ok) throw Error(`Forgejo read refused (HTTP ${reply.code}) on ${route}`);
    return reply.data;
  };
  const must = async (what: string, route: string, method: string, body?: object) => {
    const reply = await request(route, method, body);
    if (!reply.ok) throw Error(`${what} refused (HTTP ${reply.code})`);
    return reply;
  };
  const me = options.login;
  let labelIds = new Map<string, number>();

  async function ensureSecrets(): Promise<void> {
    if (secrets && !stale) return;
    secrets = await options.readSecrets();
    stale = false;
  }
  async function ensureLabels(): Promise<void> {
    if (Object.values(LABELS).every(name => labelIds.has(name))) return;
    const found = new Map<string, number>();
    for (let page = 1; ; page++) {
      const list = await get(`/labels?limit=50&page=${page}`) as Label[];
      if (!Array.isArray(list)) throw Error('Forgejo label list is invalid');
      for (const label of list) found.set(label.name, label.id);
      if (list.length < 50) break;
    }
    for (const name of Object.values(LABELS)) if (!found.has(name)) {
      const made = await must(`Creating label '${name}'`, '/labels', 'POST', { name, color: COLORS[name], description: 'Set by the queued lander' });
      found.set(name, (made.data as Label).id);
      say(`created label '${name}'`);
    }
    labelIds = found;
  }
  const addLabel = (n: number, name: string) => must(`Adding '${name}' to ${n}`, `/issues/${n}/labels`, 'POST', { labels: [labelIds.get(name)] });
  const removeLabel = (n: number, name: string) => must(`Removing '${name}' from ${n}`, `/issues/${n}/labels/${labelIds.get(name)}`, 'DELETE');
  const comment = async (n: number, body: string) => {
    const reply = await must(`Commenting on ${n}`, `/issues/${n}/comments`, 'POST', { body });
    const login = reply.data?.user?.login;
    if (login !== me) {
      accountMismatch = true;
      say(`LANDER_LOGIN ${me} is not this token's account (${login ?? 'unnamed'}); no further writes until restarted`);
      throw Error('LANDER_LOGIN mismatch; no further writes until restarted');
    }
    say(`#${n} ${body}`);
  };
  const has = (pull: Pull, name: string) => !!pull.labels?.some(l => l.name === name);
  async function myCommentRows(n: number): Promise<Comment[]> {
    const bodies: Comment[] = [];
    for (let page = 1; ; page++) {
      const list = await get(`/issues/${n}/comments?limit=50&page=${page}`) as Comment[];
      if (!Array.isArray(list)) throw Error('Forgejo comment list is invalid');
      for (const c of list) if (c.user?.login === me && typeof c.body === 'string') bodies.push(c);
      if (list.length < 50) break;
    }
    return bodies;
  }
  const myComments = async (n: number) => (await myCommentRows(n)).map(c => c.body);
  const lastMatch = (bodies: string[], pattern: RegExp) => {
    for (let i = bodies.length - 1; i >= 0; i--) { const m = pattern.exec(bodies[i]!); if (m) return { index: i, match: m }; }
    return undefined;
  };
  async function openPulls(): Promise<Pull[]> {
    const all: Pull[] = [];
    for (let page = 1; ; page++) {
      const list = await get(`/pulls?state=open&base=master&limit=50&page=${page}`) as Pull[];
      if (!Array.isArray(list)) throw Error('Forgejo pull request list is invalid');
      all.push(...list.filter(p => p.base?.ref === 'master' && Number.isInteger(p.number) && SHA.test(p.head?.sha ?? '')));
      if (list.length < 50) break;
    }
    return all.sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || a.number - b.number);
  }
  async function masterAhead(head: string): Promise<boolean> {
    const compare = await get(`/compare/${head}...master`) as { total_commits: number };
    if (!Number.isInteger(compare?.total_commits) || compare.total_commits < 0) throw Error('Forgejo comparison is invalid');
    return compare.total_commits > 0;
  }
  async function stop(pull: Pull, kind: 'held' | 'red', why: string): Promise<void> {
    await comment(pull.number, `lander: ${kind} ${pull.head.sha}: ${why}`);
    if (!has(pull, LABELS[kind])) await addLabel(pull.number, LABELS[kind]);
    if (has(pull, LABELS.checking)) await removeLabel(pull.number, LABELS.checking);
  }
  const hold = (pull: Pull, why: string) => stop(pull, 'held', why);
  // Return whether this pull was held so the caller can advance the queue.
  async function updateByRebase(pull: Pull): Promise<boolean> {
    const updated = await request(`/pulls/${pull.number}/update?style=rebase`, 'POST');
    if (updated.ok) {
      await comment(pull.number, `lander: updated ${pull.head.sha} onto master by rebase`);
      return false;
    }
    const reason = updated.code === 409
      ? 'cannot rebase onto master (HTTP 409): the branch contains a merge commit or conflicts; replay the changes as plain commits on a fresh branch from origin/master'
      : `update refused (HTTP ${updated.code})`;
    await hold(pull, reason);
    return true;
  }
  const allRuns = () => readAllRuns(get);
  const highest = (runs: Run[]) => Math.max(0, ...runs.map(r => r.index_in_repo));
  /** Judge logs by the chosen run's id. Unreadable logs fail closed as a test result. */
  async function leftResult(run: Run): Promise<boolean> {
    if (run.status === 'cancelled') return false;
    try {
      const jobs = await get(`/actions/runs/${run.id}/jobs`) as { id: number }[];
      if (!Array.isArray(jobs) || !jobs.length) return true;
      for (const job of jobs) {
        if (!Number.isSafeInteger(job.id) || job.id <= 0) return true;
        const log = await request(`/actions/jobs/${job.id}/logs`, 'GET', undefined, true);
        if (!log.ok || /--- result\.json\r?\n(?:\d{4}-\d\d-\d\dT[\d:.]+Z )?\{/.test(log.text)) return true;
      }
      return false;
    } catch (error) { if (stale) throw error; return true; }
  }

  /**
   * The open issues labelled `lander: freeze` (D1), oldest first. Every refused read, 404 included, stops the pass
   * before it starts, updates or merges anything: a freshly started lander cannot tell a missing list from a
   * confirmed freeze it has not read yet, so it fails closed (s243-r2).
   */
  async function freezeIssues(): Promise<Issue[]> {
    const all: Issue[] = [];
    const seen = new Set<number>();
    for (let page = 1; ; page++) {
      const route = `/issues?state=open&type=issues&labels=${encodeURIComponent(LABELS.freeze)}&limit=50&page=${page}`;
      const reply = await request(route);
      if (!reply.ok) throw Error(`Forgejo read refused (HTTP ${reply.code}) on ${route}`);
      const list = reply.data as Issue[];
      if (!Array.isArray(list)) throw Error('Forgejo issue list is invalid');
      for (const issue of list) {
        if (!Number.isSafeInteger(issue?.number)) throw Error('Forgejo issue list is invalid');
        if (seen.has(issue.number)) throw Error('Forgejo issue list repeated an issue from an earlier page');
        seen.add(issue.number);
        if (!issue.pull_request && issue.labels?.some(l => l.name === LABELS.freeze)) all.push(issue);
      }
      if (list.length < 50) break;
    }
    return all.sort((a, b) => a.number - b.number);
  }
  /**
   * D5: an open freeze issue whose `lander: release #n` pull request is merged gets one thaw comment and is closed.
   * Re-read on every pass, so a failed close, a restart or a merge made by someone else is finished by the next pass.
   */
  async function thaw(freeze: Freeze): Promise<boolean> {
    const released = new Set(freeze.said.flatMap(body => { const m = /^lander: release #(\d+)$/.exec(body); return m ? [Number(m[1])] : []; }));
    for (const n of released) {
      const pull = await get(`/pulls/${n}`) as { merged?: boolean; merge_commit_sha?: string | null };
      if (pull?.merged !== true) continue;
      if (!freeze.said.some(body => body.startsWith('lander: thawed by merge of #')))
        await comment(freeze.number, `lander: thawed by merge of #${n} ${pull.merge_commit_sha ?? 'with no merge commit named'}`);
      await must(`Closing freeze issue ${freeze.number}`, `/issues/${freeze.number}`, 'PATCH', { state: 'closed' });
      say(`closed freeze issue #${freeze.number}`);
      return true;
    }
    return false;
  }
  /**
   * A pass while a freeze is requested (D1, D3, D4). The lander confirms the freeze on each open freeze issue, starts
   * a run only for the single `lander: release` pull request, and never demotes, merges or starts another run for any
   * other pull request: one already checking keeps its run, is judged as today, and a green result waits.
   * The window between each fresh read and its write is accepted because only deskpost-lead moves the release label
   * under the release route (`deskpost-release`).
   */
  async function frozenPass(pulls: Pull[], queue: Pull[], freezes: Freeze[]): Promise<boolean> {
    const requireSoleRelease = async (number: number) => {
      const marked = (await openPulls()).filter(p => has(p, LABELS.release));
      if (marked.length !== 1 || marked[0]?.number !== number)
        throw Error(`pull request #${number} is no longer the sole marked release`);
    };
    const runs = await allRuns();
    for (const freeze of freezes) if (!freeze.said.some(body => /^lander: frozen after run \d+$/.test(body)))
      await comment(freeze.number, `lander: frozen after run ${highest(runs)}`);
    const releases = pulls.filter(p => has(p, LABELS.release));
    let head: Pull | undefined;
    if (releases.length > 1) {
      const body = `lander: several release pull requests: ${releases.map(p => `#${p.number}`).join(', ')}; leave the label on one`;
      for (const freeze of freezes) if (!freeze.said.includes(body)) await comment(freeze.number, body);
    } else if (releases.length === 1) {
      const release = releases[0]!;
      // Every open freeze issue names the release before any run request or merge for it; D5's thaw reads this.
      for (const freeze of freezes) if (!freeze.said.includes(`lander: release #${release.number}`)) {
        await requireSoleRelease(release.number);
        await comment(freeze.number, `lander: release #${release.number}`);
      }
      if (queue.includes(release)) head = release;
    }
    let advanced = false;
    for (const pull of queue) {
      if (pull === head || has(pull, LABELS.checking)) {
        if (await act(pull, runs, pull !== head, pull === head ? requireSoleRelease : undefined)) advanced = true;
        continue;
      }
      const body = `lander: frozen behind issue #${freezes[0]!.number} at ${pull.head.sha}`;
      if (!has(pull, LABELS.queued)) await addLabel(pull.number, LABELS.queued);
      if (!(await myComments(pull.number)).includes(body)) await comment(pull.number, body);
    }
    return advanced;
  }

  /** One pass: read every open pull request to master and act on the head of the queue. */
  async function pass(): Promise<boolean> {
    if (accountMismatch) return false;
    await ensureSecrets();
    await ensureLabels();
    const pulls = await openPulls();
    // A new head on a red pull request clears red; it rejoins the queue by age.
    for (const pull of pulls.filter(p => has(p, LABELS.red))) {
      const red = lastMatch(await myComments(pull.number), /^lander: red ([a-f0-9]{40})/);
      if (red && red.match[1] !== pull.head.sha) {
        await removeLabel(pull.number, LABELS.red);
        pull.labels = pull.labels!.filter(l => l.name !== LABELS.red);
        await comment(pull.number, `lander: rejoined at ${pull.head.sha} (red was ${red.match[1]})`);
      }
    }
    for (const pull of pulls.filter(p => has(p, LABELS.held))) {
      const held = lastMatch(await myComments(pull.number), /^lander: held ([a-f0-9]{40}): (.*)/);
      const reason = /^(retry limit|run budget)\b/.exec(held?.match[2] ?? '')?.[1];
      if (held && held.match[1] !== pull.head.sha && reason) {
        await removeLabel(pull.number, LABELS.held);
        pull.labels = pull.labels!.filter(l => l.name !== LABELS.held);
        await comment(pull.number, `lander: rejoined at ${pull.head.sha} (${reason} was ${held.match[1]})`);
      }
    }
    const queue = pulls.filter(p => !has(p, LABELS.red) && !has(p, LABELS.held));
    const freezes: Freeze[] = [];
    for (const issue of await freezeIssues()) freezes.push({ number: issue.number, said: await myComments(issue.number) });
    let thawed = false;
    for (const freeze of freezes) if (await thaw(freeze)) thawed = true;
    if (thawed) return true; // the next pass, at once, reads what is still frozen
    if (freezes.length) return frozenPass(pulls, queue, freezes);
    const checkingPulls = [];
    for (const pull of queue.filter(p => has(p, LABELS.checking))) {
      const requests = (await myCommentRows(pull.number)).filter(c => /^lander: run-request [a-f0-9]{40} #\d+ after run \d+$/.test(c.body));
      checkingPulls.push({ pull, requested: requests.at(-1)?.id ?? Infinity });
    }
    checkingPulls.sort((a, b) => a.requested - b.requested);
    const head = checkingPulls[0]?.pull ?? queue[0];
    for (const pull of queue.filter(p => p !== head)) {
      const demoted = has(pull, LABELS.checking);
      if (demoted) await removeLabel(pull.number, LABELS.checking);
      if (!has(pull, LABELS.queued)) await addLabel(pull.number, LABELS.queued);
      if (demoted || !has(pull, LABELS.queued)) await comment(pull.number, `lander: queued behind #${head!.number}`);
    }
    if (!head) return false;
    return act(head);
  }

  /**
   * Judge the head's run and act on it. With `withhold` (an unmarked pull request while frozen, D4) every judgment
   * stands (attribution, holds, red) but the lander starts, updates and merges nothing; a green run gets one comment.
   */
  async function act(head: Pull, known?: Run[], withhold = false, requireSoleRelease?: (number: number) => Promise<void>): Promise<boolean> {
    const n = head.number, H = head.head.sha;
    const mine = await myComments(n);
    const resetAt = lastMatch(mine, new RegExp(`^lander: reset ${H} after run (\\d+)$`));
    const R0 = Number(resetAt?.match[1] ?? 0);
    // R is the highest run index seen when this request was written. Only runs after R can belong to it.
    const requests = mine.slice((resetAt?.index ?? -1) + 1).flatMap(body => {
      const match = new RegExp(`^lander: run-request ${H} #(\\d+) after run (\\d+)$`).exec(body);
      return match ? [{ k: Number(match[1]), R: Number(match[2]) }] : [];
    });
    const runs = known ?? await allRuns();
    const pullRuns = runs.flatMap(run => {
      if (run.workflow_id !== 'ci.yml' || run.event !== 'pull_request') return [];
      let payload: Exclude<Run['event_payload'], string>;
      try { payload = typeof run.event_payload === 'string' ? JSON.parse(run.event_payload) : run.event_payload; }
      catch { return []; }
      return payload?.pull_request?.number === n ? [{ run, label: payload.label?.name }] : [];
    });
    const own = pullRuns.flatMap(({ run, label }) =>
      run.commit_sha === H && run.index_in_repo > R0 && label === LABELS.checking ? [run] : []);
    const latest = requests.at(-1);
    const candidates = latest ? own.filter(run => run.index_in_repo > latest.R) : own;
    if (candidates.length > 1) {
      await hold(head, `attribution: runs ${candidates.map(r => r.index_in_repo).sort((a, b) => a - b).join(', ')} after request #${latest?.k ?? 0}`);
      return true;
    }
    const row = candidates[0];
    const checking = has(head, LABELS.checking);
    const result = row?.status ?? '';
    let start = !checking || (!latest && !row);
    const returnedByRun = latest && pullRuns.some(({ run }) => run.index_in_repo > latest.R && run.commit_sha !== H);
    const returnedByRequest = latest && mine.slice(mine.lastIndexOf(`lander: run-request ${H} #${latest.k} after run ${latest.R}`) + 1).some(body => {
      const match = /^lander: run-request ([a-f0-9]{40}) #\d+ after run \d+$/.exec(body);
      return match && match[1] !== H;
    });
    if (checking && latest && !row && (returnedByRequest || returnedByRun)) {
      await hold(head, 'head returned to an earlier commit; reset to check it again');
      return true;
    }
    if (!start && (!row || !['success', 'failure', 'cancelled'].includes(result))) return false;
    if (!start && (result === 'failure' || result === 'cancelled')) {
      if (await leftResult(row!)) {
        await stop(head, 'red', `run ${row!.index_in_repo} failed`);
        return true;
      }
      start = true;
    }
    if (start) {
      if (withhold) return false;
      if (await masterAhead(H)) {
        if (requireSoleRelease) await requireSoleRelease(n);
        return updateByRebase(head);
      }
      if (checking) {
        await removeLabel(n, LABELS.checking);
        head.labels = head.labels?.filter(l => l.name !== LABELS.checking);
      }
      if (has(head, LABELS.queued)) await removeLabel(n, LABELS.queued);
      if (Math.max(requests.length, own.length) >= 2) {
        await hold(head, 'run budget: two requests or runs already used');
        return true;
      }
      if (requireSoleRelease) await requireSoleRelease(n);
      await comment(n, `lander: run-request ${H} #${requests.length + 1} after run ${highest(runs)}`);
      // Adding checking is the pull_request labeled event that starts the workflow.
      if (requireSoleRelease) await requireSoleRelease(n);
      await addLabel(n, LABELS.checking);
      return false;
    }
    const green = `lander: green ${H} run ${row?.index_in_repo}; merge waits for the freeze to end`;
    if (result === 'success' && withhold) {
      if (!mine.includes(green)) await comment(n, green);
      return false;
    }
    if (result === 'success') {
      const branch = await get('/branches/master') as { protected?: boolean; enable_status_check?: boolean; status_check_contexts?: string[] };
      const contexts = Array.isArray(branch?.status_check_contexts) ? branch.status_check_contexts : [];
      if (branch?.protected !== true || branch?.enable_status_check !== true || contexts.length !== 1 || contexts[0] !== CONTEXT) {
        await hold(head, `branch read drifted (protected ${branch?.protected}, enable_status_check ${branch?.enable_status_check}, status_check_contexts ${JSON.stringify(contexts)}); run ${row!.index_in_repo}`);
        return true;
      }
      if (await masterAhead(H)) {
        // A green run that waited out a freeze is rebased for a fresh run on its new head, never held (D5).
        if (!mine.includes(green)) { await hold(head, `master moved ahead of the checked head; run ${row!.index_in_repo}`); return true; }
        if (requireSoleRelease) await requireSoleRelease(n);
        return updateByRebase(head);
      }
      if (requireSoleRelease) await requireSoleRelease(n);
      const merged = await request(`/pulls/${n}/merge`, 'POST', { Do: 'merge', head_commit_id: H });
      if (!merged.ok) { await hold(head, `merge refused (HTTP ${merged.code}); run ${row!.index_in_repo}`); return true; }
      await removeLabel(n, LABELS.checking);
      await comment(n, `lander: merged ${H}; run ${row!.index_in_repo}`);
      return true; // the next pull request is now the head of the queue
    }
    return false;
  }

  let running: Promise<void> | undefined;
  let again = false;
  const resets: { n: number; resolve: () => void; reject: (error: unknown) => void }[] = [];
  /** One pass at a time: a wake during a pass marks one more pass, never a second concurrent one. */
  function wake(reason: string): Promise<void> {
    if (running) { again = true; return running; }
    running = (async () => {
      try {
        do {
          again = false;
          for (const job of resets.splice(0)) {
            try { await resetNow(job.n); job.resolve(); } catch (error) { job.reject(error); }
          }
          say(`pass (${reason})`);
          try { if (await pass()) again = true; }
          catch (error) { say(`pass stopped: ${(error as Error).message}; labels left as they are until the next event`); }
          reason = 'again';
        } while (again);
      } finally { running = undefined; }
    })();
    return running;
  }
  const idle = () => running ?? Promise.resolve();

  async function resetNow(n: number): Promise<void> {
    await ensureSecrets();
    await ensureLabels();
    const pull = await get(`/pulls/${n}`) as Pull;
    await comment(n, `lander: reset ${pull.head.sha} after run ${highest(await allRuns())}`);
    for (const name of [LABELS.held, LABELS.red]) if (has(pull, name)) await removeLabel(n, name);
  }

  function reset(n: number): Promise<void> {
    const done = new Promise<void>((resolve, reject) => resets.push({ n, resolve, reject }));
    void wake(`reset ${n}`);
    return done;
  }

  /** The HTTP listener: Forgejo deliveries on any path, and nudge and reset from this host only. */
  const server = http.createServer(async (req, res) => {
    const reply = (code: number, text: string) => { res.writeHead(code, { 'Content-Type': 'text/plain' }); res.end(text); };
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
    const control = /^\/control\/(nudge|reset\/(\d+))$/.exec(req.url ?? '');
    if (control && req.method === 'POST') {
      if (!local) return reply(403, 'control only from this host\n');
      if (!control[2] && accountMismatch) return reply(503, `stopped: LANDER_LOGIN ${me} is not this token's account; fix it and restart\n`);
      if (control[2]) {
        try { await reset(Number(control[2])); }
        catch (error) { say(`reset stopped: ${(error as Error).message}`); return reply(502, `reset failed: ${scrub((error as Error).message)}\n`); }
      }
      await wake(control[2] ? `reset ${control[2]}` : 'nudge');
      return reply(200, 'done\n');
    }
    if (req.method !== 'POST') return reply(405, 'POST only\n');
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) { size += (chunk as Buffer).length; if (size > BODY_LIMIT) return reply(413, 'too large\n'); chunks.push(chunk as Buffer); }
    const body = Buffer.concat(chunks);
    if (!secrets || !signatureValid(secrets.webhook, body, req.headers['x-forgejo-signature'] as string | undefined)) {
      say('refused a delivery: bad signature');
      return reply(401, 'bad signature\n');
    }
    const event = String(req.headers['x-forgejo-event'] ?? req.headers['x-gitea-event'] ?? 'unknown');
    let ref = '';
    try { ref = String(JSON.parse(body.toString('utf8'))?.ref ?? ''); } catch { /* the event alone wakes a pass */ }
    reply(200, 'ok\n'); // Forgejo waits five seconds and never retries: answer first, then work.
    if (event === 'push' && ref !== 'refs/heads/master') return;
    void wake(event);
  });

  async function serve(port: number, host?: string): Promise<number> {
    await ensureSecrets();
    if (secrets?.source) say(`secrets read from ${secrets.source}`);
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(port, host, () => resolve()); });
    const address = server.address();
    const bound = typeof address === 'object' && address ? address.port : port;
    say(`version ${LANDER_VERSION} listening on port ${bound}`);
    void wake('start');
    return bound;
  }
  const close = () => new Promise<void>(resolve => { server.closeAllConnections(); server.close(() => resolve()); });
  return { serve, close, wake, idle, pass, reset, server };
}

/** nudge and reset reach the running lander over this host's loopback; they never read a secret themselves. */
export async function control(command: string, port: number): Promise<number> {
  const route = command === 'nudge' ? '/control/nudge' : `/control/reset/${command}`;
  try {
    const response = await fetch(`http://127.0.0.1:${port}${route}`, { method: 'POST', signal: AbortSignal.timeout(120_000) });
    const text = (await response.text()).trim();
    console.log(`lander: ${command === 'nudge' ? 'nudge' : 'reset ' + command}: ${text} (HTTP ${response.status})`);
    return response.ok ? 0 : 1;
  } catch {
    console.log(`lander: no running lander answered on port ${port}; start it with node tools/lander.mts serve`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [command, value, ...rest] = process.argv.slice(2);
  const port = Number(process.env['LANDER_PORT'] ?? 8080);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) { console.error('LANDER_PORT must be a port number'); process.exitCode = 1; }
  else if (command === 'serve' && value === undefined) {
    try {
      const repoUrl = process.env['LANDER_REPO_URL'];
      if (!repoUrl) throw Error('Set LANDER_REPO_URL to the repository URL, such as http://forgejo:3000/Kioga/deskpost-private.git');
      const login = process.env['LANDER_LOGIN'];
      if (!login) throw Error('Set LANDER_LOGIN to the lander account name');
      await createLander({ repoUrl, login, readSecrets: () => readInfisicalSecrets(process.env) }).serve(port);
    } catch (error) {
      console.error(`lander: start failed: ${(error as Error).message}`); // exits; never loops on a failed secret read
      process.exit(1);
    }
  } else if (command === 'nudge' && value === undefined) process.exitCode = await control('nudge', port);
  else if (command === 'reset' && /^[1-9]\d*$/.test(value ?? '') && rest.length === 0) process.exitCode = await control(value!, port);
  else { console.error(USAGE); process.exitCode = 1; }
}
