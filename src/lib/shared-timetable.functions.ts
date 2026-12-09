import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { bookingSchema, checkResultSchema } from './shared-timetable';

export const getSharedTimetable = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const role = await context.supabase.from('user_roles').select('*').eq('user_id',context.userId).maybeSingle();
  if(role.error) throw new Error('Could not load your assignment. Please try again.');
  if(!role.data) return {role:null,entries:[],rooms:[],lecturers:[]};
  const [entries,rooms,lecturers] = await Promise.all([
    context.supabase.from('timetable_entries').select('*').order('day').order('start_minute').limit(500),
    context.supabase.from('rooms').select('*').order('name'),
    context.supabase.from('lecturers').select('*').order('name'),
  ]);
  if(entries.error || rooms.error || lecturers.error) throw new Error('Could not load the shared timetable. Please retry.');
  return {role:role.data,entries:(entries.data??[]).map(({span, ...entry}) => entry),rooms:rooms.data??[],lecturers:lecturers.data??[]};
});
const checkedBooking = z.object({booking:bookingSchema,id:z.uuid().optional()});
export const checkSharedBooking = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(checkedBooking).handler(async ({data,context})=>{
  const b=data.booking;
  const result=await context.supabase.rpc('check_timetable',{p_day:b.day,p_start:b.start_minute,p_end:b.end_minute,p_room:b.room_id,p_lecturer:b.lecturer_id,p_level:b.level,...(data.id?{p_exclude:data.id}:{})});
  if(result.error) throw new Error('Unable to check this booking. Officer access and valid times are required.');
  return checkResultSchema.parse(result.data);
});
export const saveSharedBooking = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({booking:bookingSchema,id:z.uuid().optional(),revision:z.number().int().positive().optional()})).handler(async ({data,context})=>{
  const {data:officer,error:roleError}=await context.supabase.rpc('is_timetable_officer');
  if(roleError || !officer) throw new Error('Only timetable officers can save drafts.');
  if(data.id && !data.revision) throw new Error('Reload this draft before editing.');
  const result = data.id
    ? await context.supabase.from('timetable_entries').update(data.booking).eq('id',data.id).eq('revision',data.revision??0).eq('status','draft').select('id').maybeSingle()
    : await context.supabase.from('timetable_entries').insert({...data.booking,created_by:context.userId,status:'draft'}).select('id').single();
  if(result.error?.code==='23P01') {
    const b=data.booking;
    const check=await context.supabase.rpc('check_timetable',{p_day:b.day,p_start:b.start_minute,p_end:b.end_minute,p_room:b.room_id,p_lecturer:b.lecturer_id,p_level:b.level,...(data.id?{p_exclude:data.id}:{})});
    return {ok:false as const,check:checkResultSchema.parse(check.data),message:'Booking conflict: the timetable may have changed. Review the current alternatives.'};
  }
  if(result.error) throw new Error('Draft was not saved. Check the fields and your officer assignment.');
  if(!result.data) throw new Error('This draft changed or was published. Refresh before editing.');
  return {ok:true as const};
});
export const deleteSharedDraft=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.uuid(),revision:z.number().int().positive()})).handler(async({data,context})=>{
  const result=await context.supabase.from('timetable_entries').delete().eq('id',data.id).eq('revision',data.revision).eq('status','draft').select('id').maybeSingle();
  if(result.error || !result.data) throw new Error('Draft was not deleted. It may have changed, or you do not have officer access.');
  return {ok:true};
});
export const publishSharedTimetable=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const result=await context.supabase.rpc('publish_timetable');
  if(result.error) throw new Error('Publishing failed. Officer access and a conflict-free timetable are required.');
  return {count:result.data??0};
});
