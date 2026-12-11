"use client";

import { Link, usePathname } from "@/i18n/navigation";
import LanguageSelector from "@/components/ui/LanguageSelector";
import ThemeSelector from "@/components/ui/ThemeSelector";

export default function Header() {
    const pathname = usePathname();
    const showPalettePreview = pathname.startsWith("/palette/");

    return (
        <header className="site-header">
            <div className="site-header-inner">
                <Link className="site-brand" href="/">
                    <span className="site-brand-mark" aria-hidden="true"><span /><span /><span /></span>
                    GD<span>Quiz</span>
                </Link>
                <div className="site-language site-preferences">
                    {!showPalettePreview && <ThemeSelector />}
                    <LanguageSelector />
                </div>
            </div>
        </header>
    );
}
