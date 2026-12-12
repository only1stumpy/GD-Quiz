import { getTranslations, getFormatter } from "next-intl/server";
import { quizSubtitle } from "@/i18n/og-copy";
import { isAppLocale } from "@/i18n/locales";
import { isTheme } from "@/lib/themes";
import { renderOgCard, type Card } from "@/lib/og-card";
import { findChallenge, getPublicResult } from "@/lib/public-share";
import { isShareMode, maskedResultRows, seedPattern, shareIdPattern } from "@/lib/share-data";
import { FIXED_LEVEL_COUNTS } from "@/types/difficulty";

import {modes} from "@/lib/lists";
const publicKinds = [...modes,"catalog","home", "quiz", "higher-lower", "privacy", "mode-custom", "mode-friend", "play", "result", "palette"];
const abstractSort = [{}, {}, {}];
// Same marker order and default-theme tints as the difficulty picker.
const difficultyAppearance = {
    easy: { tint: "#9af5cd", marker: "I" },
    normal: { tint: "#e0ff9d", marker: "II" },
    hard: { tint: "#ffb2c4", marker: "III" },
    custom: { tint: "#ffda9f", marker: "custom" },
};

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; kind: string; id: string }> }) {
    const { locale, kind, id } = await params;
    const mode = kind.startsWith("round-") ? kind.slice(6) : "";
    const isRound = isShareMode(mode) && seedPattern.test(id);
    const isResult = kind === "shared-result" && shareIdPattern.test(id);
    if (!isAppLocale(locale) || (!isRound && !isResult && (!publicKinds.includes(kind) || (kind === "palette" ? !isTheme(id) : id !== "overview")))) {
        return new Response(null, { status: 404 });
    }
    const t = await getTranslations({ locale });
    const f = await getFormatter({ locale });
    const challenge = t("results.playThisSeed");
    const countLabel = (count: number) => `${t("quizPage.lvlNum")}: ${f.number(count)}`;
    const modeRows = (["easy", "normal", "hard", "custom"] as const).map(name => ({
        ...difficultyAppearance[name],
        text: name === "custom" ? t("quizPage.customButton")
            : `${t(`quizPage.${name}Button`)} · ${f.number(FIXED_LEVEL_COUNTS[name])}`,
    }));
    const expiresIn = (ms: number) => Math.max(0, Math.min(3600, Math.floor((ms - Date.now()) / 1000)));
    let card: Card;
    let ttl = 86400;
    if (isResult) {
        const result = await getPublicResult(id).catch(() => undefined);
        if (!result) {
            card = { title: t("results.unavailable") };
            ttl = result === undefined ? 0 : 30;
        } else {
            card = {
                theme: result.theme, title: t(`quizPage.${result.mode}Button`), numbered: true,
                score: `${f.number(result.score)} / ${f.number(result.rows.length)}`, action: challenge,
                rows: maskedResultRows(result.rows),
            };
            ttl = expiresIn(result.expiresAt);
        }
    } else if (isRound) {
        const round = await findChallenge(mode, id).catch(() => undefined);
        card = round ? {
            title: t(`quizPage.${mode}Button`), detail: countLabel(round.levels.length), action: challenge,
            rows: abstractSort,
        } : { title: t("quizPage.title"), rows: modeRows };
        ttl = round ? expiresIn(round.expiresAt) : round === undefined ? 0 : 30;
    } else if (kind === "catalog") {
        card = {title:t("games.heading"),action:t("games.daily.action"),rows:abstractSort};
    } else if (kind === "quiz") {
        card = { title: t("quizPage.title"), rows: modeRows };
    } else if (modes.some(mode=>mode===kind)) {
        card = {title:t(`games.${kind}.title`),action:t(`games.${kind}.action`),rows:abstractSort};
    } else if (kind === "higher-lower") {
        card = { title: t("games.higher-lower.title"), action: t("games.higher-lower.action"), rows: [
            {text: "# ?", marker: "?", tint: "#aabbff"},
            {text: t("games.higher-lower.harder"), marker: "1", tint: "#e0ff9d"},
            {text: t("games.higher-lower.easier"), marker: "2", tint: "#9af5cd"},
        ] };
    } else if (kind === "mode-custom") {
        card = { title: t("mode.titleCustom"), rows: abstractSort };
    } else if (kind === "mode-friend") {
        card = { title: t("mode.titleFriend"), rows: abstractSort };
    } else if (kind === "privacy") {
        card = { title: t("main.privacy") };
    } else if (kind === "result" || kind === "play") {
        card = { title: t(kind === "result" ? "results.title" : "quizPage.title"), rows: abstractSort };
    } else {
        card = { theme: isTheme(id) ? id : "lime", title: quizSubtitle[locale], brandHero: true, rows: abstractSort };
    }
    return renderOgCard(card, ttl);
}
