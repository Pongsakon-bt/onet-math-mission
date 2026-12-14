import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Exam } from "@/data/exam-types";
import { ExamRunner } from "@/components/exam/ExamRunner";

vi.mock("@/components/exam/useExamExit", () => ({ useExamExit: () => ({ blocked: false, cancel: vi.fn(), confirm: vi.fn() }) }));
vi.mock("@/components/exam/ScienceSolution", () => ({ ScienceSolution: () => null }));

const exam: Exam = { level: "p6", subject: "sci", year: 2568, title: "test", code: "test", examDate: "", minutes: 60, questions: [
  { id: "tf", no: 1, topic: "test", points: 1, prompt: "question", steps: [], type: "truefalse", items: [
    { label: "1.1", text: "first", answer: true }, { label: "1.2", text: "second", answer: false },
  ] },
] };

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe("PRE manual submission", () => {
  it.each(["pre1", "pre2"])("%s hides both submit buttons until all sub-items are selected automatically", (round) => {
    const status = vi.fn();
    render(<ExamRunner exam={exam} storageKey={round} mock requireComplete onStatus={status} />);
    expect(screen.queryByRole("button", { name: "ส่งคำตอบ" })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "ไม่ใช่" })[0]!);
    expect(screen.getByRole("button", { name: "ไปข้อ 1 (ยังไม่ทำ)" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "ส่งเลย" })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "ไม่ใช่" })[1]!);
    expect(screen.getByRole("button", { name: "ไปข้อ 1" })).toBeInTheDocument();
    expect(screen.getByText("ทำแล้ว 1", { exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ส่งคำตอบ" }));
    expect(status).toHaveBeenCalledWith(true, { tf: { "1.1": false, "1.2": false } });
  });
  it("keeps the ordinary-practice submit control visible", () => {
    render(<ExamRunner exam={exam} storageKey="practice" />);
    fireEvent.click(screen.getAllByRole("button", { name: "ใช่" })[0]!);
    expect(screen.getByRole("button", { name: "ส่งคำตอบ" })).toBeDisabled();
  });
});