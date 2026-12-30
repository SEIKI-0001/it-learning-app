"use client";

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import type { ShellNotifications } from "@/lib/shell/notifications";
import { usePopover } from "./usePopover";
import s from "./shell.module.css";

export default function NotificationBell({ items }: { items: ShellNotifications["items"] }) {
  const { open, toggle, close, rootRef, buttonRef } = usePopover();
  return (
    <div ref={rootRef} className={s.popoverRoot}>
      <button
        ref={buttonRef}
        type="button"
        className={s.iconButton}
        aria-expanded={open}
        aria-controls="shell-notifications"
        aria-label={items.length > 0 ? `お知らせ（${items.length}件）` : "お知らせ"}
        onClick={toggle}
      >
        <Icon name="bell" />
        {items.length > 0 && (
          <span aria-hidden className={s.badge} data-kind="count">
            {items.length}
          </span>
        )}
      </button>
      {open && (
        <section id="shell-notifications" className={s.popover} aria-label="お知らせ">
          <h2 className={s.popoverTitle}>お知らせ</h2>
          {items.length === 0 ? (
            <p className={s.popoverEmpty}>新しいお知らせはありません</p>
          ) : (
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className={s.notice} onClick={close}>
                    <Icon
                      name={item.id === "weekly-report" ? "calendar" : "clipboard"}
                      className={s.noticeIcon}
                    />
                    <span>
                      <span className={s.noticeTitle}>{item.title}</span>
                      <span className={s.noticeBody}>{item.body}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
