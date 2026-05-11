import { useState, useEffect } from 'react';
import { Utensils, Smile, Moon, Bell, Droplets, Baby, Bath, Calendar as CalendarIcon, Clock, MapPin, MessageSquare, Edit2, Check, X as CloseIcon, PlusCircle } from 'lucide-react';
import { SummaryCard } from '../dashboard/SummaryCard';
import { ActivityItem } from '../dashboard/ActivityItem';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { motion } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

interface ParentDashboardProps {
  onNavigate?: (tab: string) => void;
}

export function ParentDashboard({ onNavigate }: ParentDashboardProps) {
  const { user } = useAuth();
  const childName = user?.childName || 'Pequeno(a)';
  
  const [reminders, setReminders] = useState<any[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [isCreatingReminder, setIsCreatingReminder] = useState(false);
  const [newReminderText, setNewReminderText] = useState('');
  const [todayStats, setTodayStats] = useState({
    agua: 0,
    fraldas: 0,
    sono: 0,
    comida: 0,
    banho: 0,
    humor: 'Bem',
    humorIcon: '😊'
  });

  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    if (user?.schoolId) {
      fetchReminders();
      fetchUpcomingEvents();
      fetchChildAndActivities();
      generateAiSummary();
    }
  }, [user, selectedDate]);

  const generateAiSummary = async () => {
    if (!user?.uid) return;
    setIsAiLoading(true);
    try {
      const { data: childData } = await supabase
        .from('children')
        .select('id')
        .contains('parent_uids', [user.uid])
        .limit(1)
        .single();

      if (!childData) {
        setAiSummary(`O dia do(a) ${childName} está apenas começando! ✨`);
        return;
      }

      const today = new Date().toISOString().split('T')[0];
      const { data: entries } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('child_id', childData.id)
        .gte('created_at', today);

      if (!entries || entries.length === 0) {
        setAiSummary(`O dia do(a) ${childName} está apenas começando! ✨`);
        return;
      }

      const hasGoodFeeding = entries.some(e => e.feeding?.status === 'tudo' || e.feeding?.status === 'muito');
      const hasNap = entries.some(e => e.sleep);
      const mood = entries.find(e => e.mood)?.mood?.status || 'feliz';

      let summary = `Hoje o(a) ${childName} está tendo um dia maravilhoso! `;
      if (hasGoodFeeding) summary += `Se alimentou super bem. `;
      if (hasNap) summary += `Teve um soninho revigorante. `;
      summary += `Ele(a) está se sentindo ${mood}. `;
      
      setAiSummary(summary);
    } catch (err) {
      console.error('Error generating AI summary:', err);
    } finally {
      setIsAiLoading(false);
    }
  };

  const fetchChildAndActivities = async () => {
    if (!user?.uid) return;
    try {
      const { data: childData } = await supabase
        .from('children')
        .select('id')
        .contains('parent_uids', [user.uid])
        .limit(1)
        .single();
      
      if (childData) {
        const { data: todayEntries } = await supabase
          .from('diary_entries')
          .select('*')
          .eq('child_id', childData.id)
          .eq('date', selectedDate);

        if (todayEntries) {
          const stats = { agua: 0, fraldas: 0, sono: 0, comida: 0, banho: 0, humor: 'Bem', humorIcon: '😊' };
          todayEntries.forEach(entry => {
            if (entry.mood) { stats.humor = entry.mood.status; stats.humorIcon = entry.mood.icon; }
            if (entry.feeding) { if (entry.feeding.status === 'tudo') stats.comida += 33; }
            if (entry.hygiene) { if (entry.hygiene.type === 'Banho') stats.banho += 1; else stats.fraldas += 1; }
            if (entry.water) stats.agua += 1;
            if (entry.sleep) stats.sono += 1.5;
          });
          setTodayStats(prev => ({ ...prev, ...stats }));
        }

        const { data: recentEntries } = await supabase
          .from('diary_entries')
          .select('*')
          .eq('child_id', childData.id)
          .eq('date', selectedDate)
          .order('created_at', { ascending: false });

        if (recentEntries) {
          const mappedActivities = recentEntries.map(entry => {
            let title = 'Atividade';
            let icon = '✨';
            let desc = '';
            
            if (entry.feeding && Object.keys(entry.feeding).length > 0) {
              title = 'Alimentação';
              icon = '🍲';
              const statusMap: Record<string, string> = {
                'tudo': 'Comeu tudo',
                'pouco': 'Comeu pouco',
                'nada': 'Não comeu',
                'muito': 'Comeu muito'
              };
              const statusText = statusMap[entry.feeding.status] || entry.feeding.status;
              desc = `${entry.feeding.type || 'Refeição'}: ${entry.feeding.description || ''} (${statusText})`;
            } else if (entry.mood && Object.keys(entry.mood).length > 0) {
              title = 'Humor';
              icon = entry.mood.icon || '😊';
              desc = `O(a) pequeno(a) está ${entry.mood.status}`;
            } else if (entry.hygiene && Object.keys(entry.hygiene).length > 0) {
              if (entry.hygiene.type === 'Banho') {
                title = 'Banho';
                icon = '🧼';
                desc = `Banho tomado às ${entry.hygiene.time || 'horário não informado'}`;
              } else {
                title = 'Higiene';
                icon = '👶';
                const statusMap: Record<string, string> = {
                  'xixi': 'Xixi',
                  'coco': 'Cocô',
                  'ambos': 'Xixi e Cocô',
                  'realizado': 'Realizado'
                };
                const statusText = statusMap[entry.hygiene.status] || entry.hygiene.status;
                desc = `Troca de fralda: ${statusText}`;
              }
            } else if (entry.sleep && Object.keys(entry.sleep).length > 0) {
              title = 'Sono';
              icon = '😴';
              desc = `Soneca: ${entry.sleep.start} às ${entry.sleep.end}${entry.sleep.notes ? ` (${entry.sleep.notes})` : ''}`;
            } else if (entry.water && Object.keys(entry.water).length > 0) {
              title = 'Água';
              icon = '💧';
              desc = `Hidratação: ${entry.water.amount || '1 copo'} às ${entry.water.timestamp || ''}`;
            } else if (entry.absence && Object.keys(entry.absence).length > 0) {
              title = 'Falta';
              icon = '❌';
              desc = `Ausência registrada: ${entry.absence.reason || 'Não informado'}`;
            }

            const entryDate = new Date(entry.created_at);
            return {
              id: entry.id,
              time: `${entryDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
              title,
              description: desc,
              icon
            };
          });
          setActivities(mappedActivities);
        }
      }
    } catch (err) { console.error(err); }
  };

  const fetchReminders = async () => {
    const { data } = await supabase
      .from('reminders')
      .select('*')
      .eq('school_id', user?.schoolId)
      .order('created_at', { ascending: false });
    setReminders(data || []);
  };

  const updateReminder = async (id: string, text: string) => {
    try {
      const { error } = await supabase
        .from('reminders')
        .update({ 
          text, 
          updated_at: new Date().toISOString(),
          updated_by: user?.uid 
        })
        .eq('id', id);
      
      if (error) throw error;
      toast.success('Lembrete atualizado!');
      fetchReminders();
    } catch (error) {
      console.error('Error updating reminder:', error);
      toast.error('Erro ao atualizar lembrete');
    }
  };

  const createReminder = async () => {
    if (!newReminderText.trim()) return;
    try {
      const { error } = await supabase
        .from('reminders')
        .insert([{
          school_id: user?.schoolId,
          type: 'to_school',
          text: newReminderText,
          updated_by: user?.uid
        }]);
      
      if (error) throw error;
      toast.success('Lembrete enviado!');
      setNewReminderText('');
      setIsCreatingReminder(false);
      fetchReminders();
    } catch (error) {
      console.error('Error creating reminder:', error);
      toast.error('Erro ao enviar lembrete');
    }
  };

  const markAsRead = async (id: string) => {
    try {
      const { error } = await supabase
        .from('reminders')
        .update({ 
          is_read: true,
          read_at: new Date().toISOString()
        })
        .eq('id', id);
      
      if (error) throw error;
      toast.success('Marcado como lido!');
      fetchReminders();
    } catch (error) {
      console.error('Error marking as read:', error);
      toast.error('Erro ao marcar como lido');
    }
  };

  const fetchUpcomingEvents = async () => {
    const { data } = await supabase.from('events').select('*').gte('date', new Date().toISOString()).order('date', { ascending: true }).limit(2);
    setUpcomingEvents(data || []);
  };

  return (
    <div className="flex flex-col px-4 sm:px-6 py-4 pb-32">
      <div className="flex flex-col gap-8">
        <div className="flex justify-between items-center">
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-bold text-gray-800">O dia do(a) {childName} 🌈</h2>
            <p className="text-sm text-gray-500">Acompanhe as aventuras de hoje!</p>
          </div>
          <input 
            type="date" 
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-xs font-bold bg-white border-2 border-primary/10 rounded-2xl px-4 py-2 outline-none focus:ring-4 focus:ring-primary/10 transition-all"
          />
        </div>

        {/* Status Summary */}
        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          <SummaryCard 
            icon={Utensils} 
            label="Barriguinha" 
            value={`${todayStats.comida}% Cheia! 😋`} 
            status="ok" 
            colorClass="bg-[#FF6B6B]/15 text-[#FF6B6B] border-[#FF6B6B]/20" 
          />
          <SummaryCard 
            icon={Smile} 
            label="Sentimento" 
            value={`${todayStats.humorIcon} ${todayStats.humor}`} 
            status="ok" 
            colorClass="bg-[#FFD93D]/15 text-[#B58900] border-[#FFD93D]/20" 
          />
          <SummaryCard 
            icon={Baby} 
            label="Fraldas" 
            value={`${todayStats.fraldas} trocas 👶`} 
            status="ok" 
            colorClass="bg-[#4ECDC4]/15 text-[#2A9D8F] border-[#4ECDC4]/20" 
          />
          <SummaryCard 
            icon={Droplets} 
            label="Água" 
            value={`${todayStats.agua} vezes 💧`} 
            status="ok" 
            colorClass="bg-[#45B7D1]/15 text-[#0077B6] border-[#45B7D1]/20" 
          />
          <SummaryCard 
            icon={Moon} 
            label="Descanso" 
            value={`${todayStats.sono}h 💤`} 
            status="ok" 
            colorClass="bg-[#A78BFA]/15 text-[#6D28D9] border-[#A78BFA]/20" 
          />
          <SummaryCard 
            icon={Bath} 
            label="Banho" 
            value={todayStats.banho > 0 ? `${todayStats.banho} banho(s) ✨` : 'Não tomou'} 
            status="ok" 
            colorClass="bg-blue-500/15 text-blue-600 border-blue-200" 
          />
        </div>

        {/* AI Summary */}
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="rounded-[40px] border-none bg-gradient-to-br from-secondary/10 to-primary/10 card-shadow overflow-hidden">
            <CardHeader className="pb-2 pt-6 px-8 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">✨ Resumo do Dia</CardTitle>
              <Badge variant="secondary" className="bg-white/50 text-[9px] uppercase font-bold">IA</Badge>
            </CardHeader>
            <CardContent className="px-8 pb-6">
              {isAiLoading ? <p className="text-xs text-gray-400">Gerando resumo...</p> : <p className="text-sm text-gray-700 leading-relaxed italic">{aiSummary}</p>}
            </CardContent>
          </Card>
        </motion.div>

        {/* Reminders Section */}
        <div className="grid gap-6">
          {/* Block 1: Parents to School (Editable by Parent) */}
          <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 overflow-hidden bg-white">
            <CardHeader className="pb-4 pt-8 px-8 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-gray-800 uppercase tracking-widest flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-secondary" />
                Lembretes para a Creche
              </CardTitle>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-7 px-2 text-[10px] font-bold text-secondary hover:bg-secondary/5"
                onClick={() => setIsCreatingReminder(true)}
              >
                <PlusCircle size={14} className="mr-1" /> Novo
              </Button>
            </CardHeader>
            <CardContent className="px-8 pb-8">
              <div className="grid gap-4">
                {isCreatingReminder && (
                  <div className="p-5 rounded-[32px] bg-secondary/5 border-2 border-dashed border-secondary/20 space-y-3">
                    <Input 
                      placeholder="Ex: Levar casaco extra hoje..." 
                      value={newReminderText}
                      onChange={(e) => setNewReminderText(e.target.value)}
                      className="text-xs bg-white border-secondary/10 rounded-xl"
                    />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" className="text-xs h-8 font-bold" onClick={() => setIsCreatingReminder(false)}>Cancelar</Button>
                      <Button size="sm" className="text-xs h-8 bg-secondary text-white font-bold rounded-xl" onClick={createReminder}>Enviar</Button>
                    </div>
                  </div>
                )}

                {reminders.filter(r => r.type === 'to_school').map(reminder => (
                  <EditableReminder 
                    key={reminder.id} 
                    reminder={reminder} 
                    onSave={(text) => updateReminder(reminder.id, text)} 
                    icon={<MessageSquare size={20} />}
                    colorClass="bg-gray-50/50 border-2 border-secondary/5"
                    iconBgClass="bg-secondary/10"
                  />
                ))}
                {reminders.filter(r => r.type === 'to_school').length === 0 && !isCreatingReminder && (
                  <p className="text-[10px] text-gray-400 text-center py-2">Nenhum lembrete enviado hoje.</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Block 2: School to Parents (View only for Parent) */}
          <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 overflow-hidden bg-white">
            <CardHeader className="pb-4 pt-8 px-8">
              <CardTitle className="text-sm font-bold text-gray-800 uppercase tracking-widest flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                Avisos para os Pais
              </CardTitle>
            </CardHeader>
            <CardContent className="px-8 pb-8">
              <div className="grid gap-4">
                {reminders.filter(r => r.type === 'to_parents').length > 0 ? (
                  reminders.filter(r => r.type === 'to_parents').map(reminder => (
                    <div key={reminder.id} className="p-5 rounded-[32px] bg-gray-50/50 border-2 border-primary/5 flex flex-col gap-3 relative overflow-hidden">
                      <div className="flex gap-4 items-center">
                        <div className={`w-3 h-3 rounded-full flex-shrink-0 ${reminder.is_read ? 'bg-black' : 'bg-red-500 animate-pulse'}`} />
                        <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                          <Bell size={20} />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs text-gray-700 font-bold leading-relaxed">{reminder.text}</p>
                        </div>
                      </div>
                      
                      <div className="flex justify-between items-center pt-2 border-t border-gray-100">
                        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter">
                          Atualizado: {new Date(reminder.updated_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {!reminder.is_read && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-7 px-3 text-[9px] font-bold text-primary hover:bg-primary/5 rounded-full border border-primary/20"
                            onClick={() => markAsRead(reminder.id)}
                          >
                            Marcar como lido
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] text-gray-400 text-center py-2">Nenhum aviso para os pais hoje.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Timeline */}
        <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 overflow-hidden bg-white">
          <CardHeader className="pb-4 pt-8 px-8">
            <CardTitle className="text-lg font-bold text-gray-800 flex items-center gap-2">📸 Linha do Tempo</CardTitle>
          </CardHeader>
          <CardContent className="px-8 pb-8">
            <div className="flex flex-col">
              {activities.map((activity, index) => (
                <ActivityItem key={activity.id || index} time={activity.time} title={activity.title} description={activity.description} icon={activity.icon} />
              ))}
            </div>
            <Button onClick={() => onNavigate?.('diary')} className="w-full py-6 rounded-2xl bg-secondary hover:bg-secondary/90 text-white font-bold text-sm shadow-lg shadow-secondary/20 mt-4">Ver Diário Completo 📖</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EditableReminder({ reminder, onSave, icon, colorClass, iconBgClass }: any) {
  const [isEditing, setIsEditing] = useState(false);
  const [text, setText] = useState(reminder.text);

  const handleSave = () => {
    onSave(text);
    setIsEditing(false);
  };

  return (
    <div className={`p-5 rounded-[32px] border-2 flex flex-col gap-3 group relative overflow-hidden transition-all bg-gray-50/50 border-secondary/5 ${colorClass}`}>
      <div className="flex gap-4 items-center">
        <div className={`w-3 h-3 rounded-full flex-shrink-0 ${reminder.is_read ? 'bg-black' : 'bg-red-500 animate-pulse'}`} />
        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${iconBgClass}`}>
          {icon}
        </div>
        <div className="flex-1">
          {isEditing ? (
            <div className="flex gap-2">
              <Input 
                value={text} 
                onChange={(e) => setText(e.target.value)}
                className="text-xs h-9 bg-gray-50 border-secondary/20 rounded-xl"
                autoFocus
              />
              <Button size="icon" variant="ghost" className="h-9 w-9 text-green-600 hover:bg-green-50" onClick={handleSave}>
                <Check size={18} />
              </Button>
              <Button size="icon" variant="ghost" className="h-9 w-9 text-red-600 hover:bg-red-50" onClick={() => { setText(reminder.text); setIsEditing(false); }}>
                <CloseIcon size={18} />
              </Button>
            </div>
          ) : (
            <div className="flex justify-between items-center">
              <p className="text-xs text-gray-700 font-bold leading-relaxed">{reminder.text}</p>
              <Button 
                size="icon" 
                variant="ghost" 
                className="h-8 w-8 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity rounded-full hover:bg-gray-100"
                onClick={() => setIsEditing(true)}
              >
                <Edit2 size={14} />
              </Button>
            </div>
          )}
        </div>
      </div>
      
      <div className="flex justify-between items-center pt-2 border-t border-gray-50">
        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter">
          Atualizado: {new Date(reminder.updated_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
        </span>
        {reminder.is_read && (
          <span className="text-[9px] font-bold text-black uppercase tracking-tighter flex items-center gap-1">
            <Check size={10} /> Visualizado
          </span>
        )}
      </div>
    </div>
  );
}
