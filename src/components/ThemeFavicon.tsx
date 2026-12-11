"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSiteTheme } from "@/hooks/useSiteTheme";
import { type Theme } from "@/lib/themes";

const themedIcons = {
    amber: "/favicons/gdq-v1-amber.png",
    cobalt: "/favicons/gdq-v1-cobalt.png",
    mint: "/favicons/gdq-v1-mint.png",
    wine: "/favicons/gdq-v1-wine.png",
} satisfies Record<Exclude<Theme, "lime">, string>;

export default function ThemeFavicon() {
    const theme = useSiteTheme();
    const pathname = usePathname();
    const owned = useRef<HTMLLinkElement | null>(null);

    useEffect(() => () => {
        owned.current?.remove();
        owned.current = null;
    }, []);

    useEffect(() => {
        if (theme === "lime" && !owned.current) return;

        const icon = owned.current ?? document.createElement("link");
        icon.rel = "icon";
        icon.setAttribute("sizes", "64x64");
        icon.dataset.gdqThemeIcon = theme;
        const defaultIcon = document.querySelector<HTMLLinkElement>('link[rel="icon"][href^="/favicon.ico"]:not([data-gdq-theme-icon])');
        const path = theme === "lime"
            ? (defaultIcon?.getAttribute("href") ?? "/favicon.ico")
            : themedIcons[theme];
        icon.type = theme === "lime" ? "image/x-icon" : "image/png";
        if (icon.getAttribute("href") !== path) icon.setAttribute("href", path);

        // Same size as the default icon and last in head so the browser picks it.
        // Leave Next's canonical favicon metadata intact for fresh visits and crawlers.
        if (document.head.lastElementChild !== icon) document.head.appendChild(icon);
        owned.current = icon;
    }, [theme, pathname]);

    return null;
}
