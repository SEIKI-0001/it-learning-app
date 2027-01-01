"use client";

// アプリの枠。デスクトップアプリと同じ配置で、画面を移っても残り続ける。
//   ヘッダー（ロゴ／検索・お知らせ・アカウント）
//   左1列目 = セクションのアイコン、2列目 = セクション内のリンク
// lg 未満では左の2列を☰のメニューにたたみ、主なセクションは下部バーに残す。
// 本文のずらし幅は globals.css の body:has([data-app-shell]) で持つ。

import { useEffect, useRef } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import {
  SHELL_SECTIONS,
  type ShellLink,
  type ShellLocation,
  type ShellSection,
} from "@/lib/shell/navigation";
import { saveLastAppPath } from "@/lib/shell/lastAppPath";
import type { ShellBadge as Badge, ShellNotifications } from "@/lib/shell/notifications";
import AccountMenu from "./AccountMenu";
import NotificationBell from "./NotificationBell";
import ShellBadge from "./ShellBadge";
import ShellSearch from "./ShellSearch";
import { useShellNotifications } from "./useShellNotifications";
import s from "./shell.module.css";

const PRIMARY = SHELL_SECTIONS.filter((section) => section.id !== "more");
const MORE = SHELL_SECTIONS.filter((section) => section.id === "more");

function sectionBadge(section: ShellSection, notifications: ShellNotifications): Badge | null {
  if (section.id === "today") return notifications.today;
  if (section.id === "progress") return notifications.report;
  return null;
}

function linkBadge(link: ShellLink, notifications: ShellNotifications): Badge | null {
  if (link.href === "/today") return notifications.today;
  if (link.href === "/journal") return notifications.report;
  return null;
}

function SectionIcons({
  sections,
  location,
  notifications,
}: {
  sections: readonly ShellSection[];
  location: ShellLocation;
  notifications: ShellNotifications;
}) {
  return (
    <ul>
      {sections.map((section) => (
        <li key={section.id}>
          <Link
            href={section.href}
            className={s.railLink}
            aria-current={section.id === location.section.id ? "page" : undefined}
          >
            <span className={s.railIcon}>
              <Icon name={section.icon} />
            </span>
            {section.label}
            <ShellBadge badge={sectionBadge(section, notifications)} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function SectionLinks({
  section,
  location,
  notifications,
  onNavigate,
}: {
  section: ShellSection;
  location: ShellLocation;
  notifications: ShellNotifications;
  onNavigate?: () => void;
}) {
  return (
    <>
      <ul>
        {section.links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className={s.columnLink}
              aria-current={link.href === location.link.href ? "page" : undefined}
              onClick={onNavigate}
            >
              <Icon name={link.icon} className={s.menuIcon} />
              <span className={s.columnLabel}>{link.label}</span>
              <ShellBadge badge={linkBadge(link, notifications)} inline />
            </Link>
          </li>
        ))}
      </ul>
      {section.readings && (
        <div className={s.readings}>
          <p className={s.columnTitle}>読みもの</p>
          <ul>
            {section.readings.map((reading) => (
              <li key={reading.href}>
                <Link href={reading.href} className={s.columnLink} onClick={onNavigate}>
                  <Icon name={reading.icon} className={s.menuIcon} />
                  <span className={s.columnLabel}>{reading.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

export default function AppShell({ location, pathname }: { location: ShellLocation; pathname: string }) {
  const notifications = useShellNotifications();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const closeDrawer = () => drawerRef.current?.close();

  // 戻る操作などで画面が変わったときも閉じる
  useEffect(() => {
    if (drawerRef.current?.open) drawerRef.current.close();
  }, [pathname]);

  // 公開ページの「学習に戻る」で、この画面へ帰ってこられるようにする
  useEffect(() => saveLastAppPath(pathname), [pathname]);

  // スマホのタブ（PageTabs の SectionTabs）にも新着の印を出す（globals.css の .page-tab）
  const hasReport = notifications.report !== null;
  useEffect(() => {
    document.documentElement.toggleAttribute("data-unread-report", hasReport);
  }, [hasReport]);

  return (
    <div data-app-shell className={s.shell}>
      <header className={s.header}>
        <button
          type="button"
          className={`${s.iconButton} ${s.menuButton}`}
          aria-label="メニューを開く"
          aria-haspopup="dialog"
          onClick={() => drawerRef.current?.showModal()}
        >
          <Icon name="menu" />
        </button>
        <Link href="/today" className={s.logo} aria-label="ITパスポート学習コーチ 今日の学習へ">
          <span aria-hidden className={s.logoMark}>
            IP
          </span>
          <span className={s.logoText}>ITパスポート学習コーチ</span>
        </Link>
        <div className={s.tools}>
          <ShellSearch />
          <NotificationBell items={notifications.items} />
          <AccountMenu />
        </div>
      </header>

      <nav aria-label="メインナビゲーション" data-app-nav className={s.rail}>
        <SectionIcons sections={PRIMARY} location={location} notifications={notifications} />
        <SectionIcons sections={MORE} location={location} notifications={notifications} />
      </nav>

      <nav aria-label={`${location.section.label}のメニュー`} className={s.column}>
        <p className={s.columnTitle}>{location.section.label}</p>
        <SectionLinks section={location.section} location={location} notifications={notifications} />
      </nav>

      <nav aria-label="メインナビゲーション" data-app-nav className={s.bottomBar}>
        <SectionIcons sections={PRIMARY} location={location} notifications={notifications} />
      </nav>

      {/* 背景（dialog 自身）を押したら閉じる */}
      <dialog
        ref={drawerRef}
        className={s.drawer}
        aria-label="メニュー"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
      >
        <div className={s.drawerBody}>
          <div className={s.drawerHead}>
            <span className={s.logoText}>メニュー</span>
            <button type="button" className={s.iconButton} aria-label="メニューを閉じる" onClick={closeDrawer}>
              <Icon name="x" />
            </button>
          </div>
          {SHELL_SECTIONS.map((section) => (
            <section key={section.id} aria-label={section.label} className={s.drawerSection}>
              <p className={s.columnTitle}>{section.label}</p>
              <SectionLinks
                section={section}
                location={location}
                notifications={notifications}
                onNavigate={closeDrawer}
              />
            </section>
          ))}
        </div>
      </dialog>
    </div>
  );
}
