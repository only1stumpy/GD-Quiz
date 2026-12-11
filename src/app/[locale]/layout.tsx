import type { Metadata } from "next";
import {NextIntlClientProvider} from "next-intl";
import {setRequestLocale} from "next-intl/server";
import {notFound} from "next/navigation";
import {isAppLocale, locales} from "@/i18n/locales";
import VisitTracker from "@/components/VisitTracker";
import { Inter, Orbitron, Russo_One } from "next/font/google";
import "@/assets/styles/globals.css";
import "@/assets/styles/themes.css";
import {defaultTheme, initThemeScript} from "@/lib/themes";
import "next-range-slider/dist/main.css";
import "react-toastify/dist/ReactToastify.css";
import BgWrapper from "@/components/ui/BgWrapper";
import Header from "@/components/ui/Header";
import Footer from "@/components/ui/Footer";
import { ToastContainer } from "react-toastify";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const orbitron = Orbitron({
  subsets: ["latin"],
  variable: "--font-orbitron",
});

const russo = Russo_One({
  subsets: ["cyrillic"],
  variable: "--font-russo",
  weight: "400",
});

export const metadata: Metadata = {
  icons: { icon: "/favicon.ico" },
  other: { "google-adsense-account": "ca-pub-2548493071724055" },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export function generateStaticParams() {
  return locales.map((locale) => ({locale}));
}

const MainLayout = async ({ children, params }: LayoutProps<"/[locale]">) => {
  const {locale} = await params;
  if (!isAppLocale(locale)) notFound();
  setRequestLocale(locale);
  return (
      <html lang={locale} data-site-theme={defaultTheme} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html: initThemeScript}} /></head>
      <body
          className={`${inter.variable} ${orbitron.variable} ${russo.variable} site-body antialiased`}
      >
      <NextIntlClientProvider>
      <VisitTracker />
      <BgWrapper />
      <Header />
      <main>{children}</main>
      <Footer />
      <ToastContainer
          position="top-center"
          autoClose={3000}
          hideProgressBar
          theme="dark"
      />
      </NextIntlClientProvider>
      </body>
      </html>
  );
};

export default MainLayout;
