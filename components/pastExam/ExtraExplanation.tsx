// 公式過去問の解説に足す、くわしい解説（選択肢ごと・用語・試験でのポイント）。
//
// 演習の流れを止めないよう、最初は閉じておき、読みたい人だけが開く。
// 中身は公開過去問ページ（/kakomon）と同じデータ。正誤が分かる内容なので、必ず回答後にだけ出すこと。

import type { ReactNode } from "react";
import { CHOICE_LABELS, type PastExamExtraExplanation } from "@/lib/pastExam/questionView";
import type { ChoiceKey } from "@/types";

type Item = { label: string; text: string; correct?: boolean };

type Props = { extra: PastExamExtraExplanation; correctChoice: ChoiceKey };

export default function ExtraExplanation({ extra, correctChoice }: Props) {
  if (extra.kind === "notes") {
    const { point, kind, items } = extra.notes;
    const heading = kind === "choices" ? "選択肢ごとの解説" : "記述ごとの解説";
    return (
      <Disclosure summary={`${heading}を見る`}>
        <p className="font-medium">{point}</p>
        <ItemList items={items} label={heading} />
      </Disclosure>
    );
  }

  const { conclusion, approach, statements, choices, terms, examPoint } = extra.detailed;
  return (
    <Disclosure summary="詳しい解説を見る">
      <p className="font-medium">{conclusion}</p>
      <Section title="考え方">
        <p>{approach}</p>
      </Section>
      {statements && (
        <Section title="記述ごとの解説">
          <ItemList
            label="記述ごとの解説"
            items={Object.entries(statements).map(([label, text]) => ({ label, text }))}
          />
        </Section>
      )}
      <Section title="選択肢ごとの解説">
        <ItemList
          label="選択肢ごとの解説"
          items={(Object.keys(CHOICE_LABELS) as ChoiceKey[]).map((key) => ({
            label: CHOICE_LABELS[key],
            text: choices[key],
            correct: key === correctChoice,
          }))}
        />
      </Section>
      <Section title="用語のおさらい">
        <dl className="space-y-2">
          {terms.map(({ term, text }) => (
            <div key={term}>
              <dt className="font-semibold">{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="試験でのポイント">
        <p>{examPoint}</p>
      </Section>
    </Disclosure>
  );
}

function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="rounded-lg border border-gray-200 bg-white">
      <summary className="min-h-11 cursor-pointer px-3 py-3 text-sm font-semibold text-brand-700">
        {summary}
      </summary>
      <div className="space-y-4 border-t border-gray-100 px-3 py-3 text-sm leading-relaxed text-gray-800">
        {children}
      </div>
    </details>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-semibold text-gray-500">{title}</h3>
      {children}
    </section>
  );
}

function ItemList({ items, label }: { items: Item[]; label: string }) {
  return (
    <ul className="space-y-2" aria-label={label}>
      {items.map((item) => (
        <li
          key={item.label}
          className={`flex gap-2.5 rounded-lg border px-3 py-2 ${
            item.correct ? "border-brand-500 bg-brand-50" : "border-gray-200 bg-white"
          }`}
        >
          <span className="shrink-0 font-bold">{item.label}</span>
          <span>
            {item.correct && <span className="mr-1.5 font-semibold text-brand-700">正解</span>}
            {item.text}
          </span>
        </li>
      ))}
    </ul>
  );
}
