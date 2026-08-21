"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { toggleDarkMode, useDarkMode, useNowMs } from "@/lib/browser-stores";
import { ApiStatusPanel } from "@/components/panels";
import { formatLongDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export { ThemeScript } from "@/components/theme-script";

const NAV = [
  { href: "/", pt: "Painel", en: "Dashboard" },
  { href: "/comando", pt: "Centro de comando", en: "Command centre" },
  { href: "/fontes", pt: "Fontes de dados", en: "Data sources" },
] as const;

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="none" stroke="var(--accent)" strokeWidth="1.5" />
      <path
        d="M3 19c3.2 0 3.2-3 6.5-3s3.3 3 6.5 3 3.2-3 6.5-3 3.3 3 6.5 3"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M3 24c3.2 0 3.2-3 6.5-3s3.3 3 6.5 3 3.2-3 6.5-3 3.3 3 6.5 3"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path d="M16 4v8M16 4l3 2.5M16 4l-3 2.5" stroke="var(--accent)" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LiveClock() {
  const { lang } = useI18n();
  const now = useNowMs();

  if (!now) {
    return <span className="hidden h-4 w-40 rounded bg-[var(--surface-2)] md:block" aria-hidden />;
  }

  const clock = new Intl.DateTimeFormat(lang === "pt" ? "pt-BR" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(now);

  return (
    <div className="hidden text-right md:block">
      <div className="readout text-sm font-medium">{clock}</div>
      <div className="text-[11px] text-[var(--muted)]">{formatLongDate(new Date(now), lang)}</div>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  active = false,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className="focus-ring flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
    >
      {children}
    </button>
  );
}

function SettingsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, setLang } = useI18n();
  const dark = useDarkMode();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  // The header uses backdrop-blur, and a backdrop-filter makes the element a
  // containing block for fixed-position descendants — the drawer was being
  // positioned against the header strip instead of the viewport. Rendering it
  // into <body> puts it back on the viewport.
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={lang === "pt" ? "Configurações" : "Settings"}>
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label={lang === "pt" ? "Fechar" : "Close"}
        onClick={onClose}
      />
      <div className="relative flex h-full w-full max-w-md flex-col gap-5 overflow-y-auto border-l border-[var(--line)] bg-[var(--bg)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            {lang === "pt" ? "Configurações" : "Settings"}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="focus-ring rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm"
          >
            {lang === "pt" ? "Fechar" : "Close"}
          </button>
        </div>

        <section className="card p-4">
          <div className="eyebrow mb-3">{lang === "pt" ? "Preferências" : "Preferences"}</div>
          <div className="flex items-center justify-between py-2">
            <span className="text-sm">{lang === "pt" ? "Idioma" : "Language"}</span>
            <div className="flex overflow-hidden rounded-lg border border-[var(--line)]">
              {(["pt", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider ${
                    lang === code ? "bg-[var(--accent)] text-white" : "text-[var(--muted)]"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--line)] py-2">
            <span className="text-sm">{lang === "pt" ? "Tema escuro" : "Dark theme"}</span>
            <button
              type="button"
              role="switch"
              aria-checked={dark}
              onClick={toggleDarkMode}
              className={`focus-ring relative h-6 w-11 rounded-full transition-colors ${
                dark ? "bg-[var(--accent)]" : "bg-[var(--line-strong)]"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  dark ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>
        </section>

        <ApiStatusPanel />

        <p className="text-xs leading-relaxed text-[var(--muted)]">
          {lang === "pt"
            ? "As notificações push ainda não estão configuradas. A arquitetura de regras (Meus alertas, no painel) já grava suas preferências localmente e é avaliada a cada atualização de dados."
            : "Push notifications are not configured yet. The rules architecture (My watchlist, on the dashboard) already stores your preferences locally and is evaluated on every data refresh."}
        </p>
      </div>
    </div>,
    document.body,
  );
}

export function SiteHeader() {
  const { lang, setLang, t } = useI18n();
  const dark = useDarkMode();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const register = () => navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    window.addEventListener("load", register);
    return () => window.removeEventListener("load", register);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1800px] items-center gap-3 px-3 py-2.5 sm:px-5">
        <Link href="/" className="focus-ring flex items-center gap-2.5">
          <BrandMark />
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-tight">{t("appName")}</span>
            <span className="hidden text-[11px] text-[var(--muted)] sm:block">
              Riviera de São Lourenço · Bertioga · SP
            </span>
          </span>
        </Link>

        <nav aria-label={lang === "pt" ? "Navegação principal" : "Main navigation"} className="ml-2 hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`focus-ring rounded-lg px-3 py-1.5 text-sm transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                        : "text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {lang === "pt" ? item.pt : item.en}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LiveClock />
          <div className="flex overflow-hidden rounded-lg border border-[var(--line)]" role="group" aria-label={lang === "pt" ? "Idioma" : "Language"}>
            {(["pt", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`focus-ring px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider ${
                  lang === code ? "bg-[var(--accent)] text-white" : "text-[var(--muted)]"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
          <IconButton label={dark ? (lang === "pt" ? "Tema claro" : "Light theme") : lang === "pt" ? "Tema escuro" : "Dark theme"} onClick={toggleDarkMode} active={dark}>
            {dark ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" strokeLinejoin="round" />
              </svg>
            )}
          </IconButton>
          <IconButton label={t("settings")} onClick={() => setSettingsOpen(true)}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1A1.6 1.6 0 008 19.4a1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1A1.6 1.6 0 004.6 8a1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z" strokeLinejoin="round" />
            </svg>
          </IconButton>
        </div>
      </div>

      <nav aria-label={lang === "pt" ? "Navegação principal" : "Main navigation"} className="border-t border-[var(--line)] lg:hidden">
        <ul className="mx-auto flex max-w-[1800px] gap-1 overflow-x-auto px-3 py-1.5">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`focus-ring block whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] ${
                    active ? "bg-[var(--accent-soft)] font-medium text-[var(--accent)]" : "text-[var(--muted)]"
                  }`}
                >
                  {lang === "pt" ? item.pt : item.en}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  );
}

export function SiteFooter() {
  const { lang, t } = useI18n();
  return (
    <footer className="mt-8 border-t border-[var(--line)] px-3 py-6 sm:px-5">
      <div className="mx-auto flex max-w-[1800px] flex-col gap-3 text-xs text-[var(--muted)]">
        <p className="max-w-4xl leading-relaxed">{t("disclaimer")}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link href="/fontes" className="focus-ring underline underline-offset-2 hover:text-[var(--text)]">
            {t("sources")}
          </Link>
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring underline underline-offset-2 hover:text-[var(--text)]"
          >
            Open-Meteo
          </a>
          <a
            href="https://www.marinha.mil.br/chm/"
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring underline underline-offset-2 hover:text-[var(--text)]"
          >
            Marinha do Brasil / CHM
          </a>
          <a
            href="https://alertas2.inmet.gov.br/"
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring underline underline-offset-2 hover:text-[var(--text)]"
          >
            INMET
          </a>
          <span className="ml-auto">
            {lang === "pt"
              ? "Projeto independente — não é um serviço oficial."
              : "Independent project — not an official service."}
          </span>
        </div>
      </div>
    </footer>
  );
}
