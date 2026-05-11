import { ReactNode } from 'react';
import { MobileNav } from './MobileNav';
import { Header } from './Header';
import { Toaster } from '@/components/ui/sonner';
import { ErrorBoundary } from '../ErrorBoundary';

interface AppLayoutProps {
  children: ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
  title: string;
  userName?: string;
  userPhoto?: string;
}

export function AppLayout({
  children,
  activeTab,
  onTabChange,
  title,
  userName,
  userPhoto,
}: AppLayoutProps) {
  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-[#FFFDF5]">
      <ErrorBoundary>
        <Header title={title} userName={userName} userPhoto={userPhoto} onNavigate={onTabChange} />
      </ErrorBoundary>
      <main className="flex-1 relative overflow-y-auto overflow-x-hidden">
        <div className="max-w-7xl mx-auto w-full h-full">
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </div>
      </main>
      <MobileNav activeTab={activeTab} onTabChange={onTabChange} />
      <Toaster position="top-center" />
    </div>
  );
}
