"use client";

import Link from "next/link";
import Icon, { type IconName } from "@/components/ui/Icon";
import LogoutLink from "@/components/auth/LogoutLink";
import { usePopover } from "./usePopover";
import s from "./shell.module.css";

const ITEMS: readonly { href: string; label: string; icon: IconName }[] = [
  { href: "/avatar", label: "プロフィール", icon: "sprout" },
  { href: "/settings", label: "設定", icon: "settings" },
  { href: "/more#billing", label: "プランとお支払い", icon: "yen" },
  { href: "/tutorial", label: "使い方動画", icon: "play" },
];

export default function AccountMenu() {
  const { open, toggle, close, rootRef, buttonRef } = usePopover();
  return (
    <div ref={rootRef} className={s.popoverRoot}>
      <button
        ref={buttonRef}
        type="button"
        className={`${s.iconButton} ${s.accountButton}`}
        aria-expanded={open}
        aria-controls="shell-account"
        aria-label="アカウント"
        onClick={toggle}
      >
        <Icon name="user" />
      </button>
      {open && (
        <nav id="shell-account" className={`${s.popover} ${s.accountPopover}`} aria-label="アカウント">
          <ul>
            {ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={s.menuItem} onClick={close}>
                  <Icon name={item.icon} className={s.menuIcon} />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className={s.menuFoot}>
            <LogoutLink className={s.menuItem} />
          </div>
        </nav>
      )}
    </div>
  );
}
