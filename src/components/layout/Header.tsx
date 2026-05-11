import { Bell, Settings, Camera } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { motion } from 'motion/react';
import React, { useState, useEffect } from 'react';
import { NotificationDrawer } from './NotificationDrawer';
import { SettingsDrawer } from './SettingsDrawer';
import { useNotifications } from '../../hooks/useNotifications';
import { useAuth } from '../../lib/AuthContext';

interface HeaderProps {
  title: string;
  userPhoto?: string;
  userName?: string;
  onNavigate?: (link: string) => void;
}

export function Header({ title, userPhoto, userName, onNavigate }: HeaderProps) {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    const event = new CustomEvent('modal-state-change', { 
      detail: { isOpen: isNotificationsOpen || isSettingsOpen } 
    });
    window.dispatchEvent(event);
  }, [isNotificationsOpen, isSettingsOpen]);

  const { unreadCount } = useNotifications();
  const { user } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Início' },
    { id: 'diary', label: 'Diário' },
    { id: 'chat', label: 'Chat' },
    { id: 'community', label: 'Comunidade' },
    { id: 'calendar', label: 'Agenda' },
    ...(user?.role === 'admin' ? [{ id: 'users', label: 'Gestão' }] : []),
  ];

  return (
    <>
      <header className="sticky top-0 left-0 right-0 bg-white/80 backdrop-blur-xl z-40 border-b border-white/50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-8 w-full sm:w-auto">
          <div className="flex items-center gap-3">
            <div className="block">
              <motion.h1 
                key={title}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-base sm:text-lg font-bold text-gray-800 tracking-tight"
              >
                {title}
              </motion.h1>
              <p className="text-[10px] text-gray-400 font-medium">✨ Olá, {userName || 'Amiguinho'}</p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <button
                key={`desktop-nav-${item.id}`}
                onClick={() => onNavigate?.(item.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                  title.toLowerCase().includes(item.label.toLowerCase()) || (title === 'Painel' && item.id === 'dashboard')
                    ? 'bg-primary/10 text-primary' 
                    : 'text-gray-500 hover:bg-gray-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end sm:justify-start">
          <motion.button 
            whileHover={{ scale: 1.1, rotate: 10 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setIsNotificationsOpen(true)}
            className="p-2.5 sm:p-3 rounded-2xl bg-accent/20 text-accent-foreground border-2 border-accent/20 relative bouncy-hover"
          >
            <Bell className="w-5 h-5 sm:w-[22px] sm:h-[22px]" strokeWidth={2.5} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-primary rounded-full border-2 border-white flex items-center justify-center text-[8px] font-bold text-white animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </motion.button>
          <motion.button 
            whileHover={{ scale: 1.1, rotate: -10 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setIsSettingsOpen(true)}
            className="p-2.5 sm:p-3 rounded-2xl bg-secondary/20 text-secondary-foreground border-2 border-secondary/20 bouncy-hover"
          >
            <Settings className="w-5 h-5 sm:w-[22px] sm:h-[22px]" strokeWidth={2.5} />
          </motion.button>
        </div>
      </div>
    </header>

      <NotificationDrawer 
        isOpen={isNotificationsOpen} 
        onClose={() => setIsNotificationsOpen(false)} 
        onNavigate={onNavigate}
      />
      
      <SettingsDrawer 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        onNavigate={onNavigate}
        openNotifications={() => {
          setIsSettingsOpen(false);
          setIsNotificationsOpen(true);
        }}
      />
    </>
  );
}
