import type { ReactNode } from "react";
import { QuizLaunchProvider } from "@/components/QuizLaunch";

export default function QuizLayout({children}: {children: ReactNode}) {
    return <QuizLaunchProvider>{children}</QuizLaunchProvider>;
}