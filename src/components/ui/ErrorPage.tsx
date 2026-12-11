"use client";

import {Link} from "@/i18n/navigation";
import {useLocales} from "@/hooks/useLocales";
import {Button, buttonClass} from "./Button";
import {RecoveryPanel} from "./RecoveryPanel";

type Props = {missing?: boolean; onRetry?: () => void};

export function ErrorPage({missing = false, onRetry}: Props) {
  const {locale} = useLocales();
  return (
    <RecoveryPanel
      title={locale(missing ? "recovery.missingTitle" : "recovery.loadTitle")}
      description={locale(missing ? "recovery.missingBody" : "recovery.loadBody")}
    >
      {!missing && onRetry && <Button type="main" textContent={locale("errors.retry")} onClick={onRetry} />}
      <Link href="/quiz" className={missing || !onRetry ? buttonClass("main") : "ui-button"}>
        {locale("mode.backButton")}
      </Link>
    </RecoveryPanel>
  );
}