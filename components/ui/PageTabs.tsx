"use client";

// ページヘッダーのタブ。
//   - その画面の表示を切り替えるもの（onSelect）は PageTabs に渡す。
//   - 左の2列目が隠れる幅（lg 未満）では、代わりにセクション内のリンクを SectionTabs で出す。

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { resolveShellLocation } from "@/lib/shell/navigation";

export type PageTab<Id extends string = string> = { id: Id; label: string };

export function PageTabs<Id extends string>({
  label,
  tabs,
  current,
  onSelect,
}: {
  label: string;
  tabs: readonly PageTab<Id>[];
  current: Id;
  onSelect: (id: Id) => void;
}) {
  return (
    <div role="group" aria-label={label} className="page-tabs">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="page-tab"
          aria-pressed={tab.id === current}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function SectionTabs() {
  const location = resolveShellLocation(usePathname());
  const currentRef = useRef<HTMLAnchorElement>(null);

  // 右の方のタブにいるとき、いまの場所が見えるところまで送る（縦には動かさない）
  useEffect(() => {
    const element = currentRef.current;
    const row = element?.parentElement;
    if (!element || !row) return;
    row.scrollLeft = element.offsetLeft - (row.clientWidth - element.offsetWidth) / 2;
  }, []);

  // 1つしかないセクションでは、選ぶものが無いので出さない
  if (!location || location.section.links.length < 2) return null;
  return (
    <nav aria-label={`${location.section.label}の画面`} className="page-tabs page-tabs-section">
      {location.section.links.map((link) => {
        const active = link.href === location.link.href;
        return (
          <Link
            key={link.href}
            ref={active ? currentRef : undefined}
            href={link.href}
            className="page-tab"
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
