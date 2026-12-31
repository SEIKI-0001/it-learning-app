import type { ReactNode } from "react";
import type { IconName } from "@/components/ui/Icon";
import { Pictogram } from "@/components/ui/Pictogram";

// 用語の一覧。文字だけの「用語｜説明」の2列は、スマホで説明の列が細くなり、どの行も同じ見た目になって探しにくい。
// 左に絵を置き、右に 名前 → 説明 を積む。
//   icon : 意味に合う線画アイコン（淡いタイルに入れる）
//   art  : しくみの違いを見せたい用語だけ、小さな絵（TermArt）を使う。1つの一覧の中では icon か art のどちらかにそろえる
// 絵は飾りなので読み上げない（用語名と説明がすべてを伝える）。

export type TermItem = {
  t: string;
  /** 用語名の見せ方を変えたいとき（番号を付けるなど）。省略時は t */
  label?: ReactNode;
  d: ReactNode;
  icon?: IconName;
  art?: ReactNode;
};

export function TermList({
  items,
  testId,
  attr = "data-term",
  className = "mt-2",
}: {
  items: readonly TermItem[];
  testId?: string;
  /** 行に付ける目印の属性名（値は t） */
  attr?: `data-${string}`;
  className?: string;
}) {
  return (
    <dl className={`divide-y divide-gray-100 ${className}`} data-testid={testId}>
      {items.map((x) => (
        <div
          key={x.t}
          className={`relative flex flex-col justify-center py-2 ${x.art ? "min-h-16 pl-[4.75rem]" : "min-h-[3.25rem] pl-12"}`}
          {...{ [attr]: x.t }}
        >
          <dt className="text-[14px] font-bold leading-snug text-gray-900">
            <span className="absolute left-0 top-2" aria-hidden>
              {x.art ?? (x.icon && <Pictogram name={x.icon} />)}
            </span>
            {x.label ?? x.t}
          </dt>
          <dd className="mt-0.5 text-[13px] leading-snug text-gray-700">{x.d}</dd>
        </div>
      ))}
    </dl>
  );
}
