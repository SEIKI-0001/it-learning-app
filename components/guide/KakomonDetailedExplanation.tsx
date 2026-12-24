import { CHOICE_LABELS } from "@/lib/pastExam/questionView";
import type { KakomonDetailedExplanation as Detailed } from "@/lib/publicPages/kakomonEnrich";
import type { ChoiceKey } from "@/types";

// 公開過去問ページの詳しい解説。
// 正解と結論 → 考え方 →（組合せ問題だけ）記述ごと → 選択肢ごと → 用語のおさらい → 試験でのポイント。
// ページ側の見出し（h2）と重ならないよう、中の見出しは h3 にする。

type Props = { detailed: Detailed; correctChoice: ChoiceKey };

export default function KakomonDetailedExplanation({ detailed, correctChoice }: Props) {
  return (
    <>
      <p className="k-point">{detailed.conclusion}</p>
      <h3 className="k-notes-title">考え方</h3>
      <p className="k-explanation">{detailed.approach}</p>
      {detailed.statements && (
        <>
          <h3 className="k-notes-title">記述ごとの解説</h3>
          <dl className="k-notes">
            {Object.entries(detailed.statements).map(([label, text]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <h3 className="k-notes-title">選択肢ごとの解説</h3>
      <dl className="k-notes">
        {(Object.keys(CHOICE_LABELS) as ChoiceKey[]).map((key) => (
          <div key={key} className={key === correctChoice ? "is-correct" : undefined}>
            <dt>
              {CHOICE_LABELS[key]}
              {key === correctChoice && <span className="k-notes-badge">正解</span>}
            </dt>
            <dd>{detailed.choices[key]}</dd>
          </div>
        ))}
      </dl>
      <h3 className="k-notes-title">用語のおさらい</h3>
      <dl className="k-terms">
        {detailed.terms.map(({ term, text }) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <h3 className="k-notes-title">試験でのポイント</h3>
      <p className="k-explanation">{detailed.examPoint}</p>
    </>
  );
}
