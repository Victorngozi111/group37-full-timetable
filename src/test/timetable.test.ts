import { describe, expect, it } from "vitest";

import {
  createInitialTimetable,
  findClashingEntryIds,
  findConflicts,
  formatMinutes,
  getGridRange,
  getScheduleSuggestions,
  getTimeValidationError,
  INITIAL_DRAFT,
  layoutDay,
  type TimetableDraft,
  type TimetableEntry,
} from "@/lib/timetable";

describe("STMCDS timetable rules", () => {
  const seededClass = createInitialTimetable()[0];

  it("seeds CSC 201 on Tuesday from 10 am to 12 pm in 1K Hall", () => {
    expect(seededClass).toMatchObject({
      course: "CSC 201",
      level: "200 Level",
      day: "Tuesday",
      startTime: "10:00",
      endTime: "12:00",
      venue: "1K Hall",
      published: true,
    });
  });

  it("blocks CSC 301 at that time in 1K Hall and offers Lecture Room B", () => {
    expect(INITIAL_DRAFT).toMatchObject({
      course: "CSC 301",
      level: "300 Level",
      day: "Tuesday",
      startTime: "10:00",
      endTime: "12:00",
      venue: "1K Hall",
    });
    expect(INITIAL_DRAFT.lecturer).not.toBe(seededClass?.lecturer);
    expect(findConflicts(INITIAL_DRAFT, createInitialTimetable())[0]?.reasons).toContain("venue");
    expect(getScheduleSuggestions(INITIAL_DRAFT, createInitialTimetable())[0]?.venue).toBe("Lecture Room B");
  });

  it("blocks overlapping bookings for the same lecturer even in another venue", () => {
    if (!seededClass) throw new Error("The demo seed must include CSC 201.");
    const draft: TimetableDraft = {
      ...INITIAL_DRAFT,
      lecturer: seededClass.lecturer,
      venue: "Lecture Room C",
    };

    expect(findConflicts(draft, [seededClass])[0]?.reasons).toContain("lecturer");
  });

  it("blocks overlapping bookings for the same level even in another venue", () => {
    if (!seededClass) throw new Error("The demo seed must include CSC 201.");
    const draft: TimetableDraft = {
      ...INITIAL_DRAFT,
      level: seededClass.level,
      venue: "Lecture Room C",
    };

    expect(findConflicts(draft, [seededClass])[0]?.reasons).toContain("level");
  });

  it("rejects an end time that is not later than the start time", () => {
    expect(getTimeValidationError("12:00", "10:00")).toBe("End time must be later than start time.");
    expect(getTimeValidationError("10:00", "10:00")).toBe("End time must be later than start time.");
  });

  it("keeps the grid from 8 am to 6 pm unless a class runs later", () => {
    if (!seededClass) throw new Error("The demo seed must include CSC 201.");

    expect(getGridRange(createInitialTimetable())).toEqual({ startMinutes: 8 * 60, endMinutes: 18 * 60 });
    expect(getGridRange([{ ...seededClass, endTime: "20:30" }])).toEqual({
      startMinutes: 8 * 60,
      endMinutes: 21 * 60,
    });
    expect(formatMinutes(8 * 60)).toBe("8:00 AM");
  });

  it("puts overlapping classes side by side and keeps clear classes full width", () => {
    if (!seededClass) throw new Error("The demo seed must include CSC 201.");
    const overlapping: TimetableEntry = {
      ...seededClass,
      id: "demo-overlapping",
      course: "MTH 201",
      venue: "Lecture Room B",
    };
    const later: TimetableEntry = {
      ...seededClass,
      id: "demo-later",
      course: "CSC 205",
      startTime: "14:00",
      endTime: "16:00",
      venue: "Lecture Room C",
    };

    const laid = layoutDay([later, seededClass, overlapping]);

    expect(laid.find((item) => item.entry.id === seededClass.id)).toMatchObject({ lane: 0, lanes: 2 });
    expect(laid.find((item) => item.entry.id === "demo-overlapping")).toMatchObject({ lane: 1, lanes: 2 });
    expect(laid.find((item) => item.entry.id === "demo-later")).toMatchObject({ lane: 0, lanes: 1 });
  });

  it("marks classes that share a venue, lecturer, or level at the same time", () => {
    if (!seededClass) throw new Error("The demo seed must include CSC 201.");
    const overlapping: TimetableEntry = {
      ...seededClass,
      id: "demo-overlapping",
      course: "MTH 201",
      venue: "Lecture Room B",
    };
    const otherDay: TimetableEntry = {
      ...seededClass,
      id: "demo-other-day",
      course: "CSC 205",
      day: "Thursday",
      venue: "Lecture Room C",
    };

    const clashes = findClashingEntryIds([seededClass, overlapping, otherDay]);

    expect(clashes).toContain(seededClass.id);
    expect(clashes).toContain("demo-overlapping");
    expect(clashes).not.toContain("demo-other-day");
  });
});