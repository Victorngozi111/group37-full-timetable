import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db=new PGlite();
const admin='00000000-0000-4000-8000-000000000001';
const student='00000000-0000-4000-8000-000000000002';
const lecturer='00000000-0000-4000-8000-000000000003';
const other='00000000-0000-4000-8000-000000000004';
const profile='00000000-0000-4000-8000-000000000005';
const unverified='00000000-0000-4000-8000-000000000006';
const q=(s,p=[])=>db.query(s,p);
async function as(uid,sql,params=[]) {
  await q("select set_config('jwt.uid',$1,false)",[uid]);
  await db.exec('SET ROLE authenticated');
  try { return await q(sql,params); } finally { await db.exec('RESET ROLE'); }
}
await db.exec(`
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('jwt.uid',true),'')::uuid $$;
CREATE TYPE public.timetable_role AS ENUM ('student','lecturer','officer');
CREATE TABLE public.user_roles (user_id uuid PRIMARY KEY REFERENCES auth.users(id),role public.timetable_role NOT NULL,level integer);
CREATE TABLE public.lecturers (id uuid PRIMARY KEY,name text NOT NULL,user_id uuid UNIQUE);
`);
await db.exec(await readFile(new URL('../drizzle/migrations/0001_campus_access.sql',import.meta.url),'utf8'));
for (const [id,email,confirmed,metadata] of [
  [admin,'admin@example.test',true,{}],
  [student,'student@example.test',true,{campus_requested_role:'student',campus_requested_level:'300'}],
  [lecturer,'lecturer@example.test',true,{campus_requested_role:'lecturer'}],
  [other,'other@example.test',true,{campus_requested_role:'admin'}],
  [unverified,'unverified@example.test',false,{campus_requested_role:'officer'}],
]) await q('INSERT INTO auth.users VALUES($1,$2,CASE WHEN $3 THEN now() END,$4::jsonb)',[id,email,confirmed,JSON.stringify(metadata)]);
await q('INSERT INTO public.campus_admins VALUES($1)',[admin]);
await q('INSERT INTO public.lecturers VALUES($1,$2,NULL)',[profile,'Fictional lecturer']);
assert.equal((await q('SELECT * FROM public.user_roles')).rows.length,0);
assert.equal((await as(student,'SELECT * FROM public.campus_access_status()')).rows[0].requested_role,'student');
assert.equal((await as(other,'SELECT * FROM public.campus_access_status()')).rows[0].requested_role,null);
await assert.rejects(as(student,'SELECT public.campus_admin_queue()'), /Admin access required/);
await assert.rejects(as(student,'SELECT public.campus_review_request($1,true,NULL)',[student]), /Admin access required/);
await assert.rejects(as(student,'INSERT INTO public.campus_admins VALUES($1)',[student]), /permission denied/);
await assert.rejects(as(student,'SELECT * FROM public.campus_access_requests'), /permission denied/);
await db.exec('SET ROLE anon');
try { await assert.rejects(q('SELECT * FROM public.campus_access_status()'), /permission denied/); }
finally { await db.exec('RESET ROLE'); }
await assert.rejects(as(unverified,"SELECT public.campus_request_access('officer',NULL)"), /Confirm your email/);
const data=(await as(admin,'SELECT public.campus_admin_queue() v')).rows[0].v;
assert.deepEqual(data.requests.map(r=>r.email).sort(),['lecturer@example.test','student@example.test']);
await assert.rejects(as(admin,'SELECT public.campus_review_request($1,true,NULL)',[lecturer]), /Select the verified lecturer profile/);
assert.equal((await q('SELECT * FROM public.user_roles')).rows.length,0);
await as(admin,'SELECT public.campus_review_request($1,true,$2)',[lecturer,profile]);
assert.equal((await q('SELECT user_id FROM public.lecturers WHERE id=$1',[profile])).rows[0].user_id,lecturer);
await as(admin,'SELECT public.campus_review_request($1,true,NULL)',[student]);
assert.deepEqual((await q('SELECT role,level FROM public.user_roles WHERE user_id=$1',[student])).rows[0],{role:'student',level:300});
await assert.rejects(as(student,"SELECT public.campus_request_access('lecturer',NULL)"), /assigned role/);
await as(other,"SELECT public.campus_request_access('officer',NULL)");
await as(admin,'SELECT public.campus_review_request($1,false,NULL)',[other]);
assert.equal((await as(other,'SELECT * FROM public.campus_access_status()')).rows[0].status,'declined');
assert.equal((await q('SELECT * FROM public.user_roles WHERE user_id=$1',[other])).rows.length,0);
await db.close();
console.log('Passed local role-request and approval assertions.');
