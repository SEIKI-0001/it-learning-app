import Image from "next/image";
import { createElement } from "react";
import type { Topic } from "@/types/content";
import DiagramRenderer from "@/components/diagrams/DiagramRenderer";
import CheckQuestionCard from "@/components/learn/CheckQuestionCard";
import ExplanationSlides, {
  type ExplanationSlide,
} from "@/components/learn/ExplanationSlides";
import { MochitTalkButton } from "@/components/mochit/MochitTalkCard";
import { hookTalk } from "@/lib/mochitAi/talk";
import AddToReviewButton from "@/components/learn/AddToReviewButton";
import VisualLearningSection from "@/components/visual-learning/VisualLearningSection";
import ProcessDemoSection from "@/components/learn/ProcessDemoSection";
import { getTopicExperience } from "@/components/experiences/registry";
import { PointsPanel } from "@/components/experiences/diagram/DiagramParts";
import { ExperienceSlideDeck } from "@/components/experiences/ui";
import { topicTakeaways } from "@/data/topics/takeaways";
import Icon, { type IconName } from "@/components/ui/Icon";
import { Exam2027Notice } from "@/components/ui/Exam2027";

export function buildExplanationSlides(topic: Topic, quizHref?: string): ExplanationSlide[] {
  const processDemo = topic.processDemo;
  // テーマ専用に作り込んだ「体験コンポーネント」があれば、汎用カード図解の
  // 代わりにそれを描画する（テーマごとに見せ方を最適化するための仕組み）。
  // レジストリから取り出した既存コンポーネントなので createElement で描画する
  // （render 中に新規コンポーネントを定義しているわけではない）。
  const experience = getTopicExperience(topic.id);
  const takeaway = topicTakeaways[topic.id];
  const explanationKeyPoints = topic.explanation.keyPoints ?? [];
  const explanationSlides: ExplanationSlide[] = [];

  if (experience) {
    explanationSlides.push({
      id: "experience",
      label: "体験して理解",
      content: (
        <ExperienceSlideDeck quizHref={quizHref}>
          {createElement(experience)}
          {/* 教材の最後に、試験で見分けるポイントをまとめた1枚を足す */}
          {takeaway && <PointsPanel points={takeaway.points} traps={takeaway.traps} />}
        </ExperienceSlideDeck>
      ),
    });
    return explanationSlides;
  } else if (processDemo) {
    explanationSlides.push({
      id: "process-demo",
      label: "体験して理解",
      content: <ProcessDemoSection demo={processDemo} />,
    });
  } else if (topic.visualLearning) {
    explanationSlides.push({
      id: "visual-learning",
      label: "図で理解する",
      content: <VisualLearningSection visualLearning={topic.visualLearning} />,
    });
  }

  explanationSlides.push({
    id: "concept",
    label: "イメージをつかむ",
    content: (
      <section className="rounded-xl bg-white p-4 ring-1 ring-gray-200">
        <h3 className="text-base font-bold text-gray-800">
          {topic.conceptCard.heading}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-700">
          {topic.conceptCard.body}
        </p>
        {topic.conceptCard.analogy && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm leading-relaxed text-amber-800">
            たとえると…&nbsp;{topic.conceptCard.analogy}
          </p>
        )}
        {topic.conceptCard.diagram && (
          <div className="mt-4">
            <DiagramRenderer spec={topic.conceptCard.diagram} />
          </div>
        )}
      </section>
    ),
  });

  explanationSlides.push({
    id: "exam-points",
    label: "試験ポイント",
    content: (
      <section className="rounded-xl bg-white p-4 ring-1 ring-gray-200">
        <h3 className="text-base font-bold text-gray-800">試験ポイント</h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-700">
          {topic.explanation.body}
        </p>
        {explanationKeyPoints.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {explanationKeyPoints.map((keyPoint, index) => (
              <li
                key={index}
                className="flex gap-2 text-sm font-semibold text-gray-700"
              >
                <span aria-hidden className="text-brand-500">
                  ✓
                </span>
                {keyPoint}
              </li>
            ))}
          </ul>
        )}
        {topic.explanation.diagram && (
          <div className="mt-4">
            <DiagramRenderer spec={topic.explanation.diagram} />
          </div>
        )}
      </section>
    ),
  });

  return explanationSlides;
}

// トピックの本文スタック（理解パート→解説→[確認問題]）。
// トピック詳細ページと「今日の学習メニュー」で同一の内容を表示するため共有する。
// directive を付けないことで、サーバ（トピック詳細）/クライアント（today）両方の
// ツリーから描画できる。
export default function TopicContent({
  topic,
  showCheckQuestions = true,
  quizHref,
  talkWithMochit = false,
}: {
  topic: Topic;
  showCheckQuestions?: boolean;
  /** 冒頭の問いかけに、モチットへ答えられるようにする。モチットのいない公開ページでは付けない。 */
  talkWithMochit?: boolean;
  /** 解説の最後から進む確認問題（例: "#lesson-quiz"）。 */
  quizHref?: string;
}) {
  const explanationSlides = buildExplanationSlides(topic, quizHref);
  const answerHook = talkWithMochit && topic.hookQuestion ? (
    // ボタンは読み込み後に出るので、読んでいる位置がずれないよう場所を取っておく
    <div className="mt-3 min-h-10">
      <MochitTalkButton action={{ label: "モチットに答えてみる", talk: hookTalk(topic.id, topic.hookQuestion) }} />
    </div>
  ) : null;

  return (
    <div className="space-y-8">
      <Exam2027Notice id={topic.id} />

      {/* 導入: 用語説明の前に「なぜこの概念が必要か」を問いかけて引き込む。
          見た目は解説パネル冒頭（experiences/ui の Panel + SectionTitle + 説明文）に揃える。 */}
      {topic.hookQuestion && (
        <section className="classic-only rounded-xl bg-white p-5 ring-1 ring-gray-200">
          <h2 className="flex items-start gap-2.5 text-lg font-bold leading-snug text-gray-900 [word-break:auto-phrase]">
            <span
              aria-hidden
              className="mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-md bg-gray-900 text-white"
            >
              <Icon name="help" className="h-4 w-4" />
            </span>
            最初に考えてみよう
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-gray-600">
            {topic.hookQuestion}
          </p>
          {answerHook}
        </section>
      )}

      {/* 配色「モチット」では、同じ問いかけをモチットの吹き出しで出す */}
      {topic.hookQuestion && (
        <section className="mochit-only" aria-label="最初に考えてみよう">
          <div className="mochit-talk">
            <Image src="/characters/mochit/thinking.webp" width={512} height={512} alt="" unoptimized />
            <div className="mochit-say">
              <p className="mochit-tag">最初に考えてみよう</p>
              <p>{topic.hookQuestion}</p>
              {answerHook}
            </div>
          </div>
        </section>
      )}

      {/* 解説: 内容を1枚ずつ横に進める */}
      <ExplanationSlides title="解説" slides={explanationSlides} quizHref={quizHref} />

      {/* ③ 確認問題（today では完了クイズを別に出すため非表示にできる） */}
      {showCheckQuestions && (
        <Section icon="pen" title="確認問題">
          <ul className="space-y-4">
            {topic.checkQuestions.map((q, i) => (
              <li key={q.id}>
                <CheckQuestionCard q={q} number={i + 1} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

// 「あとで思い出すための復習」。
// today では「今日の学習を完了する」ボタンより下
// （ページ最下部）に置きたいため、本文スタック（TopicContent）から切り出して
// 独立コンポーネントにしている。トピック詳細では従来どおり本文の続き
// （確認問題のあと）に並べて表示する。
//
// 「参考書で探すキーワード」(Topic.referenceHints) と「関連する過去問分野」
// (Topic.kakomonFields) はここには出さない。参考書案内は「このセクション →
// 参考書の○章○節」を直接示す LessonReferenceGuide / TodayReferenceGuide に一本化し、
// kakomonFields は過去問出題・弱点分析・復習推薦・学習計画生成・分野別進捗判定で
// 使う内部データとして残す（どちらもデータはそのまま、UI 表示だけを外している）。
export function TopicReviewSections({ topic }: { topic: Topic }) {
  return (
    <div className="space-y-8">
      {/* 復習プロンプト */}
      <Section icon="rotate" title="あとで思い出すための復習">
        <details className="rounded-xl border border-gray-200 bg-white px-4 py-3">
          <summary className="cursor-pointer text-sm font-bold text-gray-800">
            {topic.reviewPrompt.question}
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-gray-600">
            {topic.reviewPrompt.answer}
          </p>
        </details>
        <div className="mt-4">
          <AddToReviewButton topicId={topic.id} />
        </div>
      </Section>
    </div>
  );
}

/** セクションの見出し＋本体の共通ラッパ */
function Section({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-gray-800">
        <Icon name={icon} className="h-5 w-5 flex-none text-brand-600" />
        {title}
      </h2>
      {children}
    </section>
  );
}
