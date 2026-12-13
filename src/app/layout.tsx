import { GoogleAnalytics } from "@next/third-parties/google";



























































import type { Metadata } from "next";
import "./globals.css";
import FloatingStorageLink from "@/components/FloatingStorageLink";

export const metadata: Metadata = {
  title: "KY活動記録 ＆ 作業検収書",
  description: "建設現場向け KY活動記録・作業検収書システム",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
<body className="bg-slate-100 text-slate-800 antialiased">
        {children}
        <FloatingStorageLink />
      </body>
      {process.env.NEXT_PUBLIC_GA_ID && (
        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
      )}
    </html>
  );
}
