import { z } from 'zod';
import type { Tables } from '@/integrations/supabase/types';

export const bookingSchema = z.object({
  course: z.string().trim().min(1).max(40).transform(s => s.toUpperCase()),
  level: z.union([z.literal(100),z.literal(200),z.literal(300),z.literal(400)]),
  lecturer_id: z.uuid(), room_id: z.uuid(), day: z.number().int().min(1).max(5),
  start_minute: z.number().int().min(0).max(1439), end_minute: z.number().int().min(1).max(1440),
}).refine(v => v.end_minute > v.start_minute, { message: 'End time must be later than start time.', path: ['end_minute'] });
export type Booking = z.infer<typeof bookingSchema>;
export const checkResultSchema = z.object({
  conflicts: z.array(z.object({id:z.string(),course:z.string(),day:z.number(),start_minute:z.number(),end_minute:z.number(),room:z.string(),lecturer:z.string(),level:z.number(),reasons:z.array(z.string())})),
  suggestions: z.array(z.object({kind:z.enum(['venue','time']),label:z.string(),room_id:z.string().optional(),start_minute:z.number().optional(),end_minute:z.number().optional()})),
});
export type CheckResult = z.infer<typeof checkResultSchema>;
export type SharedEntry = Omit<Tables<'timetable_entries'>, 'span'>;
export function timeInput(minutes:number) { return `${Math.floor(minutes/60).toString().padStart(2,'0')}:${(minutes%60).toString().padStart(2,'0')}`; }
export const sharedHead = (title:string, description:string) => ({meta:[{title:`${title} | Group 37 Smart Timetable`},{name:'description',content:description},{property:'og:title',content:`${title} | Group 37 Smart Timetable`},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]});
