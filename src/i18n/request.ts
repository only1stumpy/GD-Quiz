import {getRequestConfig} from "next-intl/server";
import {defaultLocale, isAppLocale} from "./locales";
import {resultMessages} from "./result-messages";
import {shareMessages} from "./share-messages";
import {recoveryMessages} from "./recovery-messages";

export default getRequestConfig(async ({requestLocale}) => {
  const incoming = await requestLocale;
  const locale = isAppLocale(incoming) ? incoming : defaultLocale;
  const messages = (await import(`../locales/${locale}.json`)).default;
  return {locale, messages: {...messages, results: {...messages.results, ...resultMessages[locale], ...shareMessages[locale]}, recovery: recoveryMessages(locale)}};
});
