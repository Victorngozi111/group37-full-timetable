# Group 37 Full Timetable App

Paste this into Lovable:

Build a mobile-friendly demo called **Smart Timetable Management and Conflict Detection System (STMCDS)** for DEP 201 Group 37, Faculty of Computing. Use fictional timetable data only. Build exactly three screens:

1. **Timetable Officer:** Show existing classes and a form with course, level, lecturer, day, start time, end time and venue. On **Check & Save**, block invalid times and overlapping bookings for the same venue, lecturer or level. Show the conflicting class and suggest an available hall or time. Let the officer correct the entry, recheck it and publish the timetable.

2. **Student Dashboard:** Let students pick their level and see only published classes, with the course, day, time and venue.

3. **Lecturer Dashboard:** Let a visitor pick a demo lecturer and see only that lecturer’s published classes.

Seed Tuesday 10 am–12 pm with **CSC 201, 200 Level, 1K Hall**. Use **CSC 301, 300 Level** with a different demo lecturer and the same time to show the venue clash. Suggest **Lecture Room B**, then let the officer save and publish there. Both dashboards must show the corrected room from the same saved timetable, not hardcoded cards. Use browser storage so the demo survives refresh on the same device, and add a **Reset Demo** button. Make the live preview usable without a login. Leave real accounts, email notifications and cross-device sync out of this version. Do not include group members’ matric numbers or D-codes.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://group37-full-timetable.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b849ca94-73dc-4217-950a-096f0871dfaf).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
