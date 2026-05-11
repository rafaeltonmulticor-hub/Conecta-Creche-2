import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Bell, MessageSquare, Camera, Calendar, ClipboardList } from "lucide-react";
import { motion } from "motion/react";
import { useNotifications } from "../../hooks/useNotifications";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (link: string) => void;
}

export function NotificationDrawer({ isOpen, onClose, onNavigate }: NotificationDrawerProps) {
  const { notifications, markAsRead, clearAllNotifications } = useNotifications();

  const getIcon = (type: string) => {
    switch (type) {
      case 'message': return { icon: MessageSquare, color: 'text-blue-500', bg: 'bg-blue-50' };
      case 'reminder': return { icon: ClipboardList, color: 'text-[#4ECDC4]', bg: 'bg-[#4ECDC4]/10' };
      case 'event': return { icon: Calendar, color: 'text-[#FF6B6B]', bg: 'bg-[#FF6B6B]/10' };
      case 'diary': return { icon: ClipboardList, color: 'text-amber-500', bg: 'bg-amber-50' };
      default: return { icon: Bell, color: 'text-gray-500', bg: 'bg-gray-50' };
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="rounded-l-[40px] border-none shadow-2xl w-full sm:max-w-md p-0 overflow-hidden">
        <div className="h-full flex flex-col">
          <SheetHeader className="p-8 pb-6 bg-white/50 backdrop-blur-sm border-b border-gray-100">
            <SheetTitle className="text-2xl font-bold text-gray-800 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Bell size={24} strokeWidth={2.5} />
              </div>
              Notificações
            </SheetTitle>
            <SheetDescription className="text-gray-500 font-medium">Fique por dentro de tudo o que acontece ✨</SheetDescription>
          </SheetHeader>
          
          <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-hide">
            {notifications.map((notif, index) => {
              const { icon: Icon, color, bg } = getIcon(notif.type);
              return (
                <motion.div 
                  key={`notif-${notif.id || index}`}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => {
                    markAsRead(notif.id);
                    if (notif.link && onNavigate) {
                      onNavigate(notif.link);
                      onClose();
                    }
                  }}
                  className={`p-4 rounded-[28px] bg-white border ${notif.is_read ? 'border-gray-100 opacity-60' : 'border-primary/20 shadow-md'} transition-all flex gap-4 items-start group cursor-pointer relative`}
                >
                  {!notif.is_read && (
                    <div className="absolute top-4 right-4 w-2 h-2 bg-primary rounded-full" />
                  )}
                  <div className={`p-3 rounded-2xl ${bg} ${color} transition-transform group-hover:scale-110`}>
                    <Icon size={20} strokeWidth={2.5} />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <h4 className="text-sm font-bold text-gray-800">{notif.title}</h4>
                      <span className="text-[8px] font-bold text-gray-400 uppercase">
                        {format(new Date(notif.created_at), 'HH:mm', { locale: ptBR })}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 leading-relaxed mt-1 font-medium">{notif.description}</p>
                  </div>
                </motion.div>
              );
            })}
            
            {notifications.length === 0 && (
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <div className="text-6xl mb-4 opacity-20">📭</div>
                <p className="text-gray-400 font-bold text-sm">Nenhuma notificação por enquanto</p>
              </div>
            )}
          </div>
          
          <div className="p-6 bg-gray-50 border-t border-gray-100">
            <button 
              onClick={clearAllNotifications}
              className="w-full py-4 rounded-2xl bg-white border-2 border-gray-200 text-gray-500 font-bold text-xs hover:bg-gray-100 transition-all uppercase tracking-widest"
            >
              Limpar todas as notificações
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
