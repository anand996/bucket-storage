import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BucketSpace | Cloud Storage Manager",
  description: "Aplikasi simulasi Bucket Storage untuk pengelolaan dokumen akademik.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
