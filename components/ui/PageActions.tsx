import type { ReactNode } from "react";

/**
 * その画面の主ボタンと副ボタン。右下に並べ、画面の下に留める（副 → 主の順で、主がいちばん右）。
 * ページ本文（.page-body）の最後に置く。見た目は globals.css の .page-actions。
 */
export default function PageActions({
  children,
  note,
  guide,
}: {
  children: ReactNode;
  /** ボタンが何を始めるのかの短い説明。左側に置く */
  note?: ReactNode;
  /** 操作ガイド（lib/firstRunGuide）が照らすときの名前 */
  guide?: string;
}) {
  return (
    <div className="page-actions" data-page-actions data-guide={guide}>
      {note && <div className="page-actions-note">{note}</div>}
      <div className="page-actions-buttons">{children}</div>
    </div>
  );
}
