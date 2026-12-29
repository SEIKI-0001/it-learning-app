// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ProjectCommunicationExperience, { channelCount } from "@/components/experiences/ProjectCommunicationExperience";
import { ExperienceSlideDeck } from "@/components/experiences/ui";

afterEach(cleanup);

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const lines = (id: string) => screen.getByTestId(id).querySelectorAll("[data-channel]").length;

describe("ProjectCommunicationExperience", () => {
  it("counts channels as n(n-1)/2", () => {
    expect([2, 4, 6, 8].map(channelCount)).toEqual([1, 6, 15, 28]);
  });

  it("draws one line per pair as people are added", () => {
    render(
      <ExperienceSlideDeck>
        <ProjectCommunicationExperience />
      </ExperienceSlideDeck>,
    );
    click("解説2");
    expect(lines("comm-channels")).toBe(6);
    click("1人増やす");
    click("1人増やす");
    expect(lines("comm-channels")).toBe(15);
    expect(screen.getByTestId("comm-formula")).toHaveTextContent("6 × 5 ÷ 2 ＝ 15本");
    click("解説3");
    // 全員が直接＝15本、窓口あり＝5本
    expect(lines("comm-hub")).toBe(20);
  });
});
