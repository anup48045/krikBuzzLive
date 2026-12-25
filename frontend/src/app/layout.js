import './globals.css';
import { AuthProvider } from '@/store/authStore';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import PwaRegister from '@/components/layout/PwaRegister';

export const metadata = {
  title: 'KrikBuzz — Real-Time Cricket Experience',
  description:
    'Live cricket scoreboard, over predictions, leaderboard, moderated fan chat, and AI match Q&A.',
  icons: {
    icon: [
      {
        url: '/images/krikBuzzIcon.png',
        type: 'image/png',
        sizes: '256x256',
      },
    ],
  },
  manifest: '/manifest.json',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0ea5e9',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#121316] text-slate-50 antialiased">
        <AuthProvider>
          <PwaRegister />
          {/* Full-bleed cricket stadium night background across all pages */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: "url('/images/cricket-stadium-bg.jpg')" }}
          >
            <div className="h-full w-full bg-gradient-to-b from-[#121316]/80 via-[#121316]/85 to-[#121316]/95" />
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
