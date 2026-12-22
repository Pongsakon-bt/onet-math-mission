import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { computeHomeUsageStats } from "@/lib/home-stats.functions";
import { HomeUsageStatsView } from "@/components/HomeUsageStats";

describe("home usage stats", () => {
  it("computes distinct schools, teachers, students, and student-only attempts", () => {
    const result = computeHomeUsageStats({
      profiles: [
        { school_code: "1055010001" },
        { school_code: "1055010001" },
        { school_code: "1055010002" },
        { school_code: null },
      ],
      roles: [
        { user_id: "t1", role: "teacher" },
        { user_id: "s1", role: "student" },
        { user_id: "s2", role: "student" },
        { user_id: "a1", role: "admin" },
      ],
      attempts: [
        { user_id: "s1" },
        { user_id: "s1" },
        { user_id: "s2" },
        { user_id: "t1" },
        { user_id: "a1" },
      ],
    });

    expect(result).toEqual({
      schools: 2,
      teachers: 1,
      students: 2,
      attempts: 3,
    });
  });

  it("renders all 4 stat cards as non-clickable elements", () => {
    const { container } = render(
      <HomeUsageStatsView stats={{ schools: 85, teachers: 121, students: 608, attempts: 934 }} />,
    );

    expect(screen.getByText("โรงเรียนที่ใช้งาน")).toBeInTheDocument();
    expect(screen.getByText("85")).toBeInTheDocument();
    expect(screen.getByText("ครู")).toBeInTheDocument();
    expect(screen.getByText("121")).toBeInTheDocument();
    expect(screen.getByText("นักเรียน")).toBeInTheDocument();
    expect(screen.getByText("608")).toBeInTheDocument();
    expect(screen.getByText("ครั้งที่ทำข้อสอบ")).toBeInTheDocument();
    expect(screen.getByText("934")).toBeInTheDocument();

    expect(container.querySelectorAll("button, a")).toHaveLength(0);
  });

  it("renders nothing when stats failed to load", () => {
    const { container } = render(<HomeUsageStatsView stats={null} isLoading={false} />);
    expect(container.firstChild).toBeNull();
  });
});
