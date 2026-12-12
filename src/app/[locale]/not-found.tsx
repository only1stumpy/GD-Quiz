import {getTranslations} from "next-intl/server";
import {Link} from "@/i18n/navigation";
import {buttonClass} from "@/components/ui/Button";
import {RecoveryPanel} from "@/components/ui/RecoveryPanel";

export default async function NotFound() {
  const t = await getTranslations();
  return (
    <RecoveryPanel badge="404" title={t("recovery.notFoundTitle")} description={t("recovery.notFoundBody")}>
      {/* Nested not-found files take no metadata export; React hoists this into <head>. */}
      <title>{`${t("recovery.notFoundTitle")} · GDQuiz`}</title>
      <Link href="/" className={buttonClass("main")}>{t("errors.home")}</Link>
    </RecoveryPanel>
  );
}