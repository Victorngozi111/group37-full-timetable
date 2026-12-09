import { useEffect, useState, type FormEvent } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { sharedHead } from '@/lib/shared-timetable';
import { CalendarClock } from 'lucide-react';

export const Route=createFileRoute('/auth')({head:()=>sharedHead('Sign in','Sign in to Group 37’s fictional shared timetable with your assigned role.'),component:Auth});
function Auth(){
  const navigate=useNavigate();
  const [signup,setSignup]=useState(false),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  useEffect(()=>{void supabase.auth.getUser().then(({data})=>{if(data.user) void navigate({to:'/timetable'});});},[navigate]);
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');setMessage('');try{
    const result=signup?await supabase.auth.signUp({email,password,options:{emailRedirectTo:`${window.location.origin}/auth`}}):await supabase.auth.signInWithPassword({email,password});
    if(result.error){setError(signup?'Account could not be created. Check your details or try later.':'Sign-in failed. Check your email and password.');return;}
    if(signup&&!result.data.session){setMessage('Check your email to confirm your account. Your role must be assigned before you can access classes.');return;}
    await navigate({to:'/timetable'});
  }catch{setError('Sign-in is unavailable. Please try again.');}finally{setBusy(false);}}
  async function social(provider:'google'|'lovable'){setBusy(true);setError('');try{const result=await lovable.auth.signInWithOAuth(provider,{redirect_uri:`${window.location.origin}/auth`});if(result.error)setError('Sign-in could not be completed. Please try again.');else if(!result.redirected)await navigate({to:'/timetable'});}catch{setError('Sign-in could not be completed. Please try again.');}finally{setBusy(false);}}
  return <main className="mx-auto max-w-lg px-5 py-10 sm:py-16"><CalendarClock className="mb-5 size-10 text-primary"/><p className="text-xs font-semibold text-primary">DEP 201 · GROUP 37</p><h1 className="mt-2 font-display text-3xl">Smart Timetable</h1><p className="mt-3 text-sm text-muted-foreground">Shared fictional timetable · Assigned roles only</p><div className="mt-8 flex gap-2"><Button variant={!signup?'default':'outline'} onClick={()=>setSignup(false)}>Sign in</Button><Button variant={signup?'default':'outline'} onClick={()=>setSignup(true)}>Create account</Button></div><form onSubmit={submit} className="mt-6 space-y-4"><div><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={254}/></div><div><Label htmlFor="password">Password</Label><Input id="password" type="password" autoComplete={signup?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} maxLength={128}/></div>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{message&&<p role="status" className="text-sm text-success">{message}</p>}<Button disabled={busy} className="w-full" type="submit">{busy?'Please wait…':signup?'Create account':'Sign in'}</Button></form><div className="mt-5 grid gap-3"><Button className="google-sign-in" variant="outline" disabled={busy} onClick={()=>social('google')}><svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continue with Google</Button><Button variant="outline" disabled={busy} onClick={()=>social('lovable')}><LovableMark/>Continue with Lovable</Button></div><Button asChild variant="link" className="mt-5"><Link to="/">Open isolated no-login demo</Link></Button></main>;
}
