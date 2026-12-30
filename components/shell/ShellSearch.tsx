"use client";

// ヘッダーの検索。PCは入力欄を常に出し、スマホはアイコンから開く。
// 教材データを含む索引は、入力欄に触れたときに読み込む。

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import Icon from "@/components/ui/Icon";
import type { SearchResult } from "@/lib/shell/searchIndex";
import s from "./shell.module.css";

type SearchFn = (query: string) => SearchResult[];

export default function ShellSearch() {
  const router = useRouter();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(0);
  const [search, setSearch] = useState<SearchFn | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () => {
    if (search) return;
    setFailed(false);
    void import("@/lib/shell/searchIndex")
      .then((module) => setSearch(() => module.searchApp))
      .catch(() => setFailed(true));
  };
  const close = () => {
    setExpanded(false);
    setActive(0);
  };

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [expanded]);

  const results = search && query.trim() ? search(query) : [];
  const showPanel = expanded && query.trim().length > 0;

  const go = (result: SearchResult | undefined) => {
    if (!result) return;
    setQuery("");
    close();
    inputRef.current?.blur();
    router.push(result.href);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // 日本語の変換を確定する Enter では移動しない
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      close();
      if (toggleRef.current?.offsetParent) toggleRef.current.focus();
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(results[active]);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && results.length > 0) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => (index + step + results.length) % results.length);
    }
  };

  return (
    <div ref={rootRef} className={s.search} data-open={expanded || undefined}>
      <button
        ref={toggleRef}
        type="button"
        className={`${s.iconButton} ${s.searchToggle}`}
        aria-label="検索を開く"
        aria-expanded={expanded}
        onClick={() => {
          // 押した流れのまま表示してフォーカスする（後回しにすると iOS でキーボードが開かない）
          flushSync(() => setExpanded(true));
          inputRef.current?.focus();
        }}
      >
        <Icon name="search" />
      </button>
      <div className={s.searchField}>
        <Icon name="search" className={s.searchIcon} />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="レッスン・単語・画面を検索"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && results[active] ? `${listId}-${active}` : undefined}
          placeholder="レッスン・単語・画面を検索"
          autoComplete="off"
          value={query}
          onFocus={() => {
            setExpanded(true);
            load();
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setExpanded(true);
          }}
          onKeyDown={onKeyDown}
        />
        <button type="button" className={s.searchClose} onClick={() => { setQuery(""); close(); }}>
          閉じる
        </button>
      </div>
      {showPanel && (
        <div className={`${s.popover} ${s.searchPanel}`}>
          <ul id={listId} role="listbox" aria-label="検索結果">
            {results.map((result, index) => (
              <li
                key={result.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={s.result}
                onPointerMove={() => setActive(index)}
                onClick={() => go(result)}
              >
                <Icon name={result.icon} className={s.menuIcon} />
                <span className={s.resultText}>
                  <span className={s.noticeTitle}>{result.title}</span>
                  <span className={s.noticeBody}>{result.sub}</span>
                </span>
                <span className={s.resultKind}>{result.kind}</span>
              </li>
            ))}
          </ul>
          {results.length === 0 && (
            <p className={s.popoverEmpty} role="status">
              {failed
                ? "検索を読み込めませんでした。通信状況を確認して、もう一度お試しください。"
                : search
                  ? "見つかりませんでした。別の言葉で試してください。"
                  : "読み込み中…"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
