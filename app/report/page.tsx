"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/lib/useAppState";
import { useStudyContext } from "@/lib/useStudyContext";
import { buildWeeklyReportFacts } from "@/lib/weeklyReportFacts";
import PageHeader from "@/components/ui/PageHeader";
import WeeklyReportView, { WeeklyReportActions } from "@/components/report/WeeklyReportView";
import LoadingScreen from "@/components/LoadingScreen";
import c from "@/components/progress/progressCompact.module.css";
import t from "@/components/today/todayView.module.css";

function formatDay(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${Number(m)}/${Number(d)}`;
}

// 直近7日の週間レポート。「学習の記録」から開く。保存済みの週のレポートは /journal/<id>。
// 数値はここで確定し(lib/weeklyReportFacts)、文章は AI またはテンプレートで添える。
export default function ReportPage() {
  const router = useRouter();
  const [state] = useAppState();

  useEffect(() => {
    if (state === null) router.replace("/onboarding");
  }, [state, router]);

  const { ready: studyReady, bookQueue } = useStudyContext(state);
  const facts = useMemo(
    () => (state && studyReady ? buildWeeklyReportFacts(state, new Date(), { book: bookQueue }) : null),
    [bookQueue, state, studyReady],
  );

  if (state === undefined || state === null || !facts) {
    return <LoadingScreen />;
  }

  return (
    <main className={`${t.view} ${c.theme}`}>
      <PageHeader
        back={{ href: "/journal", label: "学習の記録" }}
        title="週間レポート"
        description={`${formatDay(facts.period.start)}〜${formatDay(facts.period.end)} の1週間をふりかえります。`}
      />

      <div className="page-body page-body-wide">
        <div className="pb-6 pt-4 lg:pt-8">
          <WeeklyReportView facts={facts} />
        </div>
        <WeeklyReportActions facts={facts} />
      </div>
    </main>
  );
}
