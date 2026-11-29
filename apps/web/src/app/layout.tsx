import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Big_Shoulders, Kalam } from "next/font/google";
import "./globals.css";

const shoulders = Big_Shoulders({ variable: "--font-shoulders", subsets: ["latin"], axes: ["opsz"] });
const atkinson = Atkinson_Hyperlegible_Next({ variable: "--font-atkinson", subsets: ["latin"] });
const kalam = Kalam({ variable: "--font-kalam", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: { default: "Studdy — only real study counts", template: "%s · Studdy" },
  description:
    "Studdy watches which app is open and clocks every focused second on PW, TuteDude and your PDF notes. Instagram doesn't count.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${shoulders.variable} ${atkinson.variable} ${kalam.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        {/* Rough ink edge for rubber-stamp badges */}
        <svg width="0" height="0" aria-hidden className="absolute">
          <filter id="stamp-rough">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" />
          </filter>
        </svg>
        {children}
      </body>
    </html>
  );
}
