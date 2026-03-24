import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Golf Matchplay Settlement', description: '4人用ゴルフマッチプレー精算アプリ' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ja"><body>{children}</body></html>;
}
