# Campus Timetable • Group 37

Campus Timetable helps timetable officers spot double bookings before publishing a schedule. Students can filter published classes by level, and lecturers can check their teaching times. This DEP 201 project was built with [Lovable](https://lovable.dev).

## Try a conflict in the [public demo](https://group37-full-timetable.lovable.app)

1. Open the timetable officer view. The sample schedule includes CSC 201 on Tuesday from 10 am to noon in 1K Hall.
2. Try to book CSC 301 in the same hall at the same time. Check the explanation and select an available room, such as Lecture Room B.
3. Save and publish. Check the 300 Level view and the assigned lecturer’s view for the new location.

Use fictional data only. The demo saves changes in the current browser. Reset Demo restores the sample schedule. Authenticated schedules are separate.

## Scheduling rules

Two classes on the same day conflict when their times overlap and they share a venue, lecturer or student level. A class can start the minute another ends. Changing rooms alone cannot resolve a lecturer or level clash.

The demo keeps the original duration when suggesting times. It checks 8 am, noon, 2 pm and 4 pm first, then checks gaps after existing classes within the 8 am to 6 pm day. Recheck availability before saving.

## Local development

With Node.js 22 and npm installed, run these commands from the repository root.

```sh
npm install
npm test -- src/test/timetable.test.ts
npm run dev
```

Open the local URL printed by the development server. Use the demo for local scheduling work. Avoid running database integration tests against a live service.

## Contributing

Report a scheduling bug with fictional example classes, their start and end times, the expected result and what happened. Keep demo scheduling logic in `src/lib/timetable.ts` and include a regression test in `src/test/timetable.test.ts`. See [AGENTS.md](AGENTS.md) for project conventions.
