// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AccountLinkSettings from "@/components/settings/AccountLinkSettings";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

function respond(body: unknown, ok = true) {
  return { ok, json: async () => body };
}

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
});

describe("AccountLinkSettings: LINEを替える", () => {
  it("連携済みなら、押したときだけコードの入力欄を出し、入力したコードを送る", async () => {
    fetchMock.mockResolvedValueOnce(respond({ line: true, google: true }));
    render(<AccountLinkSettings />);
    const change = await screen.findByRole("button", { name: "LINEを替える" });
    expect(screen.queryByLabelText("LINEに届いた連携コード")).toBeNull();

    fireEvent.click(change);
    expect(screen.getByText(/今までのLINEには届かなくなります/)).toBeTruthy();
    const submit = screen.getByRole("button", { name: "このLINEに替える" });
    expect(submit.hasAttribute("disabled")).toBe(true);

    fireEvent.change(screen.getByLabelText("LINEに届いた連携コード"), { target: { value: "ABC" } });
    fetchMock.mockResolvedValueOnce(respond({ error: "使えないコードです。" }, false));
    fireEvent.click(submit);
    expect((await screen.findByRole("alert")).textContent).toBe("使えないコードです。");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ action: "complete", code: "ABC" });
  });

  it("Googleだけなら、最初から入力欄を出す", async () => {
    fetchMock.mockResolvedValueOnce(respond({ line: false, google: true }));
    render(<AccountLinkSettings />);
    expect(await screen.findByLabelText("LINEに届いた連携コード")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "LINEを替える" })).toBeNull();
  });
});
