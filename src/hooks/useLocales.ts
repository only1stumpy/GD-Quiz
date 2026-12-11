import {useLocale, useTranslations} from "next-intl";
import {defaultLocale, isAppLocale} from "@/i18n/locales";

type Values = Record<string, string | number | Date>;
export type LocaleText = (key: string, values?: Values) => string;

export function useLocales() {
    const t = useTranslations();
    const active = useLocale();
    const language = isAppLocale(active) ? active : defaultLocale;
    return {
        locale: (key: string, values?: Values) => t(key, values),
        rich: t.rich,
        language,
    };
}
