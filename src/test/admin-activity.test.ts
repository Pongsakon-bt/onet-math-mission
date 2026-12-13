import { describe, expect, it } from "vitest";
import { activityStart, firstJoined, inActivityWindow } from "../lib/admin-activity";
import { feedbackSchema, feedbackImageError, ownImagePaths } from "../lib/feedback";
describe("school activity", () => {
  const now = Date.parse("2026-12-13T05:02:00Z");
  it("counts this week from Monday midnight in Thailand", () => {
    expect(activityStart("week", now)).toBe(Date.parse("2026-12-06T17:00:00Z"));
    expect(inActivityWindow("2026-12-06T16:59:59Z", "week", now)).toBe(false);
    expect(inActivityWindow("2026-12-06T17:00:00Z", "week", now)).toBe(true);
  });
  it("uses first signup, not a new user in an old school", () => {
    expect(firstJoined(["2026-12-12T00:00:00Z", "2026-11-01T00:00:00Z"])).toBe("2026-11-01T00:00:00Z");
    expect(inActivityWindow(firstJoined(["2026-12-12T00:00:00Z", "2026-11-01T00:00:00Z"]), "seven", now)).toBe(false);
  });
  it("marks only the last seven days and excludes future dates", () => {
    expect(inActivityWindow("2026-12-06T05:02:00Z", "seven", now)).toBe(true);
    expect(inActivityWindow("2026-12-06T05:01:59Z", "seven", now)).toBe(false);
    expect(inActivityWindow("2026-12-14T00:00:00Z", "seven", now)).toBe(false);
  });
});
describe("feedback", () => {
  it("accepts three images but rejects four", () => {
    const file = { size: 10, type: "image/png" };
    expect(feedbackImageError([file, file, file])).toBeNull();
    expect(feedbackImageError([file, file, file, file])).not.toBeNull();
    expect(feedbackSchema.safeParse({ category: "suggestion", message: "ทดสอบ", image_paths: ["1", "2", "3", "4"], page_url: "/teacher" }).success).toBe(false);
  });
  it("limits each image to 5 MB", () => {
    expect(feedbackImageError([{ size: 5 * 1024 * 1024, type: "image/png" }])).toBeNull();
    expect(feedbackImageError([{ size: 5 * 1024 * 1024 + 1, type: "image/png" }])).not.toBeNull();
  });
  it("rejects another sender's image paths", () => {
    expect(ownImagePaths(["me/photo.png"], "me")).toBe(true);
    expect(ownImagePaths(["other/photo.png"], "me")).toBe(false);
    expect(ownImagePaths(["me/../other/photo.png"], "me")).toBe(false);
  });
});
