import React, { useState, useEffect } from 'react';
import { UserManagement } from './UserManagement';
import { ClassManagement } from './ClassManagement';
import { ChildManagement } from './ChildManagement';
import { PlanManagement } from './PlanManagement';
import { ChannelManagement } from './ChannelManagement';
import { SystemSettings } from './SystemSettings';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Settings, Users, Shield, MessageSquare, Baby, LayoutGrid, Crown, Home } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MonitorDashboard } from '../monitor/MonitorDashboard';

export function AdminDashboard() {
  const [activeSection, setActiveSection] = useState('home');

  const menuItems = [
    { id: 'home', label: 'Início', icon: Home, color: 'text-orange-500', bg: 'bg-orange-50', border: 'border-orange-100' },
    { id: 'users', label: 'Usuários', icon: Users, color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20' },
    { id: 'classes', label: 'Turmas', icon: LayoutGrid, color: 'text-pink-500', bg: 'bg-pink-50', border: 'border-pink-100' },
    { id: 'chats', label: 'Canais', icon: MessageSquare, color: 'text-blue-500', bg: 'bg-blue-50', border: 'border-blue-100' },
    { id: 'system', label: 'Sistema', icon: Settings, color: 'text-gray-500', bg: 'bg-gray-50', border: 'border-gray-200' },
  ];

  const handleSectionChange = (id: string) => {
    console.log('Changing section to:', id);
    setActiveSection(id);
    
    // Auto-scroll to content
    setTimeout(() => {
      const contentArea = document.getElementById('admin-content-area');
      if (contentArea) {
        contentArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  return (
    <div className="flex flex-col px-6 py-4 pb-32">
      <div className="flex flex-col gap-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-primary/10 rounded-[22px] flex items-center justify-center text-primary shadow-sm border-2 border-primary/20">
            <Shield size={28} strokeWidth={2.5} />
          </div>
          <div>
            <h2 className="text-2xl font-black text-gray-800 tracking-tight">Administração</h2>
            <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Gestão da Creche</p>
          </div>
        </div>

        {/* Grid Menu - Fixed Clickability */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                whileHover={{ scale: 1.02 }}
                onClick={() => handleSectionChange(item.id)}
                className={`flex flex-col items-center justify-center p-5 rounded-[32px] transition-all duration-300 border-2 cursor-pointer touch-manipulation ${
                  isActive 
                    ? `${item.bg} ${item.border} shadow-lg shadow-gray-200/50` 
                    : 'bg-white border-transparent hover:bg-gray-50'
                }`}
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 pointer-events-none ${
                  isActive ? 'bg-white shadow-sm' : item.bg
                } ${item.color}`}>
                  <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
                </div>
                <span className={`text-xs font-black tracking-tight pointer-events-none ${
                  isActive ? 'text-gray-800' : 'text-gray-400'
                }`}>
                  {item.label}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Content Area */}
        <div id="admin-content-area" className="mt-2 min-h-[400px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeSection === 'home' && <MonitorDashboard />}
              {activeSection === 'users' && <UserManagement />}
              {activeSection === 'classes' && <ClassManagement />}
              {activeSection === 'chats' && <ChannelManagement />}
              {activeSection === 'system' && <SystemSettings />}
              
              {/* Fallback */}
              {!menuItems.find(m => m.id === activeSection) && (
                <div className="p-12 text-center bg-white rounded-[40px] border-2 border-dashed border-gray-100">
                  <p className="text-gray-400 font-medium">Seção em desenvolvimento...</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
