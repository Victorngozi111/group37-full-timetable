import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

export type AccessRole = 'student' | 'lecturer' | 'officer';
export const roleNames: Record<AccessRole, string> = {
  student: 'Student', lecturer: 'Lecturer', officer: 'Timetable Officer',
};
const selectClass = 'mt-2 block w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm shadow-sm';
export function RolePicker({ role, level, onRole, onLevel }: {
  role: AccessRole | ''; level: string; onRole: (role: AccessRole | '') => void; onLevel: (level: string) => void;
}) {
  return <div className="grid gap-4 sm:grid-cols-2">
    <label className="text-sm font-semibold">Role to request
      <select required value={role} className={selectClass} onChange={e => onRole(e.target.value as AccessRole | '')}>
        <option value="" disabled>Choose a role</option>
        {Object.entries(roleNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {role === 'student' && <label className="text-sm font-semibold">Your level
      <select required value={level} className={selectClass} onChange={e => onLevel(e.target.value)}>
        <option value="" disabled>Choose your level</option>
        {[100,200,300,400].map(n => <option key={n} value={n}>{n} Level</option>)}
      </select>
    </label>}
  </div>;
}

type QueueItem = {user_id: string; email: string | null; role: AccessRole; level: number | null; requested_at: string};
type Queue = {requests: QueueItem[]; lecturers: {id: string; name: string}[]};

export function CampusAccess({ assigned, onChanged }: { assigned: boolean; onChanged: () => void }) {
  const [role,setRole] = useState<AccessRole | ''>('');
  const [level,setLevel] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [profiles,setProfiles] = useState<Record<string,string>>({});
  const status = useQuery({queryKey:['campus-access-status'],queryFn:async () => {
    const {data,error} = await supabase.rpc('campus_access_status');
    if(error) throw error;
    return data?.[0] ?? null;
  },retry:false});
  const isAdmin = status.data?.is_admin === true;
  const queue = useQuery({queryKey:['campus-admin-queue'],enabled:isAdmin,queryFn:async () => {
    const {data,error} = await supabase.rpc('campus_admin_queue');
    if (error) throw error;
    return data as Queue | null;
  },retry:false});

  async function requestAccess(e: FormEvent) {
    e.preventDefault();
    if(!role || (role==='student'&&!level)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const {error} = await supabase.rpc('campus_request_access',{p_role:role,p_level:role==='student'?Number(level):null});
      if(error) throw error;
      await status.refetch();
      setNotice('Request sent. An administrator will review it.');
    } catch { setError('Could not send your request. Confirm your email and try again.'); }
    finally { setBusy(false); }
  }
  async function review(q: QueueItem, approve: boolean) {
    const lecturer = approve&&q.role==='lecturer'?profiles[q.user_id]:undefined;
    if (approve&&q.role==='lecturer'&&!lecturer) return;
    if (!window.confirm(approve ? `Approve ${roleNames[q.role]} access for ${q.email ?? 'this account'}?` : 'Decline this request?')) return;
    setBusy(true);setError('');setNotice('');
    try {
      const {error} = await supabase.rpc('campus_review_request',{p_user:q.user_id,p_approve:approve,...(lecturer?{p_lecturer:lecturer}:{})});
      if(error) throw error;
      await queue.refetch();
      onChanged();
      setNotice(approve?'Access approved.':'Request declined.');
    } catch { setError('Could not update access. Refresh the queue and try again.'); }
    finally { setBusy(false); }
  }

  if(assigned&&!isAdmin) return null;
  const pending = status.data?.status==='pending';
  return <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
    <div className="mb-4 flex items-center gap-3"><ShieldCheck className="size-5 text-primary" aria-hidden="true"/><h3 className="font-display text-xl">{isAdmin?'Access requests':'Request timetable access'}</h3></div>
    {status.isPending ? <p role="status">Checking access…</p> : status.isError ? <p role="alert">Access requests are temporarily unavailable. Contact your timetable administrator.</p> :
      !assigned&&!isAdmin ? pending ?
        <p role="status">Your {roleNames[status.data!.requested_role!]} request is waiting for approval.</p> :
        <form onSubmit={requestAccess} className="space-y-4">
          <p className="text-sm text-muted-foreground">{status.data?.status==='declined'?'The last request was declined. You may submit a corrected request.':'Choose the role you need. Access is granted after approval.'}</p>
          <RolePicker role={role} level={level} onRole={setRole} onLevel={setLevel}/>
          <Button disabled={busy} type="submit">Request access</Button>
        </form> : null}
    {isAdmin&&<div className="space-y-4">
      <p className="text-sm text-muted-foreground">Verify the person against the faculty roster before approving. Lecturer accounts must be linked to the correct profile.</p>
      {queue.isPending?<p role="status">Loading requests…</p>:queue.isError?<Button variant="outline" onClick={()=>void queue.refetch()}>Retry loading requests</Button>:
      !queue.data?.requests.length?<p>No pending requests from confirmed accounts.</p>:
      <ul className="divide-y divide-border">
        {queue.data.requests.map(q=><li className="space-y-3 py-4" key={q.user_id}>
          <p className="break-all font-semibold">{q.email ?? 'No email available'}</p>
          <p className="text-sm text-muted-foreground">{roleNames[q.role]}{q.level?` · ${q.level} Level`:''}</p>
          {q.role==='lecturer'&&<label className="block text-sm">Verified lecturer profile
            <select className={selectClass} value={profiles[q.user_id]??''} onChange={e=>setProfiles(s=>({...s,[q.user_id]:e.target.value}))}>
              <option value="">Select a profile</option>
              {queue.data?.lecturers.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>}
          <div className="flex flex-wrap gap-2"><Button disabled={busy||(q.role==='lecturer'&&!profiles[q.user_id])} onClick={()=>void review(q,true)}>Approve</Button>
          <Button variant="outline" disabled={busy} onClick={()=>void review(q,false)}>Decline</Button></div>
        </li>)}
      </ul>}
    </div>}
    {error&&<p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    {notice&&<p role="status" className="mt-4 text-sm text-success">{notice}</p>}
  </section>;
}
