import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Settings, User, Shield, Bell, LogOut, Heart, Lock, HelpCircle, Camera } from "lucide-react";
import { useAuth } from "@/src/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { motion } from "motion/react";
import { toast } from "sonner";

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (link: string) => void;
  openNotifications?: () => void;
}

export function SettingsDrawer({ isOpen, onClose, onNavigate, openNotifications }: SettingsDrawerProps) {
  const { user, logout } = useAuth();

  const menuItems = [
    { 
      icon: User, 
      label: 'Editar Perfil', 
      color: 'text-blue-500', 
      bg: 'bg-blue-50', 
      action: () => {
        if (onNavigate) {
          onNavigate('profile');
          onClose();
        } else {
          toast.info('Navegação não disponível');
        }
      } 
    },
    { 
      icon: Bell, 
      label: 'Notificações', 
      color: 'text-amber-500', 
      bg: 'bg-amber-50', 
      action: () => {
        if (openNotifications) {
          openNotifications();
        } else {
          toast.info('Configurações de notificações em breve! ✨');
        }
      } 
    },
    { icon: Lock, label: 'Privacidade', color: 'text-emerald-500', bg: 'bg-emerald-50', action: () => toast.info('Configurações de privacidade em breve! ✨') },
    { icon: HelpCircle, label: 'Ajuda & Suporte', color: 'text-purple-500', bg: 'bg-purple-50', action: () => toast.info('Suporte técnico em breve! ✨') },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="rounded-l-[40px] border-none shadow-2xl w-full sm:max-w-md p-0 overflow-hidden">
        <div className="h-full flex flex-col">
          <SheetHeader className="p-8 pb-6 bg-white/50 backdrop-blur-sm border-b border-gray-100">
            <SheetTitle className="text-2xl font-bold text-gray-800 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-secondary/10 text-secondary">
                <Settings size={24} strokeWidth={2.5} />
              </div>
              Configurações
            </SheetTitle>
            <SheetDescription className="text-gray-500 font-medium">Gerencie seu perfil e preferências ✨</SheetDescription>
          </SheetHeader>
          
          <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-hide">
            {/* Profile Card */}
            <div className="p-6 rounded-[32px] bg-gray-50 border-2 border-white shadow-sm flex flex-col items-center gap-4 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-secondary to-accent" />
              <div className="text-center">
                <h4 className="text-lg font-bold text-gray-800">
                  {user?.role === 'parent' ? user.childName : user.name}
                </h4>
                <p className="text-[10px] text-gray-400 uppercase tracking-[0.2em] font-black mt-1">
                  {user?.role === 'parent' ? `Responsável: ${user.name}` : user?.role}
                </p>
              </div>
            </div>

            {/* Menu Sections */}
            <div className="space-y-6">
              <div className="space-y-2">
                <h5 className="text-[10px] font-black text-gray-300 uppercase tracking-[0.2em] ml-4">Preferências</h5>
                <div className="grid grid-cols-1 gap-2">
                  {menuItems.map((item, index) => (
                    <motion.button 
                      key={item.label}
                      whileHover={{ x: 5 }}
                      onClick={item.action}
                      className="w-full p-4 rounded-2xl hover:bg-gray-50 flex items-center justify-between group transition-all"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`p-2.5 rounded-xl ${item.bg} ${item.color}`}>
                          <item.icon size={18} strokeWidth={2.5} />
                        </div>
                        <span className="text-sm font-bold text-gray-700">{item.label}</span>
                      </div>
                      <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Settings size={12} />
                      </div>
                    </motion.button>
                  ))}
                </div>
              </div>

              {user?.role === 'admin' && (
                <div className="space-y-2">
                  <h5 className="text-[10px] font-black text-gray-300 uppercase tracking-[0.2em] ml-4">Administração</h5>
                  <button className="w-full p-4 rounded-2xl bg-primary/5 border border-primary/10 flex items-center gap-4 group transition-all">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                      <Shield size={18} strokeWidth={2.5} />
                    </div>
                    <span className="text-sm font-bold text-primary">Segurança do Sistema</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          
          <div className="p-8 bg-white border-t border-gray-100">
            <Button 
              variant="destructive" 
              className="w-full py-7 rounded-[24px] font-bold text-base flex gap-3 shadow-xl shadow-destructive/20 bouncy-hover"
              onClick={() => {
                logout();
                onClose();
              }}
            >
              <LogOut size={20} strokeWidth={2.5} /> Sair da Conta
            </Button>
            <p className="text-center text-[10px] text-gray-300 mt-6 font-bold uppercase tracking-widest flex items-center justify-center gap-2">
              Feito com <Heart size={10} className="text-destructive fill-destructive" /> pela Conecta Creche
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
