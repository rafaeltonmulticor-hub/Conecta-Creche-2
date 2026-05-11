import { useState, useEffect } from 'react';
import { Baby, Bell, ClipboardList, Users, PlusCircle, MessageSquare, Edit2, Check, X as CloseIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';
import { SummaryCard } from '../dashboard/SummaryCard';
import { ActivityItem } from '../dashboard/ActivityItem';

interface MonitorDashboardProps {
  onNavigate?: (tab: string) => void;
}

export function MonitorDashboard({ onNavigate }: MonitorDashboardProps) {
  const { user } = useAuth();
  const [reminders, setReminders] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [allChildren, setAllChildren] = useState<any[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [isCreatingReminder, setIsCreatingReminder] = useState(false);
  const [newReminderText, setNewReminderText] = useState('');
  const [generalSummary, setGeneralSummary] = useState({
    totalChildren: 0,
    totalActivitiesToday: 0,
    alertsToday: 0
  });

  useEffect(() => {
    if (user?.schoolId) {
      fetchReminders();
      fetchAllChildren();
    }
  }, [user]);

  useEffect(() => {
    if (selectedChildId) {
      fetchChildActivities(selectedChildId);
    }
  }, [selectedChildId]);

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
          type: 'to_parents',
          text: newReminderText,
          updated_by: user?.uid
        }]);
      
      if (error) throw error;
      toast.success('Aviso criado!');
      setNewReminderText('');
      setIsCreatingReminder(false);
      fetchReminders();
    } catch (error) {
      console.error('Error creating reminder:', error);
      toast.error('Erro ao criar aviso');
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

  const fetchAllChildren = async () => {
    try {
      // Fetch from children table - only children with at least one parent
      // This follows the business rule: "nunca deve existir criança sem pai/responsável vinculado"
      const { data, error } = await supabase
        .from('children')
        .select('*')
        .eq('school_id', user?.schoolId)
        .not('parent_uids', 'is', null) // Handle nulls
        .not('parent_uids', 'eq', '{}'); // Filter out children with empty parent_uids array

      if (error) throw error;
      
      const mappedChildren = data?.map(c => ({
        id: c.id,
        name: c.name,
        schoolId: c.school_id,
        photoUrl: c.photo_url,
        classId: c.class_id || 'Maternal I'
      })) || [];

      setAllChildren(mappedChildren);
      
      const today = new Date().toISOString().split('T')[0];
      const { data: todayEntries } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('school_id', user?.schoolId)
        .gte('date', today);

      setGeneralSummary({
        totalChildren: mappedChildren.length,
        totalActivitiesToday: todayEntries?.length || 0,
        alertsToday: todayEntries?.filter(e => e.important_alert).length || 0
      });

      if (mappedChildren.length > 0 && !selectedChildId) {
        setSelectedChildId(mappedChildren[0].id || '');
      }
    } catch (error) {
      console.error('Error fetching children:', error);
    }
  };

  const fetchChildActivities = async (childId: string) => {
    try {
      const { data: recentEntries } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('child_id', childId)
        .order('created_at', { ascending: false })
        .limit(5);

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
    } catch (error) {
      console.error('Error fetching activities:', error);
    }
  };

  const handleLaunchActivity = () => {
    if (selectedChildId && selectedChildId !== 'all') {
      window.dispatchEvent(new CustomEvent('switch-to-diary', { detail: { childId: selectedChildId } }));
    } else {
      onNavigate?.('diary');
    }
  };

  return (
    <div className="flex flex-col px-4 sm:px-6 py-4 pb-32">
      <div className="flex flex-col gap-8">
        <div className="flex justify-between items-start">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-1"
          >
            <h2 className="text-2xl font-bold text-gray-800">Painel do Monitor 🛡️</h2>
            <p className="text-sm text-gray-500">Acompanhamento e lançamentos do dia</p>
          </motion.div>
        </div>

        {/* Quick Launch Section */}
        <Card className="rounded-[40px] border-none bg-primary shadow-xl shadow-primary/20 overflow-hidden">
          <CardContent className="p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex flex-col gap-2 text-center sm:text-left">
              <h3 className="text-xl font-bold text-white">Lançamento Rápido</h3>
              <p className="text-primary-foreground/80 text-sm">Registre a rotina das crianças agora mesmo</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Select value={selectedChildId || ''} onValueChange={(v: string) => setSelectedChildId(v)}>
                <SelectTrigger className="w-full sm:w-[200px] h-14 rounded-2xl bg-white/10 border-white/20 text-white placeholder:text-white/50">
                  <SelectValue placeholder="Selecionar criança">
                    {allChildren.find(c => c.id === selectedChildId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-none shadow-2xl">
                  {allChildren.map(child => (
                    <SelectItem key={child.id || 'empty-child'} value={child.id || ''}>{child.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button 
                onClick={handleLaunchActivity}
                className="h-14 px-8 rounded-2xl bg-white text-primary font-bold hover:bg-white/90 shadow-lg"
              >
                <PlusCircle className="mr-2" /> {selectedChildId && selectedChildId !== 'all' ? 'Lançar para ' + (allChildren.find(c => c.id === selectedChildId)?.name?.split(' ')[0] || 'Criança') : 'Lançar Atividade'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* General Summary */}
        <div className="grid grid-cols-3 gap-4">
          <Card className="rounded-3xl border-none card-shadow bg-white p-4 flex flex-col items-center justify-center text-center">
            <Users className="text-primary mb-1" size={20} />
            <span className="text-lg font-bold text-gray-800">{generalSummary.totalChildren}</span>
            <span className="text-[10px] text-gray-400 font-bold uppercase">Alunos</span>
          </Card>
          <Card className="rounded-3xl border-none card-shadow bg-white p-4 flex flex-col items-center justify-center text-center">
            <ClipboardList className="text-secondary mb-1" size={20} />
            <span className="text-lg font-bold text-gray-800">{generalSummary.totalActivitiesToday}</span>
            <span className="text-[10px] text-gray-400 font-bold uppercase">Registros</span>
          </Card>
          <Card className="rounded-3xl border-none card-shadow bg-white p-4 flex flex-col items-center justify-center text-center">
            <Bell className="text-destructive mb-1" size={20} />
            <span className="text-lg font-bold text-gray-800">{generalSummary.alertsToday}</span>
            <span className="text-[10px] text-gray-400 font-bold uppercase">Alertas</span>
          </Card>
        </div>

        {/* Child Selector (Horizontal List) */}
        <div className="flex flex-col gap-4">
          <div className="flex justify-between items-center px-1">
            <h3 className="text-sm font-bold text-gray-800 uppercase tracking-widest">Selecione o Pequeno(a) 👶</h3>
            <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded-lg">
              {allChildren.length} Alunos
            </span>
          </div>
          
          <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-2 px-2">
            {allChildren.map((child) => (
              <button
                key={`child-select-${child.id}`}
                onClick={() => setSelectedChildId(child.id)}
                className={`flex-shrink-0 flex flex-col items-center gap-2 p-2 rounded-[32px] transition-all border-2 ${
                  selectedChildId === child.id 
                    ? 'bg-primary/10 border-primary shadow-lg shadow-primary/10 scale-105' 
                    : 'bg-white border-transparent hover:bg-gray-50'
                }`}
              >
                <div className={`w-14 h-14 rounded-2xl overflow-hidden border-2 relative ${
                  selectedChildId === child.id ? 'border-primary' : 'border-gray-100'
                }`}>
                  {child.photoUrl ? (
                    <img src={child.photoUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400">
                      <Baby size={24} />
                    </div>
                  )}
                  {selectedChildId === child.id && (
                    <div className="absolute inset-0 bg-primary/40 flex items-center justify-center backdrop-blur-[1px]">
                      <div className="bg-white text-primary rounded-full p-1 shadow-lg">
                        <Check size={16} strokeWidth={4} />
                      </div>
                    </div>
                  )}
                </div>
                <span className={`text-[10px] font-bold truncate w-16 text-center ${
                  selectedChildId === child.id ? 'text-primary' : 'text-gray-500'
                }`}>
                  {child.name.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Quick Actions - REMOVED AS IT IS NOW IN THE HEADER CARD */}

        {/* Reminders Section */}
        <div className="grid gap-6">
          {/* Block 1: Parents to School */}
          <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 overflow-hidden bg-white">
            <CardHeader className="pb-4 pt-8 px-8">
              <CardTitle className="text-sm font-bold text-gray-800 uppercase tracking-widest flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                Lembretes dos Pais para a Creche
              </CardTitle>
            </CardHeader>
            <CardContent className="px-8 pb-8">
              <div className="grid gap-4">
                {reminders.filter(r => r.type === 'to_school').length > 0 ? (
                  reminders.filter(r => r.type === 'to_school').map(reminder => (
                    <div key={reminder.id} className="p-5 rounded-[32px] bg-gray-50/50 border-2 border-secondary/5 flex flex-col gap-3 relative overflow-hidden">
                      <div className="flex gap-4 items-center">
                        <div className={`w-3 h-3 rounded-full flex-shrink-0 ${reminder.is_read ? 'bg-black' : 'bg-red-500 animate-pulse'}`} />
                        <div className="w-10 h-10 rounded-2xl bg-secondary/10 flex items-center justify-center text-secondary">
                          <MessageSquare size={20} />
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
                            className="h-7 px-3 text-[9px] font-bold text-secondary hover:bg-secondary/5 rounded-full border border-secondary/20"
                            onClick={() => markAsRead(reminder.id)}
                          >
                            Marcar como lido
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] text-gray-400 text-center py-2">Nenhum lembrete dos pais hoje.</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Block 2: School to Parents (Editable by Monitor/Admin) */}
          <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 overflow-hidden bg-white">
            <CardHeader className="pb-4 pt-8 px-8 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-gray-800 uppercase tracking-widest flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary" />
                Avisos para os Pais
              </CardTitle>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-7 px-2 text-[10px] font-bold text-primary hover:bg-primary/5"
                onClick={() => setIsCreatingReminder(true)}
              >
                <PlusCircle size={14} className="mr-1" /> Novo
              </Button>
            </CardHeader>
            <CardContent className="px-8 pb-8">
              <div className="grid gap-4">
                {isCreatingReminder && (
                  <div className="p-5 rounded-[32px] bg-primary/5 border-2 border-dashed border-primary/20 space-y-3">
                    <Input 
                      placeholder="Digite o novo aviso..." 
                      value={newReminderText}
                      onChange={(e) => setNewReminderText(e.target.value)}
                      className="text-xs bg-white border-primary/10 rounded-xl"
                    />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" className="text-xs h-8 font-bold" onClick={() => setIsCreatingReminder(false)}>Cancelar</Button>
                      <Button size="sm" className="text-xs h-8 bg-primary text-white font-bold rounded-xl" onClick={createReminder}>Salvar</Button>
                    </div>
                  </div>
                )}

                {reminders.filter(r => r.type === 'to_parents').map(reminder => (
                  <EditableReminder 
                    key={reminder.id} 
                    reminder={reminder} 
                    onSave={(text) => updateReminder(reminder.id, text)} 
                  />
                ))}
                {reminders.filter(r => r.type === 'to_parents').length === 0 && !isCreatingReminder && (
                  <p className="text-[10px] text-gray-400 text-center py-2">Nenhum aviso da creche hoje.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activities */}
        <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 overflow-hidden bg-white">
          <CardHeader className="pb-4 pt-8 px-8">
            <CardTitle className="text-lg font-bold text-gray-800 flex items-center gap-2">
              <span className="text-2xl">📸</span> Atividades Recentes
            </CardTitle>
          </CardHeader>
          <CardContent className="px-8 pb-8">
            <div className="flex flex-col">
              {activities.length > 0 ? (
                activities.map((activity, index) => (
                  <ActivityItem 
                    key={activity.id || index} 
                    time={activity.time} 
                    title={activity.title} 
                    description={activity.description} 
                    icon={activity.icon} 
                  />
                ))
              ) : (
                <p className="text-center text-gray-400 text-xs py-4">Nenhuma atividade hoje.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EditableReminder({ reminder, onSave }: { reminder: any, onSave: (text: string) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [text, setText] = useState(reminder.text);

  const handleSave = () => {
    onSave(text);
    setIsEditing(false);
  };

  return (
    <div className="p-5 rounded-[32px] bg-gray-50/50 border-2 border-primary/5 flex flex-col gap-3 group relative overflow-hidden">
      <div className="flex gap-4 items-center">
        <div className={`w-3 h-3 rounded-full flex-shrink-0 ${reminder.is_read ? 'bg-black' : 'bg-red-500 animate-pulse'}`} />
        <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
          <Bell size={20} />
        </div>
        <div className="flex-1">
          {isEditing ? (
            <div className="flex gap-2">
              <Input 
                value={text} 
                onChange={(e) => setText(e.target.value)}
                className="text-xs h-9 bg-gray-50 border-primary/20 rounded-xl"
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
