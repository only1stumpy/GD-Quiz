import type { Metadata } from "next";
import "@/assets/styles/globals.css";

export const metadata: Metadata = {
    title: { default: "GDQuiz · Admin", template: "%s | GDQuiz Admin" },
    robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
          <body className="bg-slate-950 text-slate-100 antialiased">
            <main className="mx-auto min-h-screen max-w-6xl px-5 py-12 sm:px-8">{children}</main>
          </body>
        </html>
    );
}
