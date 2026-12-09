import { describe, expect, it } from "vitest";

import {
  createInitialTimetable,
  findConflicts,
  getScheduleSuggestions,
  getTimeValidationError,
  INITIAL_DRAFT,
  type TimetableDraft,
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
});