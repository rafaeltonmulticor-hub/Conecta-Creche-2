import { useState, useEffect, useRef } from 'react';
import { Send, Image as ImageIcon, Paperclip, Users, MessageCircle, Share2, X, Phone, Download, Smile } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { uploadFile } from '../../lib/storage';
import { CommunityMessage, PhotoComment } from '../../types';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import EmojiPicker, { Theme } from 'emoji-picker-react';

import { useNotifications } from '../../hooks/useNotifications';

export function CommunityChat() {
  const { user } = useAuth();
  const { createNotification } = useNotifications();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<any | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState('');
  const [activeComments, setActiveComments] = useState<string | null>(null);
  const [newComment, setNewComment] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchMessages();
    fetchProfiles();

    // Subscribe to real-time changes
    const channel = supabase
      .channel('community_chat_changes')
      .on('postgres_changes', { 
        event: '*', 
        table: 'community_chat', 
        schema: 'public' 
      }, () => {
        fetchMessages();
      });
    
    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchMessages = async () => {
    try {
      const { data, error } = await supabase
        .from('community_chat')
        .select('*')
        .eq('school_id', user?.schoolId)
        .order('timestamp', { ascending: true });

      if (error) throw error;
      
      const mappedMsgs = data?.map(m => ({
        id: m.id,
        schoolId: m.school_id,
        senderId: m.sender_id,
        senderName: m.sender_name,
        senderRole: m.sender_role,
        text: m.text,
        photoUrl: m.photo_url,
        timestamp: m.timestamp,
        comments: m.comments || []
      })) as CommunityMessage[];

      setMessages(mappedMsgs);
      
      // Scroll to bottom
      setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } catch (error) {
      console.error('Error fetching community messages:', error);
    }
  };

  const fetchProfiles = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, name, email, role, school_id, photo_url, child_name, phone');
      if (error) throw error;
      setProfiles(data || []);
    } catch (error) {
      console.error('Error fetching profiles:', error);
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

  const handleShowProfile = (userId: string) => {
    const profile = profiles.find(p => p.id === userId);
    if (profile) {
      setSelectedProfile(profile);
    }
  };

  const handleSendMessage = async () => {
    if ((!message.trim() && !pendingPhotoUrl) || !user) return;

    try {
      const { error } = await supabase
        .from('community_chat')
        .insert([{
          school_id: user.schoolId || null,
          sender_id: user.uid,
          sender_name: user.name,
          sender_role: user.role,
          text: message,
          photo_url: pendingPhotoUrl || null,
          timestamp: new Date().toISOString(),
          comments: []
        }]);

      if (error) throw error;

      // Notify others in the community
      const { data: otherUsers } = await supabase
        .from('profiles')
        .select('id')
        .neq('id', user.uid);

      if (otherUsers) {
        for (const other of otherUsers) {
          await createNotification({
            user_id: other.id,
            title: 'Novo no Mural 🤝',
            description: `${user.name} postou: "${message.substring(0, 30)}${message.length > 30 ? '...' : ''}"`,
            type: 'message',
            link: 'community'
          });
        }
      }

      setMessage('');
      setPendingPhotoUrl('');
      
      // Manual fetch as fallback if Realtime is not enabled/delayed
      await fetchMessages();
    } catch (error) {
      console.error("Error sending message:", error);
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
      const fileName = `community/${user.uid}/${Date.now()}-${file.name}`;
      const publicUrl = await uploadFile(file, 'chat', fileName);
      setPendingPhotoUrl(publicUrl);
      toast.success('Imagem carregada!', { id: toastId });
    } catch (error: any) {
      toast.error('Erro no upload: ' + error.message, { id: toastId });
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddComment = async (msgId: string) => {
    if (!newComment.trim() || !user) return;

    const msg = messages.find(m => m.id === msgId);
    if (!msg) return;

    const comment: PhotoComment = {
      id: Math.random().toString(36).substr(2, 9),
      userId: user.uid,
      userName: user.name,
      text: newComment,
      timestamp: new Date().toISOString()
    };

    try {
      const updatedComments = [...(msg.comments || []), comment];
      const { error } = await supabase
        .from('community_chat')
        .update({ comments: updatedComments })
        .eq('id', msgId);

      if (error) throw error;
      setNewComment('');
    } catch (error) {
      console.error("Error adding comment:", error);
      toast.error('Erro ao adicionar comentário');
    }
  };

  const handleForward = (msg: CommunityMessage) => {
    // This will be handled by the Private Chat logic
    // For now, we can store it in local storage or a state to be picked up
    localStorage.setItem('forwarded_content', JSON.stringify({
      text: msg.text,
      photoUrl: msg.photoUrl
    }));
    toast.success('Conteúdo pronto para encaminhar! Vá para o chat privado.');
  };

  return (
    <div className="flex flex-col h-full relative px-6 py-4 overflow-hidden">
      <div className="flex items-center gap-4 p-4 bg-white rounded-[32px] card-shadow mb-6 border-2 border-[#45B7D1]/10">
        <div className="w-12 h-12 rounded-2xl bg-[#45B7D1]/10 flex items-center justify-center text-[#45B7D1]">
          <Users size={28} strokeWidth={2.5} />
        </div>
        <div>
          <h3 className="text-base font-bold text-gray-800">Mural da Comunidade 🤝</h3>
          <p className="text-[10px] text-[#45B7D1] font-bold uppercase tracking-widest">Pais e Monitores unidos</p>
        </div>
      </div>

      <ScrollArea className="flex-1 pr-4">
        <div className="flex flex-col gap-2 pt-4 pb-2 min-h-full justify-end">
          {messages.map((msg, idx) => {
            const isMe = msg.senderId === user?.uid;
            const hasPhoto = !!msg.photoUrl;
            
            return (
              <motion.div
                key={`comm-msg-${msg.id || 'no-id'}-${idx}`}
                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[85%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  {!isMe && (
                    <button 
                      onClick={() => handleShowProfile(msg.senderId)}
                      className="text-[10px] font-bold text-gray-400 mb-1 ml-4 uppercase tracking-widest hover:text-primary transition-colors"
                    >
                      {msg.senderName} • {msg.senderRole === 'parent' ? 'Pai/Mãe' : 'Equipe'}
                    </button>
                  )}
                  <div className={`p-5 rounded-[32px] text-sm font-medium relative group ${
                    isMe 
                      ? 'bg-primary text-white rounded-br-none shadow-lg shadow-primary/20' 
                      : 'bg-white text-gray-800 rounded-bl-none card-shadow border-2 border-secondary/5'
                  }`}>
                    {msg.photoUrl && (
                      <div className="mb-3 rounded-2xl overflow-hidden border-2 border-white/20 relative bg-black/10 min-h-[150px] flex items-center justify-center group/photo">
                        <img 
                          src={msg.photoUrl} 
                          alt="Imagem enviada" 
                          className="w-full h-auto block" 
                          referrerPolicy="no-referrer" 
                          loading="lazy"
                        />
                        <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover/photo:opacity-100 transition-opacity">
                          <button 
                            onClick={() => downloadImage(msg.photoUrl!, `foto-${msg.id}.jpg`)}
                            className="p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
                            title="Baixar Foto"
                          >
                            <Download size={14} />
                          </button>
                          <button 
                            onClick={() => handleForward(msg)}
                            className="p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
                            title="Encaminhar"
                          >
                            <Share2 size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                    <p>{msg.text}</p>
                    
                    <div className="flex items-center justify-between mt-2">
                      <p className={`text-[10px] font-bold ${isMe ? 'text-white/70' : 'text-gray-300'}`}>
                        {format(new Date(msg.timestamp), 'HH:mm', { locale: ptBR })}
                      </p>
                      
                      <div className="flex gap-2">
                        <button 
                          onClick={() => setActiveComments(activeComments === msg.id ? null : msg.id)}
                          className={`flex items-center gap-1 text-[10px] font-bold ${isMe ? 'text-white/70' : 'text-primary'}`}
                        >
                          <MessageCircle size={12} />
                          {msg.comments?.length || 0}
                        </button>
                      </div>
                    </div>

                    {/* Comments Section */}
                    <AnimatePresence>
                      {activeComments === msg.id && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-4 pt-4 border-t border-white/10 overflow-hidden"
                        >
                          <div className="space-y-3 mb-4">
                            {msg.comments?.map((comment, cIdx) => (
                              <div key={`comment-${comment.id || cIdx}`} className="flex gap-2 items-start">
                                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-bold ${isMe ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary'}`}>
                                  {comment.userName.charAt(0)}
                                </div>
                                <div className={`flex-1 p-2 rounded-xl ${isMe ? 'bg-white/10' : 'bg-muted/30'}`}>
                                  <p className="text-[8px] font-bold opacity-70">{comment.userName}</p>
                                  <p className="text-[10px]">{comment.text}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <input 
                              type="text"
                              value={newComment}
                              onChange={(e) => setNewComment(e.target.value)}
                              placeholder="Comentar..."
                              className={`flex-1 bg-transparent border-b border-white/20 outline-none text-[10px] py-1 ${isMe ? 'placeholder:text-white/50' : 'placeholder:text-gray-400'}`}
                              onKeyPress={(e) => e.key === 'Enter' && handleAddComment(msg.id)}
                            />
                            <button onClick={() => handleAddComment(msg.id)}>
                              <Send size={12} />
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            );
          })}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      <div className="mt-auto mb-20 flex flex-col gap-3 bg-white p-3 rounded-[32px] card-shadow border-2 border-primary/10 z-10">
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={onFileSelected} 
          accept="image/*" 
          className="hidden" 
        />
        {(user?.role === 'admin' || user?.role === 'monitor' || user?.role === 'parent') && (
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
                placeholder={isUploading ? "Fazendo upload..." : "Diga algo para todos... ✨"}
                className="flex-1 bg-transparent border-none outline-none text-sm px-2 font-medium min-w-0"
              />
              <motion.button 
                whileHover={{ scale: 1.1, rotate: 5 }}
                whileTap={{ scale: 0.9 }}
                onClick={handleSendMessage}
                disabled={isUploading}
                className="p-4 bg-primary text-white rounded-2xl shadow-lg shadow-primary/20 transition-colors shrink-0 disabled:opacity-50"
              >
                <Send size={22} strokeWidth={2.5} />
              </motion.button>
            </div>
          </>
        )}
      </div>

      {/* Profile Modal */}
      <AnimatePresence>
        {selectedProfile && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedProfile(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm bg-white rounded-[40px] p-8 card-shadow border-4 border-primary/10 overflow-hidden"
            >
              <button 
                onClick={() => setSelectedProfile(null)}
                className="absolute top-6 right-6 p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X size={20} className="text-gray-400" />
              </button>

              <div className="flex flex-col items-center text-center gap-4">
                <Avatar className="h-24 w-24 border-4 border-primary/20 shadow-xl">
                  <AvatarImage src={selectedProfile.photo_url} />
                  <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                    {selectedProfile.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                
                <div>
                  <h3 className="text-xl font-bold text-gray-800">{selectedProfile.name}</h3>
                  <Badge variant="outline" className="mt-1 bg-primary/5 text-primary border-primary/20 font-bold uppercase text-[10px]">
                    {selectedProfile.role === 'parent' ? 'Responsável' : 'Equipe da Creche'}
                  </Badge>
                </div>

                <div className="w-full space-y-4 mt-4 text-left">
                  <div className="p-4 bg-gray-50 rounded-2xl space-y-3">
                    {selectedProfile.role === 'parent' && (
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary">
                          <Users size={16} />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Filho(a)</p>
                          <p className="text-sm font-bold text-gray-700">{selectedProfile.child_name || 'Não informado'}</p>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                        <Phone size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Contato</p>
                        <p className="text-sm font-bold text-gray-700">{selectedProfile.phone || 'Não informado'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="w-full flex flex-col gap-3 mt-4">
                  <Button 
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('switch-to-private-chat', { 
                        detail: { userId: selectedProfile.id } 
                      }));
                      setSelectedProfile(null);
                    }}
                    className="w-full py-6 rounded-2xl bg-primary text-white font-bold shadow-lg shadow-primary/20"
                  >
                    <MessageCircle className="mr-2" size={20} />
                    Conversa Privada
                  </Button>
                  <Button 
                    onClick={() => setSelectedProfile(null)}
                    className="w-full py-6 rounded-2xl bg-gray-100 text-gray-600 font-bold hover:bg-gray-200"
                  >
                    Fechar
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
