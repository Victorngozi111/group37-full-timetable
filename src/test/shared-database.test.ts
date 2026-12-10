import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

// Live checks against the shared database. Opt-in only (SHARED_DB_TESTS=1).
// Fixture accounts and credentials stay in memory; cleanup removes only what this run created.
const enabled = process.env['SHARED_DB_TESTS'] === '1';
const suite = enabled ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);

suite('Live shared database security (temporary fictional accounts)', { sequential: true }, () => {
  let admin: SupabaseClient | undefined;
  const clients: Record<string, SupabaseClient> = {};
  const accounts: Record<string, { id: string }> = {};
  const createdUserIds: string[] = [];
  const createdEntryIds = new Set<string>();
  const roomA = '10000000-0000-4000-8000-000000000001', roomB = '10000000-0000-4000-8000-000000000002';
  const lectA = '20000000-0000-4000-8000-000000000001', lectB = '20000000-0000-4000-8000-000000000002';
  let originalLecturerLink: string | null | undefined; // undefined = not yet read, so nothing to restore
  let baseId = '', editId = '';
  let cleaned = false;

  const client = (name: string) => { const c = clients[name]; if (!c) throw new Error('Test client missing'); return c; };
  const booking = (extra: Record<string, unknown> = {}) => ({ course: `TEST ${RUN}`, level: 300, day: 5, start_minute: 600, end_minute: 720, lecturer_id: lectB, room_id: roomA, created_by: accounts['officer']?.id, ...extra });
  async function insert(extra: Record<string, unknown> = {}) {
    const r = await client('officer').from('timetable_entries').insert(booking(extra)).select('id').single();
    if (r.data) createdEntryIds.add(r.data.id);
    return r;
  }

  async function cleanup() {
    if (cleaned || !admin) return;
    cleaned = true;
    const failures: string[] = [];
    if (createdUserIds.length) {
      const byCreator = await admin.from('timetable_entries').delete().in('created_by', createdUserIds);
      if (byCreator.error) failures.push('fixture timetable rows');
    }
    if (createdEntryIds.size) {
      const byId = await admin.from('timetable_entries').delete().in('id', [...createdEntryIds]);
      if (byId.error) failures.push('tracked timetable rows');
    }
    if (originalLecturerLink !== undefined) {
      const restored = await admin.from('lecturers').update({ user_id: originalLecturerLink }).eq('id', lectB);
      if (restored.error) failures.push('lecturer link');
    }
    if (createdUserIds.length) {
      const roles = await admin.from('user_roles').delete().in('user_id', createdUserIds);
      if (roles.error) failures.push('fixture roles');
    }
    for (const c of Object.values(clients)) await c.auth.signOut({ scope: 'local' }).catch(() => undefined);
    for (const id of createdUserIds) {
      const r = await admin.auth.admin.deleteUser(id);
      if (r.error) failures.push('fixture account');
    }
    if (failures.length) throw new Error(`Cleanup incomplete: ${[...new Set(failures)].join(', ')}`);
  }

  beforeAll(async () => {
    const url = process.env['SUPABASE_URL'], key = process.env['SUPABASE_PUBLISHABLE_KEY'], secret = process.env['SUPABASE_SERVICE_ROLE_KEY'];
    if (!url || !key || !secret) throw new Error('Live test credentials unavailable');
    const options = (k: string) => ({ auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: ((input: RequestInfo | URL, init?: RequestInit) => { const h = new Headers(init?.headers); if (h.get('Authorization') === `Bearer ${k}` && k.startsWith('sb_')) h.delete('Authorization'); h.set('apikey', k); return fetch(input, { ...init, headers: h }); }) as typeof fetch } });
    admin = createClient(url, secret, options(secret));
    try {
      const drafts = await admin.from('timetable_entries').select('id', { count: 'exact', head: true }).eq('status', 'draft');
      if (drafts.error || (drafts.count ?? 0) > 0) throw new Error('Existing drafts found; live publish test would publish them, so it is skipped.');
      const link = await admin.from('lecturers').select('user_id').eq('id', lectB).single();
      if (link.error) throw new Error('Could not read fictional lecturer');
      originalLecturerLink = link.data.user_id;
      for (const name of ['officer', 'student', 'lecturer', 'outsider', 'otherstudent']) {
        const email = `g37-test-${RUN}-${name}@example.invalid`, password = `T!${randomUUID()}aA`;
        const result = await admin.auth.admin.createUser({ email, password, email_confirm: true });
        if (result.error || !result.data.user) throw new Error('Could not create fictional test account');
        createdUserIds.push(result.data.user.id);
        accounts[name] = { id: result.data.user.id };
        const c = createClient(url, key, options(key));
        const signed = await c.auth.signInWithPassword({ email, password });
        if (signed.error) throw new Error('Test sign-in failed');
        clients[name] = c;
        if (name !== 'outsider') {
          const role = name === 'otherstudent' ? 'student' : name;
          const assigned = await admin.from('user_roles').insert({ user_id: result.data.user.id, role, level: role === 'student' ? (name === 'student' ? 300 : 200) : null });
          if (assigned.error) throw new Error('Could not assign test role');
        }
      }
      const linked = await admin.from('lecturers').update({ user_id: accounts['lecturer']?.id }).eq('id', lectB);
      if (linked.error) throw new Error('Could not link test lecturer');
    } catch (error) {
      await cleanup().catch(() => undefined);
      throw error;
    }
  }, 60000);
  afterAll(cleanup, 30000);

  it('signup alone grants no role', async () => { const r = await client('outsider').from('user_roles').select('role'); expect(r.data).toEqual([]); });
  it('officer creates a draft', async () => { const r = await insert(); expect(r.error).toBeNull(); baseId = r.data?.id ?? ''; expect(baseId.length).toBe(36); });
  it('student cannot see drafts', async () => { const r = await client('student').from('timetable_entries').select('id').eq('id', baseId); expect(r.data).toEqual([]); });
  it('lecturer cannot see drafts', async () => { const r = await client('lecturer').from('timetable_entries').select('id').eq('id', baseId); expect(r.data).toEqual([]); });
  it('student cannot create', async () => { const r = await client('student').from('timetable_entries').insert(booking({ created_by: accounts['student']?.id })); expect(r.error?.code).toBe('42501'); });
  it('lecturer cannot create', async () => { const r = await client('lecturer').from('timetable_entries').insert(booking({ created_by: accounts['lecturer']?.id })); expect(r.error?.code).toBe('42501'); });
  it('student cannot update drafts', async () => { const r = await client('student').from('timetable_entries').update({ course: 'ESCALATE' }).eq('id', baseId).select('id'); expect(r.data).toEqual([]); });
  it('lecturer cannot delete drafts', async () => { const r = await client('lecturer').from('timetable_entries').delete().eq('id', baseId).select('id'); expect(r.data).toEqual([]); });
  it('accounts cannot self-escalate', async () => { await client('student').from('user_roles').update({ role: 'officer', level: null }).eq('user_id', accounts['student']?.id); const r = await admin!.from('user_roles').select('role,level').eq('user_id', accounts['student']?.id ?? '').single(); expect(r.data).toEqual({ role: 'student', level: 300 }); });
  it('outsider cannot self-assign a role', async () => { const r = await client('outsider').from('user_roles').insert({ user_id: accounts['outsider']?.id, role: 'officer' }); expect(r.error?.code).toBe('42501'); });
  it('students cannot publish', async () => { const r = await client('student').rpc('publish_timetable'); expect(r.error?.code).toBe('42501'); });
  it('lecturers cannot check private conflicts', async () => { const r = await client('lecturer').rpc('check_timetable', { p_day: 5, p_start: 600, p_end: 720, p_room: roomA, p_lecturer: lectB, p_level: 300 }); expect(r.error?.code).toBe('42501'); });
  it('rejects venue overlap', async () => { const r = await insert({ level: 400, lecturer_id: lectA }); expect(r.error?.code).toBe('23P01'); });
  it('rejects lecturer overlap', async () => { const r = await insert({ level: 400, room_id: roomB }); expect(r.error?.code).toBe('23P01'); });
  it('rejects level overlap', async () => { const r = await insert({ lecturer_id: lectA, room_id: roomB }); expect(r.error?.code).toBe('23P01'); });
  it('rejects invalid times at database', async () => { const r = await insert({ start_minute: 800, end_minute: 800 }); expect(r.error?.code).toBe('23514'); });
  it('allows boundary-adjacent classes', async () => { const r = await insert({ start_minute: 720, end_minute: 780 }); expect(r.error).toBeNull(); });
  it('allows no-overlap resources at same time', async () => { const r = await insert({ level: 400, lecturer_id: lectA, room_id: roomB }); expect(r.error).toBeNull(); editId = r.data?.id ?? ''; });
  it('explains clashes and verifies a free time', async () => { const r = await client('officer').rpc('check_timetable', { p_day: 5, p_start: 600, p_end: 720, p_room: roomA, p_lecturer: lectB, p_level: 300 }); expect(r.error).toBeNull(); expect(r.data.conflicts[0].course).toBe(`TEST ${RUN}`); const s = r.data.suggestions.find((x: { kind: string }) => x.kind === 'time'); expect(s).toBeDefined(); const verify = await client('officer').rpc('check_timetable', { p_day: 5, p_start: s.start_minute, p_end: s.end_minute, p_room: roomA, p_lecturer: lectB, p_level: 300 }); expect(verify.data.conflicts).toEqual([]); });
  it('officer edits a draft', async () => { const r = await client('officer').from('timetable_entries').update({ course: 'TEST EDITED' }).eq('id', editId).select('course').single(); expect(r.error).toBeNull(); expect(r.data?.course).toBe('TEST EDITED'); });
  it('concurrent inserts cannot reserve the same venue', async () => { const results = await Promise.all([insert({ day: 4, level: 100, lecturer_id: lectA }), insert({ day: 4, level: 200, lecturer_id: lectB })]); expect(results.filter(r => !r.error)).toHaveLength(1); expect(results.filter(r => r.error?.code === '23P01')).toHaveLength(1); });
  it('concurrent updates cannot move different drafts into the same slot', async () => { const a = await insert({ day: 3, level: 100, lecturer_id: lectA, start_minute: 480, end_minute: 540 }); const b = await insert({ day: 3, level: 200, lecturer_id: lectB, start_minute: 720, end_minute: 780 }); expect(a.error).toBeNull(); expect(b.error).toBeNull(); const rs = await Promise.all([a.data?.id, b.data?.id].map(id => client('officer').from('timetable_entries').update({ start_minute: 900, end_minute: 960 }).eq('id', id).select('id'))); expect(rs.filter(r => !r.error)).toHaveLength(1); expect(rs.filter(r => r.error?.code === '23P01')).toHaveLength(1); });
  it('officer deletes draft entries', async () => { const r = await client('officer').from('timetable_entries').delete().eq('id', editId).select('id').single(); expect(r.data?.id).toBe(editId); });
  it('officer publishes and student sees only their level', async () => { const p = await client('officer').rpc('publish_timetable'); expect(p.error).toBeNull(); const r = await client('student').from('timetable_entries').select('id,status,level'); expect(r.error).toBeNull(); expect(r.data?.some(e => e.id === baseId)).toBe(true); expect(r.data?.every(e => e.status === 'published' && e.level === 300)).toBe(true); });
  it('lecturer sees only own published classes', async () => { const r = await client('lecturer').from('timetable_entries').select('id,status,lecturer_id'); expect(r.data?.some(e => e.id === baseId)).toBe(true); expect(r.data?.every(e => e.status === 'published' && e.lecturer_id === lectB)).toBe(true); });
  it('other level cannot read the published 300-level class', async () => { const r = await client('otherstudent').from('timetable_entries').select('id').eq('id', baseId); expect(r.data).toEqual([]); });
  it('unassigned account cannot read classes', async () => { const r = await client('outsider').from('timetable_entries').select('id'); expect(r.data).toEqual([]); });
  it('published entries cannot be edited or deleted by officers', async () => { const u = await client('officer').from('timetable_entries').update({ course: 'CHANGED' }).eq('id', baseId).select('id'); const d = await client('officer').from('timetable_entries').delete().eq('id', baseId).select('id'); expect(u.data).toEqual([]); expect(d.data).toEqual([]); });
});
