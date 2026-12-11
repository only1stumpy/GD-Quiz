"use client";

import { useRef, type KeyboardEvent } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import LanguageSelector from "@/components/ui/LanguageSelector";
import ThemeSelector from "@/components/ui/ThemeSelector";

const modes = [
    { key: "easy", href: "/quiz?mode=easy#mode-easy" },
    { key: "normal", href: "/quiz?mode=normal#mode-normal" },
    { key: "hard", href: "/quiz?mode=hard#mode-hard" },
    { key: "custom", href: "/quiz/custom" },
    { key: "friend", href: "/quiz/friend" },
] as const;

export default function Header() {
    const { locale } = useLocales();
    const pathname = usePathname();
    const showPalettePreview = pathname.startsWith("/palette/");
    const showModeNavigation = pathname !== "/" && !showPalettePreview;
    const disclosure = useRef<HTMLDetailsElement>(null);
    const activeMode = modes.find(({ key }) => pathname.split("/")[2] === key);

    function closeModeMenu() {
        if (disclosure.current) disclosure.current.open = false;
    }

    function handleMenuKey(event: KeyboardEvent<HTMLDetailsElement>) {
        if (event.key !== "Escape" || !disclosure.current?.open) return;
        closeModeMenu();
        disclosure.current.querySelector("summary")?.focus();
    }

    return (
        <header className="site-header">
            <div className={`site-header-inner${showModeNavigation ? "" : " site-header-inner--minimal"}`}>
                <Link className="site-brand" href="/" onClick={closeModeMenu}>
                    <span className="site-brand-mark" aria-hidden="true"><span /><span /><span /></span>
                    GD<span>Quiz</span>
                </Link>
                {showModeNavigation && (
                    <nav className="site-nav" aria-label={locale("main.navigation")}>
                        <div className="site-list">
                            <span className="site-nav-label">{locale("main.list")}</span>
                            <span className="site-list-name">{locale("main.globalList")}</span>
                        </div>
                        <span className="site-nav-multiply" aria-hidden="true">&times;</span>
                        <details
                            className="site-mode"
                            ref={disclosure}
                            onKeyDown={handleMenuKey}
                            onBlur={(event) => {
                                if (!event.currentTarget.contains(event.relatedTarget)) closeModeMenu();
                            }}
                        >
                            <summary className="site-mode-summary">
                                <span className="site-nav-label">{locale("main.mode")}</span>
                                <span className="site-mode-value">{locale(activeMode ? `quizPage.${activeMode.key}Button` : "main.allModes")}</span>
                                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                                    <path d="m2.5 4.5 3.5 3.5 3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </summary>
                            <ul className="site-mode-menu">
                                <li><Link href="/quiz" onClick={closeModeMenu}>{locale("main.allModes")}</Link></li>
                                {modes.map(({ key, href }) => (
                                    <li key={key}>
                                        <Link href={href} onClick={closeModeMenu} aria-current={activeMode?.key === key ? "true" : undefined}>
                                            {locale(`quizPage.${key}Button`)}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </details>
                    </nav>
                )}
                <div className="site-language site-preferences">
                    {!showPalettePreview && <ThemeSelector />}
                    <LanguageSelector />
                </div>
            </div>
        </header>
    );
}
