import { getTranslations, getFormatter } from "next-intl/server";
import { isAppLocale } from "@/i18n/locales";
import { isTheme } from "@/lib/themes";
import { renderOgCard, type Card } from "@/lib/og-card";
import { findChallenge, getPublicResult } from "@/lib/public-share";
import { challengeExamples, isShareMode, seedPattern, shareIdPattern } from "@/lib/share-data";
import { FIXED_LEVEL_COUNTS } from "@/types/difficulty";

const publicKinds = ["home", "quiz", "privacy", "mode-custom", "mode-friend", "play", "result", "palette"];
const demo = ["Grief", "The Golden", "Acu"].map(text => ({ text }));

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
    const list = t("main.globalList");
    const launch = t("home.button");
    const challenge = t("results.playThisSeed");
    const countLabel = (count: number) => `${t("quizPage.lvlNum")}: ${f.number(count)}`;
    const modeRows = (["easy", "normal", "hard"] as const).map(name => ({
        text: `${t(`quizPage.${name}Button`)} · ${f.number(FIXED_LEVEL_COUNTS[name])}`,
    }));
    const expiresIn = (ms: number) => Math.max(0, Math.min(3600, Math.floor((ms - Date.now()) / 1000)));
    let card: Card;
    let ttl = 86400;
    if (isResult) {
        const result = await getPublicResult(id).catch(() => undefined);
        if (!result) {
            card = { kicker: list, title: t("results.title"), body: t("results.unavailable"), action: launch, rows: modeRows };
            ttl = result === undefined ? 0 : 30;
        } else {
            card = {
                theme: result.theme, kicker: t("results.title"), title: t(`quizPage.${result.mode}Button`),
                score: `${f.number(result.score)} / ${f.number(result.rows.length)}`, action: challenge,
                rows: result.rows.slice(0, 3).map((row, index) => ({ text: row.name, correct: row.rank === index + 1 })),
                status: t("results.cardYour"),
            };
            ttl = expiresIn(result.expiresAt);
        }
    } else if (isRound) {
        const round = await findChallenge(mode, id).catch(() => undefined);
        card = round ? {
            kicker: list, title: t(`quizPage.${mode}Button`), body: countLabel(round.levels.length), action: challenge, unranked: true,
            rows: challengeExamples(round.levels).map(text => ({ text })),
        } : { kicker: list, title: t("seo.play.title"), action: launch, rows: modeRows };
        ttl = round ? expiresIn(round.expiresAt) : round === undefined ? 0 : 30;
    } else if (kind === "quiz") {
        card = { kicker: list, title: t("quizPage.title"), body: t("quizPage.hardRange"), action: launch, rows: modeRows };
    } else if (kind === "mode-custom") {
        card = { kicker: list, title: t("mode.titleCustom"), action: t("mode.playButton"), status: t("mode.range"),
            rows: [{ text: t("mode.rangeFrom") }, { text: t("mode.rangeTo") }, { text: t("quizPage.lvlNum") }] };
    } else if (kind === "mode-friend") {
        card = { kicker: list, title: t("mode.titleFriend"), body: t("quizPage.friendDesc"), action: t("mode.copyButton"), rows: demo };
    } else if (kind === "privacy") {
        const topics = locale === "ru" ? ["Данные", "Статистика", "Публичные ссылки"] : ["Data", "Analytics", "Public links"];
        card = { kicker: "GDQuiz", title: t("main.privacy"), body: t("seo.privacy.description"), status: "GDQUIZ.COM", unranked: true,
            rows: topics.map(text => ({ text })) };
    } else if (kind === "result" || kind === "play") {
        card = { kicker: list, title: t(`seo.${kind}.title`), action: launch, rows: modeRows };
    } else {
        card = { theme: isTheme(id) ? id : "lime", kicker: list, title: "Geometry Dash", body: t("home.ultimate"), action: launch, rows: demo, unranked: true };
    }
    return renderOgCard(card, ttl);
}
