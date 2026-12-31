// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/exam-questions/route";
import { getAllTopics } from "@/lib/content";
import { getAllFullTopics } from "@/lib/topicLibrary";
import { useLoader } from "@/lib/useLoader";

// 読み込み結果はモジュール内に残るので、テストごとに読み直す。
let loadExamTopics: typeof import("@/lib/examTopicsLoader").loadExamTopics;

beforeEach(async () => {
  vi.resetModules();
  ({ loadExamTopics } = await import("@/lib/examTopicsLoader"));
});
afterEach(() => vi.unstubAllGlobals());

describe("on-demand exam questions", () => {
  it("joins the served questions to the topic index", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => GET()));
    const topics = await loadExamTopics();
    expect(topics.map((t) => [t.id, t.checkQuestions])).toEqual(
      getAllFullTopics().map((t) => [t.id, t.checkQuestions]),
    );
  });

  it("reports a failure, recovers on retry, then reuses the result", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementation(async () => GET());
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useLoader("exam-topics", loadExamTopics));
    expect(result.current).toMatchObject({ data: null, failed: false });
    await waitFor(() => expect(result.current.failed).toBe(true));

    act(() => result.current.retry());
    expect(result.current.failed).toBe(false);
    await waitFor(() => expect(result.current.data).toHaveLength(getAllTopics().length));

    await loadExamTopics();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("treats an error response as a failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    await expect(loadExamTopics()).rejects.toThrow("503");
  });
});
