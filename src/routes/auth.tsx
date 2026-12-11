import { useEffect, useState, type FormEvent } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ArrowRight, CalendarDays, MapPin, ShieldCheck } from 'lucide-react';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RolePicker, type AccessRole } from '@/components/campus-access';
import { sharedHead } from '@/lib/shared-timetable';

export const Route = createFileRoute('/auth')({
  head: () => sharedHead('Campus Timetable | Sign in','Find your classes or manage the campus timetable.'),
  component: Auth,
});

function Auth() {
  const navigate = useNavigate();
  const [signup,setSignup] = useState(false);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [role,setRole] = useState<AccessRole | ''>('');
  const [level,setLevel] = useState('');
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  useEffect(() => {
    void supabase.auth.getUser().then(({data}) => { if (data.user) void navigate({to:'/timetable'}); });
  },[navigate]);

  function switchMode(newMode: boolean) {
    setSignup(newMode); setError(''); setMessage('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if(signup&&(!role||(role==='student'&&!level))) return;
    setBusy(true);setError('');setMessage('');
    try {
      const address=email.trim();
      const result=signup?await supabase.auth.signUp({
        email:address,password,options:{
          emailRedirectTo:`${window.location.origin}/auth`,
          data:{campus_requested_role:role,campus_requested_level:role==='student'?level:null},
        },
      }):await supabase.auth.signInWithPassword({email:address,password});
      if(result.error) {
        setError(signup?'Could not create the account. Check your details and try again.':'Sign-in failed. Check your email and password.');
        return;
      }
      if(signup&&!result.data.session) {
        setMessage('Check your email for a confirmation link. Once confirmed, sign in to see the status of your role request.');
        return;
      }
      await navigate({to:'/timetable'});
    } catch { setError('The account service is unavailable. Try again shortly.'); }
    finally { setBusy(false); }
  }

  async function social(provider:'google'|'lovable') {
    setBusy(true);setError('');setMessage('');
    try {
      const result=await lovable.auth.signInWithOAuth(provider,{redirect_uri:`${window.location.origin}/auth`});
      if(result.error) setError('Could not sign in. Try again or use email.');
      else if(!result.redirected) await navigate({to:'/timetable'});
    } catch { setError('Could not sign in. Try again or use email.'); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-950 sm:px-8 sm:py-12">
    <div className="mx-auto grid max-w-6xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm md:grid-cols-[0.95fr_1.05fr]">
      <section className="bg-[#10263c] p-7 text-white sm:p-11">
        <div className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-teal-200">
          <CalendarDays className="size-5" aria-hidden="true"/> Campus Timetable
        </div>
        <h1 className="max-w-sm font-display text-4xl font-semibold tracking-tight sm:text-5xl">Your classes, in one place</h1>
        <p className="mt-4 max-w-sm text-sm leading-6 text-slate-200 sm:text-base">See where your next class is, or check for clashes before publishing a timetable.</p>
        <div className="mt-8 max-w-sm rounded-2xl border border-white/15 bg-white/5 p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-200">Sample timetable</p>
          <p className="mt-3 text-lg font-semibold">CSC 301</p>
          <p className="mt-1 text-sm text-slate-200">Tuesday, 10 am to 12 pm</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-slate-200"><MapPin className="size-4" aria-hidden="true"/>Lecture Room B</p>
        </div>
        <p className="mt-8 text-xs text-slate-300">University of Delta · DEP 201 · Group 37</p>
      </section>
      <section className="px-6 py-8 sm:p-11">
        <div className="mb-7 flex flex-wrap gap-2">
          <Button aria-pressed={!signup} type="button" variant={!signup?'default':'outline'} onClick={()=>switchMode(false)}>Sign in</Button>
          <Button aria-pressed={signup} type="button" variant={signup?'default':'outline'} onClick={()=>switchMode(true)}>Create account</Button>
        </div>
        <h2 className="font-display text-3xl font-semibold tracking-tight">{signup?'Request an account':'Sign in to your timetable'}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{signup?'Choose the access you need. A timetable admin reviews your request.':'Use the account assigned to you by your timetable admin.'}</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div><Label htmlFor="email">Email address</Label><Input id="email" className="mt-2" type="email" autoComplete="email" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)}/></div>
          <div><Label htmlFor="password">Password</Label><Input id="password" className="mt-2" type="password" autoComplete={signup?'new-password':'current-password'} minLength={8} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/></div>
          {signup&&<RolePicker role={role} level={level} onRole={setRole} onLevel={setLevel}/>}
          {signup&&<p className="flex gap-2 text-xs leading-5 text-slate-600"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>Choosing a role records a request. It does not give you access until an admin approves it.</p>}
          {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {message&&<p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
          <Button disabled={busy} className="w-full" type="submit">{busy?'Please wait…':signup?'Create account':'Sign in'}<ArrowRight aria-hidden="true"/></Button>
        </form>
        {!signup&&<div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Button variant="outline" disabled={busy} onClick={()=>void social('google')}>Continue with Google</Button>
          <Button variant="outline" disabled={busy} onClick={()=>void social('lovable')}><LovableMark/>Continue with Lovable</Button>
        </div>}
        <Button asChild variant="link" className="mt-4 px-0"><Link to="/">Try the demo without signing in</Link></Button>
      </section>
    </div>
  </main>;
}
