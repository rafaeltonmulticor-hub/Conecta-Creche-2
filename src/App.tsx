/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { Diary } from './components/diary/Diary';
import { PrivateChat } from './components/chat/PrivateChat';
import { CommunityChat } from './components/chat/CommunityChat';
import { CalendarView } from './components/calendar/CalendarView';
import { Profile } from './components/profile/Profile';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { MonitorDashboard } from './components/monitor/MonitorDashboard';
import { ParentDashboard } from './components/parent/ParentDashboard';
import { AIConsultant } from './components/ai/AIConsultant';
import { Login } from './components/auth/Login';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from './lib/AuthContext';
import { Toaster } from 'sonner';
import { PlusCircle, ArrowRight } from 'lucide-react';

import { SuperAdminDashboard } from './components/superadmin/SuperAdminDashboard';

export default function App() {
  const { user, school, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedPrivateUser, setSelectedPrivateUser] = useState<string | null>(null);
  const [initialChildId, setInitialChildId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const lastUserRef = React.useRef<string | null>(null);

  useEffect(() => {
    const handleModalState = (e: any) => {
      setIsModalOpen(e.detail.isOpen);
    };

    window.addEventListener('modal-state-change', handleModalState);
    return () => {
      window.removeEventListener('modal-state-change', handleModalState);
    };
  }, []);

  useEffect(() => {
    if (user?.uid && user.uid !== lastUserRef.current) {
      console.log('User changed or logged in, resetting to dashboard');
      setActiveTab('dashboard');
      lastUserRef.current = user.uid;
    }
  }, [user?.uid]);

  useEffect(() => {
    const handleSwitchChat = (e: any) => {
      const { userId } = e.detail;
      setSelectedPrivateUser(userId);
      setActiveTab('chat');
    };

    const handleSwitchDiary = (e: any) => {
      const { childId } = e.detail;
      setInitialChildId(childId);
      setActiveTab('diary');
    };

    window.addEventListener('switch-to-private-chat', handleSwitchChat);
    window.addEventListener('switch-to-diary', handleSwitchDiary);
    return () => {
      window.removeEventListener('switch-to-private-chat', handleSwitchChat);
      window.removeEventListener('switch-to-diary', handleSwitchDiary);
    };
  }, []);

  const isStaff = user?.role === 'admin' || user?.role === 'monitor';
  const isSuperAdmin = user?.role === 'super_admin';
  const isSchoolAdmin = user?.role === 'admin';
  
  console.log('ROLE DO USUÁRIO:', user?.role);

  const features = school?.plan?.features || ['diary', 'chat', 'community', 'calendar', 'ai'];
  const isSuspended = school?.status === 'suspended' && !isSuperAdmin;

  // Floating Launch Button for Staff
  const showFloatingLaunch = isStaff && 
    !['diary', 'profile'].includes(activeTab) && 
    !isModalOpen;

  useEffect(() => {
    if (user) {
      if (isSuperAdmin) {
        setActiveTab('super-dashboard');
      } else if (activeTab === 'super-dashboard') {
        setActiveTab('dashboard');
      }
    }
  }, [user?.uid, isSuperAdmin]);

  // Security: Prevent non-admins from accessing admin tabs if they somehow try
  useEffect(() => {
    if (activeTab === 'users' && !isSchoolAdmin && !isSuperAdmin) {
      setActiveTab('dashboard');
    }
  }, [activeTab, isSchoolAdmin, isSuperAdmin]);

  const getTitle = () => {
    if (isSuperAdmin) return 'Painel CEO 👑';
    if (isSuspended) return 'Acesso Suspenso';
    switch (activeTab) {
      case 'dashboard': return 'Conecta Creche';
      case 'diary': return isStaff ? 'Lançar Atividade' : 'Diário do Pequeno';
      case 'chat': return 'Mensagens Privadas';
      case 'community': return 'Comunidade';
      case 'calendar': return 'Agenda da Creche';
      case 'ai': return 'Pequeno Consultor 🤖';
      case 'users': return 'Gestão da Creche';
      case 'profile': return 'Meu Perfil';
      default: return 'Conecta Creche';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-primary/5 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  // CEO View - Completely isolated
  if (user.role === 'super_admin') {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <SuperAdminDashboard />
        <Toaster position="top-center" richColors />
      </div>
    );
  }

  if (isSuspended) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-24 h-24 bg-red-100 text-red-600 rounded-[32px] flex items-center justify-center mb-6"
        >
          <PlusCircle size={48} className="rotate-45" />
        </motion.div>
        <h1 className="text-2xl font-black text-gray-800 mb-2">Acesso Suspenso</h1>
        <p className="text-gray-500 text-sm mb-8 max-w-xs leading-relaxed">
          Identificamos uma pendência financeira na assinatura da sua creche. Para continuar utilizando o Conecta Creche, por favor regularize seu plano.
        </p>
        <div className="w-full max-w-xs space-y-3">
          <Button className="w-full py-6 rounded-2xl bg-primary hover:bg-primary/90 font-bold text-white shadow-lg shadow-primary/20">
            Regularizar Agora
          </Button>
          <Button variant="ghost" onClick={() => window.location.reload()} className="w-full py-6 rounded-2xl text-gray-400 font-bold">
            Tentar Novamente
          </Button>
        </div>
        <p className="mt-12 text-[10px] text-gray-300 font-bold uppercase tracking-widest">Suporte: suporte@conectacreche.com</p>
      </div>
    );
  }

  return (
    <AppLayout 
      activeTab={activeTab} 
      onTabChange={setActiveTab} 
      title={getTitle()}
      userName={user.role === 'parent' ? user.childName : user.name}
      userPhoto={user.photoUrl}
    >
      <Toaster position="top-center" richColors />
      <AnimatePresence mode="wait">
        <motion.div
          key={`tab-content-${activeTab}`}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.2 }}
          className="pb-32"
        >
          {activeTab === 'dashboard' && (
            <div className="w-full">
              {(() => {
                switch (user?.role) {
                  case 'admin':
                    return <AdminDashboard />;
                  case 'monitor':
                    return <MonitorDashboard onNavigate={setActiveTab} />;
                  case 'parent':
                    return <ParentDashboard onNavigate={setActiveTab} />;
                  default:
                    return <ParentDashboard onNavigate={setActiveTab} />;
                }
              })()}
            </div>
          )}
          {activeTab === 'diary' && <Diary initialChildId={initialChildId} onClearInitialChild={() => setInitialChildId(null)} />}
          {activeTab === 'chat' && <PrivateChat initialUserId={selectedPrivateUser} onClearInitialUser={() => setSelectedPrivateUser(null)} />}
          {activeTab === 'community' && <CommunityChat />}
          {activeTab === 'calendar' && <CalendarView />}
          {activeTab === 'ai' && features.includes('ai') && <AIConsultant />}
          {activeTab === 'profile' && <Profile />}
        </motion.div>
      </AnimatePresence>

      {showFloatingLaunch && (
        <motion.button
          initial={{ scale: 0, opacity: 0, x: 20 }}
          animate={{ scale: 1, opacity: 1, x: 0 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setActiveTab('diary')}
          className="fixed bottom-28 right-6 z-[60] bg-primary text-white py-4 px-6 rounded-[24px] shadow-2xl shadow-primary/40 flex items-center gap-2 border-4 border-white group"
        >
          <PlusCircle size={24} strokeWidth={2.5} />
          <span className="font-bold text-xs">Lançar</span>
        </motion.button>
      )}
    </AppLayout>
  );
}

