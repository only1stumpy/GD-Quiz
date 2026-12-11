import { Metadata } from "next";
import { Inter, Orbitron, Russo_One } from "next/font/google";
import "@/assets/styles/globals.css";
import "next-range-slider/dist/main.css";
import "react-toastify/dist/ReactToastify.css";
import BgWrapper from "@/components/ui/BgWrapper";
import Header from "@/components/ui/Header";
import Footer from "@/components/ui/Footer";
import { ToastContainer } from "react-toastify";
import HtmlWrapper from "@/components/ui/HtmlWrapper";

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
  title: "Geometry Dash Quiz: Rank Demonlist Levels | GDQuiz",
  description:
      "How well do you know Geometry Dash? Rank demons from hardest to easiest in this free quiz, then compare your picks with the Global Demonlist.",
  icons: {
    icon: "/favicon.ico",
  },
  other: {
    "google-adsense-account": "ca-pub-2548493071724055",
  },
    alternates: {
        canonical: 'https://www.gdquiz.com/',
    },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

const MainLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
  return (
      <HtmlWrapper>
      <body
          className={`${inter.variable} ${orbitron.variable} ${russo.variable} antialiased`}
      >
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
      </body>
      </HtmlWrapper>
  );
};

export default MainLayout;