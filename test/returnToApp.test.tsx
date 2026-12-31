// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ReturnToAppLink from "@/components/guide/ReturnToAppLink";
import { LAST_APP_PATH_KEY, readLastAppPath, saveLastAppPath } from "@/lib/shell/lastAppPath";
import { clearLocalUserData } from "@/lib/userSession";

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("公開ページの「学習に戻る」", () => {
  it("アプリを使ったことがない人とサーバーの HTML には出さない", () => {
    const { container } = render(<ReturnToAppLink placement="header" />);
    expect(container).toBeEmptyDOMElement();

    saveLastAppPath("/learn");
    expect(renderToString(<ReturnToAppLink placement="header" />)).toBe("");
  });

  it("最後に開いていたアプリの画面へ戻る", () => {
    saveLastAppPath("/learn/information-security");
    render(<ReturnToAppLink placement="header" />);
    expect(screen.getByRole("link", { name: "学習に戻る" })).toHaveAttribute("href", "/learn/information-security");
  });

  it("アプリの画面でない値は使わない", () => {
    for (const value of ["https://example.com/learn", "//example.com", "/guide", "javascript:alert(1)", ""]) {
      window.localStorage.setItem(LAST_APP_PATH_KEY, value);
      expect(readLastAppPath(), value).toBeNull();
    }
  });

  it("ログアウトすると消える", () => {
    saveLastAppPath("/today");
    clearLocalUserData();
    expect(readLastAppPath()).toBeNull();
  });
});
