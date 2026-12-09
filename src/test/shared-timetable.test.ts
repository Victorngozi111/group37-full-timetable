import { describe,it,expect } from 'vitest';
import { bookingSchema } from '@/lib/shared-timetable';
import { findConflicts,createInitialTimetable,INITIAL_DRAFT } from '@/lib/timetable';
const valid={course:'CSC 301',level:300,day:2,start_minute:600,end_minute:720,room_id:'10000000-0000-4000-8000-000000000002',lecturer_id:'20000000-0000-4000-8000-000000000002'};
describe('Shared timetable input and boundaries',()=>{
  it('rejects reversed times',()=>expect(bookingSchema.safeParse({...valid,end_minute:599}).success).toBe(false));
  it('rejects zero duration',()=>expect(bookingSchema.safeParse({...valid,end_minute:600}).success).toBe(false));
  it('rejects times outside a day',()=>expect(bookingSchema.safeParse({...valid,end_minute:1441}).success).toBe(false));
  it('allows back-to-back classes',()=>expect(findConflicts({...INITIAL_DRAFT,startTime:'12:00',endTime:'14:00'},createInitialTimetable())).toEqual([]));
  it('allows simultaneous classes when venue lecturer and level differ',()=>expect(findConflicts({...INITIAL_DRAFT,venue:'Lecture Room B'},createInitialTimetable())).toEqual([]));
  it('rejects unknown levels',()=>expect(bookingSchema.safeParse({...valid,level:500}).success).toBe(false));
});
