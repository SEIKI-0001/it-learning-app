import type { ShellBadge as Badge } from "@/lib/shell/notifications";
import s from "./shell.module.css";

/** アイコンの角に付く件数・新着の点。読み上げには中身の文を使う。 */
export default function ShellBadge({ badge, inline = false }: { badge: Badge | null; inline?: boolean }) {
  if (!badge) return null;
  return (
    <>
      <span aria-hidden className={s.badge} data-kind={badge.kind} data-inline={inline || undefined}>
        {badge.kind === "count" ? (badge.count > 99 ? "99+" : badge.count) : inline ? "新着" : null}
      </span>
      <span className="sr-only">（{badge.label}）</span>
    </>
  );
}
