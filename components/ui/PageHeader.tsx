// 共通ページヘッダー。画面の上端いっぱいに置き、左に画面名、右上にその画面の操作、下にタブを並べる。

import type { ReactNode } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { SectionTabs } from "@/components/ui/PageTabs";
import MochitGuide, { type MochitFace } from "@/components/mochit/MochitGuide";

type PageHeaderProps = {
  eyebrow?: ReactNode;
  title: string;
  description?: string;
  /** その画面でできる操作。右上に置く */
  actions?: ReactNode;
  /** 前の画面へ戻る導線。タイトルの上に小さく置く */
  back?: { href: string; label: string };
  /** 画面の表示を切り替えるタブ（PageTabs）。無い画面では、狭い幅のときだけセクション内のリンクを出す */
  tabs?: ReactNode;
  /** 配色「モチット」で、見出しのモチットが話す言葉と表情。省略時は description を話す */
  mochit?: { say: ReactNode; face?: MochitFace };
  children?: ReactNode;
};

export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
  tabs,
  mochit,
  children,
}: PageHeaderProps) {
  const say = mochit?.say ?? description;
  return (
    <header className="page-header mochit-band">
      <div className="mochit-panel">
        <div className="mochit-head">
          {back && (
            <Link
              href={back.href}
              className="-ml-1 mb-1 inline-flex items-center gap-0.5 justify-self-start text-xs text-gray-600 transition hover:text-gray-900"
            >
              <Icon name="chevron-left" className="h-3.5 w-3.5" />
              {back.label}
            </Link>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              {eyebrow && <p className="text-xs font-medium text-gray-600">{eyebrow}</p>}
              <h1 className="text-xl font-semibold leading-snug text-gray-900 md:text-2xl">{title}</h1>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
          <MochitGuide face={mochit?.face} />
          {description && (
            <p className="classic-only mt-1 text-sm leading-relaxed text-gray-600">{description}</p>
          )}
          {say && <div className="mochit-only mochit-say">{say}</div>}
        </div>
        {children && <div className="mochit-extra">{children}</div>}
      </div>
      {tabs ?? <SectionTabs />}
    </header>
  );
}
