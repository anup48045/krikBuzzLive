import './globals.css';
import { AuthProvider } from '@/store/authStore';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';

export const metadata = {
  title: 'Krikbuzz Live — Real-Time Cricket Match Centre',
  description:
    'Live ball-by-ball cricket scoreboard, over predictions, leaderboard, moderated fan chat, and AI match Q&A.',
  manifest: '/manifest.json',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#059669',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#090e1a] text-slate-50 antialiased">
        <AuthProvider>
          {/* Full-bleed cricket stadium night background across all pages */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: "url('/images/cricket-stadium-bg.jpg')" }}
          >
            <div className="h-full w-full bg-gradient-to-b from-[#090e1a]/80 via-[#090e1a]/85 to-[#090e1a]/95" />
          </div>

          <div className="relative z-10 flex min-h-screen flex-col">
            <Header />
            <main className="mx-auto w-full max-w-7xl flex-1 px-3 pb-24 pt-4 sm:px-6 md:pb-10">
              {children}
            </main>
            <BottomNav />
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
