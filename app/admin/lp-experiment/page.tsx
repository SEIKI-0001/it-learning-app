"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  LP_EXPERIMENT_ENABLED,
  LP_VARIANT_LABELS,
  lpVariantPath,
  type LpExperimentReport,
} from "@/lib/growth/lpExperiment";

type Loaded =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; report: LpExperimentReport };

const TH = "px-2 py-2 text-right font-medium whitespace-nowrap";
const TD = "px-2 py-2 text-right tabular-nums text-gray-700 whitespace-nowrap";

function Cell({ part, whole }: { part: number; whole: number }) {
  return (
    <td className={TD}>
      {part.toLocaleString("ja-JP")}人
      <span className="ml-1 text-gray-500">{whole ? `${((part / whole) * 100).toFixed(1)}%` : "—"}</span>
    </td>
  );
}

export default function LpExperimentAdminPage() {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/lp-experiment", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { report?: LpExperimentReport; error?: string };
        if (!res.ok || !data.report) throw new Error(data.error ?? `HTTP ${res.status}`);
        if (!cancelled) setLoaded({ status: "ok", report: data.report });
      })
      .catch((e: Error) => {
        if (!cancelled) setLoaded({ status: "error", message: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-1 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">LPの3案くらべ</h1>
          <Link href="/admin" className="text-sm font-medium text-brand-700">
            管理ビューへ →
          </Link>
        </div>
        <p className="mb-4 text-sm text-gray-600">
          {LP_EXPERIMENT_ENABLED
            ? "/lp を開いた人に、3案を同じ割合で出し分けています。同じ人には同じ案が出ます。"
            : "出し分けは止まっています。全員に従来のLPが出ています。"}
        </p>

        {loaded.status === "loading" && <p className="text-sm text-gray-600">集計を取得中…</p>}
        {loaded.status === "error" && (
          <p className="rounded-xl bg-amber-50 p-5 text-sm text-amber-800">
            集計を取得できませんでした（{loaded.message}）。ページを再読み込みしてください。
          </p>
        )}
        {loaded.status === "ok" && (
          <>
            <p className="mb-4 rounded-xl bg-white p-4 text-sm font-medium text-gray-800 shadow-sm">
              {loaded.report.enough
                ? "3案とも目安の人数に届きました。初回設定まで進んだ割合で比べられます。"
                : `まだ勝敗は決められません。1案あたり約${loaded.report.neededPerVariant}人が目安です。`}
            </p>
            <div className="overflow-x-auto rounded-xl bg-white p-3 shadow-sm">
              <table className="w-full text-sm">
                <thead className="text-gray-600">
                  <tr className="border-b border-gray-200">
                    <th className="px-2 py-2 text-left font-medium">案</th>
                    <th className={TH}>見た人</th>
                    <th className={TH}>教材を体験</th>
                    <th className={TH}>ログイン開始</th>
                    <th className={TH}>初回設定まで完了</th>
                  </tr>
                </thead>
                <tbody>
                  {loaded.report.results.map((r) => (
                    <tr key={r.variant} className="border-b border-gray-100">
                      <th className="px-2 py-2 text-left font-medium whitespace-nowrap text-gray-800">
                        <a className="underline" href={lpVariantPath(r.variant)}>
                          {LP_VARIANT_LABELS[r.variant]}
                        </a>
                      </th>
                      <td className={TD}>{r.visitors.toLocaleString("ja-JP")}人</td>
                      <Cell part={r.trial_start} whole={r.visitors} />
                      <Cell part={r.login_start} whole={r.visitors} />
                      <Cell part={r.onboarding_complete} whole={r.visitors} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-gray-600">
              最初に見た案ごとに、その端末でのその後の行動を数えています。別の端末で登録した人は含みません。
              案の名前のリンク（/lp/v/…）を直接開いた分は、この表に入りません。
            </p>
          </>
        )}
      </div>
    </main>
  );
}
