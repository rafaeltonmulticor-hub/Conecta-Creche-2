import { useState, useEffect, useRef } from 'react';
import { Send, Image as ImageIcon, Search, ChevronLeft, User as UserIcon, X, MessageCircle, Smile, Download } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { uploadFile } from '../../lib/storage';
import { PrivateMessage, User } from '../../types';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { useNotifications } from '../../hooks/useNotifications';

export function PrivateChat({ initialUserId, onClearInitialUser }: { initialUserId?: string | null, onClearInitialUser?: () => void }) {
  const { user } = useAuth();
  const { createNotification } = useNotifications();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchUsers();
    
    // Check for forwarded content
    const forwarded = localStorage.getItem('forwarded_content');
    if (forwarded) {
      const { text, photoUrl } = JSON.parse(forwarded);
      setMessage(text || '');
      setPendingPhotoUrl(photoUrl || '');
      localStorage.removeItem('forwarded_content');
      toast.info('Conteúdo encaminhado carregado! Escolha um contato para enviar.');
    }
  }, []);

  useEffect(() => {
    if (initialUserId && users.length > 0) {
      const targetUser = users.find(u => u.uid === initialUserId);
      if (targetUser) {
        setSelectedUser(targetUser);
        if (onClearInitialUser) onClearInitialUser();
      }
    }
  }, [initialUserId, users]);

  useEffect(() => {
    if (!selectedUser || !user) return;

    fetchPrivateMessages();

    // Subscribe to real-time changes
    const channelName = `private_messages_${user.uid}_${selectedUser.uid}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { 
        event: '*', 
        table: 'private_messages', 
        schema: 'public' 
      }, () => {
        fetchPrivateMessages();
      });
    
    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedUser, user]);

  const fetchPrivateMessages = async () => {
    if (!selectedUser || !user) return;

    try {
      const { data, error } = await supabase
        .from('private_messages')
        .select('*')
        .order('timestamp', { ascending: true });

      if (error) throw error;
      
      // Filter client-side for the specific conversation
      const filteredMsgs = data?.filter(m => 
        (m.participants.includes(user.uid) && m.participants.includes(selectedUser.uid)) ||
        (user.role === 'admin') // Admin can see all
      ).map(m => ({
        id: m.id,
        chatId: m.id,
        senderId: m.sender_id,
        senderName: m.sender_name || 'Usuário',
        text: m.text,
        photoUrl: m.photo_url,
        timestamp: m.timestamp
      })) as PrivateMessage[];
      
      setMessages(filteredMsgs);
      
      setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } catch (error) {
      console.error('Error fetching private messages:', error);
    }
  };

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, name, email, role, photo_url')
        .neq('id', user?.uid);

      if (error) throw error;
      
      let mappedUsers = data.map(p => ({
        uid: p.id,
        name: p.name,
        email: p.email,
        role: p.role,
        photoUrl: p.photo_url
      })) as User[];

      // Filter based on hierarchy
      if (user?.role === 'super_admin') {
        // CEO only sees School Admins for support
        mappedUsers = mappedUsers.filter(u => u.role === 'admin');
      } else if (user?.role === 'admin') {
        // School Admin sees everyone (CEO for support, and their own staff/parents)
        // But we should prioritize CEO in the list or label it
      } else {
        // Parents and Monitors don't see CEO
        mappedUsers = mappedUsers.filter(u => u.role !== 'super_admin');
      }
      
      setUsers(mappedUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
    }
  };

  const handleSendMessage = async () => {
    if ((!message.trim() && !pendingPhotoUrl) || !user || !selectedUser) return;

    try {
      const { error } = await supabase
        .from('private_messages')
        .insert([{
          participants: [user.uid, selectedUser.uid],
          sender_id: user.uid,
          sender_name: user.name,
          text: message,
          photo_url: pendingPhotoUrl || null,
          timestamp: new Date().toISOString()
        }]);

      if (error) throw error;

      // Create notification for the receiver
      await createNotification({
        user_id: selectedUser.uid,
        title: 'Nova Mensagem Privada 💬',
        description: `${user.name} te enviou uma mensagem: "${message.substring(0, 30)}${message.length > 30 ? '...' : ''}"`,
        type: 'message',
        link: 'chat'
      });

      setMessage('');
      setPendingPhotoUrl('');
      
      // Manual fetch as fallback if Realtime is not enabled/delayed
      await fetchPrivateMessages();
    } catch (error) {
      console.error("Error sending private message:", error);
      toast.error('Erro ao enviar mensagem');
    }
  };

  const onFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, selecione uma imagem.');
      return;
    }

    setIsUploading(true);
    const toastId = toast.loading('Fazendo upload da imagem...');

    try {
      const fileName = `chat/${user.uid}/${Date.now()}-${file.name}`;
      const publicUrl = await uploadFile(file, 'chat', fileName);
      setPendingPhotoUrl(publicUrl);
      toast.success('Imagem carregada!', { id: toastId });
    } catch (error: any) {
      toast.error('Erro no upload: ' + error.message, { id: toastId });
    } finally {
      setIsUploading(false);
    }
  };

  const downloadImage = async (url: string, filename: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error('Error downloading image:', error);
      window.open(url, '_blank');
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!selectedUser) {
    return (
      <div className="flex flex-col h-full px-6 py-4">
        <div className="flex items-center gap-4 p-5 bg-white rounded-[32px] card-shadow mb-6 border-2 border-primary/10">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
            <MessageCircle size={28} strokeWidth={2.5} />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-800">Mensagens Privadas 💬</h3>
            <p className="text-[10px] text-primary font-bold uppercase tracking-widest">Conversas particulares</p>
          </div>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input 
            type="text"
            placeholder="Buscar contato..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full py-4 pl-12 pr-12 rounded-2xl bg-white card-shadow border-none text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20"
          />
          {searchTerm && (
            <button 
              onClick={() => setSearchTerm('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-3">
            {filteredUsers.map((u, idx) => (
              <motion.button
                key={`chat-user-${u.uid}-${idx}`}
                whileHover={{ x: 5 }}
                onClick={() => setSelectedUser(u)}
                className="flex items-center gap-4 p-4 bg-white rounded-2xl card-shadow border-2 border-transparent hover:border-primary/10 transition-all text-left"
              >
                <Avatar className="h-12 w-12 border-2 border-primary/5">
                  <AvatarImage src={u.photoUrl} />
                  <AvatarFallback>{u.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-gray-800">
                    {u.name} {u.role === 'super_admin' && '👑'}
                  </h4>
                  <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
                    {u.role === 'super_admin' ? 'Suporte CEO' : u.role === 'admin' ? 'Gestor da Creche' : u.role === 'parent' ? 'Responsável' : 'Equipe da Creche'}
                  </p>
                </div>
              </motion.button>
            ))}
            {filteredUsers.length === 0 && (
              <div className="text-center py-12 text-gray-400">
                <p>Nenhum contato encontrado.</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full relative px-6 py-4 overflow-hidden">
      <div className="flex items-center gap-4 p-4 bg-white rounded-[32px] card-shadow mb-6 border-2 border-primary/10">
        <button 
          onClick={() => setSelectedUser(null)}
          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ChevronLeft size={24} className="text-gray-400" />
        </button>
        <Avatar className="h-10 w-10 border-2 border-primary/5">
          <AvatarImage src={selectedUser.photoUrl} />
          <AvatarFallback>{selectedUser.name.charAt(0)}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <h3 className="text-sm font-bold text-gray-800">{selectedUser.name}</h3>
          <p className="text-[10px] text-green-500 font-bold uppercase tracking-widest">Online</p>
        </div>
      </div>

      <ScrollArea className="flex-1 pr-4">
        <div className="flex flex-col gap-2 pt-4 pb-2 min-h-full justify-end">
          {messages.map((msg, idx) => {
            const isMe = msg.senderId === user?.uid;
            return (
              <motion.div
                key={`priv-msg-${msg.id || 'no-id'}-${idx}`}
                initial={{ opacity: 0, scale: 0.9, x: isMe ? 20 : -20 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                {!isMe && (
                  <span className="text-[10px] font-bold text-gray-400 mb-1 ml-4 uppercase tracking-widest">
                    {msg.senderName || 'Usuário'}
                  </span>
                )}
                <div className={`max-w-[85%] p-5 rounded-[32px] text-sm font-medium ${
                  isMe 
                    ? 'bg-primary text-white rounded-br-none shadow-lg shadow-primary/20' 
                    : 'bg-white text-gray-800 rounded-bl-none card-shadow border-2 border-secondary/5'
                }`}>
                  {msg.photoUrl && (
                    <div className="mb-3 rounded-2xl overflow-hidden border-2 border-white/20 bg-black/10 min-h-[150px] flex flex-col relative group">
                      <img 
                        src={msg.photoUrl} 
                        alt="Imagem enviada" 
                        className="w-full h-auto block" 
                        referrerPolicy="no-referrer" 
                        loading="lazy"
                      />
                      <button 
                        onClick={() => downloadImage(msg.photoUrl!, `foto-${msg.id}.jpg`)}
                        className="absolute top-2 right-2 p-2 bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70"
                        title="Baixar Foto"
                      >
                        <Download size={16} />
                      </button>
                    </div>
                  )}
                  <p>{msg.text}</p>
                  <p className={`text-[10px] mt-2 font-bold ${isMe ? 'text-white/70' : 'text-gray-300'}`}>
                    {format(new Date(msg.timestamp), 'HH:mm', { locale: ptBR })}
                  </p>
                </div>
              </motion.div>
            );
          })}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      <div className="mt-auto mb-20 flex flex-col gap-3 bg-white p-3 rounded-[32px] card-shadow border-2 border-primary/10 z-10 relative">
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={onFileSelected} 
          accept="image/*" 
          className="hidden" 
        />
        {/* Check if user can talk in this chat */}
        {(() => {
          const isAdmin = user?.role === 'admin';
          const isTargetParent = selectedUser.role === 'parent';
          const isTargetStaff = selectedUser.role === 'monitor' || selectedUser.role === 'admin';
          
          return true; 
        })() && (
          <>
            <AnimatePresence>
              {pendingPhotoUrl && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="relative p-2 bg-muted/30 rounded-2xl"
                >
                  <img src={pendingPhotoUrl} alt="Preview" className="h-20 w-auto rounded-xl border-2 border-white shadow-sm" referrerPolicy="no-referrer" />
                  <button 
                    onClick={() => setPendingPhotoUrl('')}
                    className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 bg-destructive text-white rounded-full p-1 shadow-lg"
                  >
                    <X size={12} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex gap-3 items-center relative">
              <motion.button 
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className={`p-3 rounded-2xl transition-colors shrink-0 ${showEmojiPicker ? 'bg-primary/10 text-primary' : 'text-gray-400 hover:text-primary'}`}
              >
                <Smile size={22} strokeWidth={2.5} />
              </motion.button>

              <AnimatePresence>
                {showEmojiPicker && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.9 }}
                    className="absolute bottom-full left-0 mb-4 z-50"
                  >
                    <EmojiPicker 
                      onEmojiClick={(emojiData) => {
                        setMessage(prev => prev + emojiData.emoji);
                        setShowEmojiPicker(false);
                      }}
                      theme={Theme.LIGHT}
                      lazyLoadEmojis={true}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button 
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className={`p-3 rounded-2xl transition-colors shrink-0 ${pendingPhotoUrl ? 'bg-primary text-white' : 'text-gray-400 hover:text-primary'}`}
              >
                <ImageIcon size={22} strokeWidth={2.5} />
              </motion.button>
              
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder={isUploading ? "Fazendo upload..." : "Escreva sua mensagem... ✨"}
                className="flex-1 bg-transparent border-none outline-none text-sm px-2 font-medium min-w-0"
              />
              <motion.button 
                whileHover={{ scale: 1.1, rotate: 5 }}
                whileTap={{ scale: 0.9 }}
                onClick={handleSendMessage}
                disabled={isUploading || (!message.trim() && !pendingPhotoUrl)}
                className="p-4 bg-primary text-white rounded-2xl shadow-lg shadow-primary/20 transition-colors shrink-0 disabled:opacity-50 flex items-center justify-center min-w-[54px]"
              >
                {isUploading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Send size={22} strokeWidth={2.5} />
                )}
              </motion.button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
