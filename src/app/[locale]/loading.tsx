"use client";

import {useLocales} from "@/hooks/useLocales";

export default function Loading() {
  const {locale} = useLocales();
  return (
    <div className="flex items-center justify-center min-h-screen" role="status" aria-label={locale("main.loading")}>
      <div className="w-16 h-16 border-4 border-(--neon-blue) border-t-transparent rounded-full motion-safe:animate-spin" />
      <span className="sr-only">{locale("main.loading")}</span>
    </div>
  );
}
