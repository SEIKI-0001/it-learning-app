import Link from "next/link";
import BillingSection from "@/components/billing/BillingSection";
import PageHeader from "@/components/ui/PageHeader";
import Icon, { type IconName } from "@/components/ui/Icon";
import LogoutLink from "@/components/auth/LogoutLink";
import FloatingMochitVisibilityControl from "@/components/mochit/FloatingMochitVisibilityControl";
import MochitWorryPicker from "@/components/mochit/MochitWorryPicker";
import OpinionBox from "@/components/opinions/OpinionBox";
import FirstRunGuide from "@/components/guide/FirstRunGuide";
import { FIRST_RUN_GUIDE_HREF, pageGuideHref } from "@/lib/firstRunGuide";

const GROUPS: readonly {
  title: string;
  links: readonly { href: string; icon: IconName; title: string; description: string }[];
}[] = [
  {
    title: "使い方",
    links: [
      { href: "/tutorial", icon: "play", title: "使い方動画", description: "このアプリでの勉強の進め方（約1分）" },
      {
        href: FIRST_RUN_GUIDE_HREF,
        icon: "lightbulb",
        title: "操作ガイド",
        description: "「今日」の画面で、使い方をもう一度案内します",
      },
      {
        href: pageGuideHref("learn"),
        icon: "library",
        title: "「学ぶ」の見方",
        description: "教材の探し方と、章・レッスンの開き方",
      },
      {
        href: pageGuideHref("progress"),
        icon: "chart",
        title: "「進捗」の見方",
        description: "合格準備度と、合格までの道のりの読み方",
      },
      {
        href: pageGuideHref("more"),
        icon: "ellipsis",
        title: "このページの見方",
        description: "使い方・意見箱・プランの場所",
      },
    ],
  },
  {
    title: "お試し機能",
    links: [
      {
        href: "/netlab",
        icon: "server",
        title: "ネットワーク構築ラボ（β）",
        description: "オフィスに機器を置いてつなぎ、通信を確かめる",
      },
    ],
  },
] as const;

export default function MorePage() {
  return (
    <main>
      <PageHeader
        title="使い方・プラン"
        description="使い方の案内と、ご意見、プランの確認はこちらです。"
        mochit={{ say: "困っていることを教えて。ぴったりの場所へ案内するよ。" }}
      />

      <div className="page-body space-y-7 py-6">
        <MochitWorryPicker />
        {GROUPS.map((group) => (
          <section key={group.title} data-guide={`more-${group.title}`}>
            <h2 className="mb-2 text-xs font-semibold text-gray-500">{group.title}</h2>
            <div className="overflow-hidden rounded-xl bg-white border border-gray-200">
              {group.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center gap-3 border-b border-gray-100 px-4 py-3.5 transition last:border-b-0 hover:bg-gray-50 active:bg-gray-100"
                >
                  <Icon name={link.icon} className="h-5 w-5 shrink-0 text-gray-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-gray-900">{link.title}</span>
                    <span className="mt-0.5 block text-xs text-gray-500">{link.description}</span>
                  </span>
                  <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-gray-500 transition group-hover:text-brand-600" />
                </Link>
              ))}
            </div>
          </section>
        ))}

        <section data-guide="more-opinions">
          <h2 className="mb-2 text-xs font-semibold text-gray-500">意見箱</h2>
          <OpinionBox />
        </section>

        <FloatingMochitVisibilityControl restoreOnly />

        <BillingSection />

        <section className="pt-2 text-center">
          <LogoutLink className="text-xs text-gray-500 underline underline-offset-4" />
        </section>
      </div>

      <FirstRunGuide guide="more" />
    </main>
  );
}
