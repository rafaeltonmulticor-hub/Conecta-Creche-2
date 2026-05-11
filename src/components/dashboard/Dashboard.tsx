import { useState, useEffect } from 'react';
import { Utensils, Smile, Thermometer, Moon, Bell, Droplets, Baby, BarChart3, TrendingUp, MessageSquare, Save, Edit2, Calendar as CalendarIcon, MapPin, Clock, Users, ClipboardList, Bath } from 'lucide-react';
import { SummaryCard } from './SummaryCard';
import { ActivityItem } from './ActivityItem';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'motion/react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

import { useNotifications } from '../../hooks/useNotifications';

interface DashboardProps {
  onNavigate?: (tab: string) => void;
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const { user } = useAuth();
  const { createNotification } = useNotifications();
  const childName = user?.childName || 'Pedro';
  const isStaff = user?.role === 'admin' || user?.role === 'monitor';

  const [period, setPeriod] = useState<'diario' | 'semanal' | 'mensal'>('semanal');
  const [reminders, setReminders] = useState<any[]>([]);
  const [editingReminder, setEditingReminder] = useState<string | null>(null);
  const [reminderText, setReminderText] = useState('');
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [allChildren, setAllChildren] = useState<any[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [generalSummary, setGeneralSummary] = useState({
    totalChildren: 0,
    totalActivitiesToday: 0,
    alertsToday: 0
  });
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

  // Standard averages for comparison
  const standardAverages = {
    agua: 7,
    fraldas: 5,
    sono: 2,
    comida: 100
  };

  const calculateHealthScore = () => {
    let score = 10;
    if (todayStats.agua < standardAverages.agua - 1) score -= 1;
    if (todayStats.fraldas < standardAverages.fraldas - 1) score -= 1;
    if (todayStats.sono < standardAverages.sono - 0.5) score -= 2;
    if (todayStats.comida < 80) score -= 2;
    return Math.max(0, score);
  };

  const healthScore = calculateHealthScore();

  useEffect(() => {
    fetchReminders();
    fetchUpcomingEvents();
    if (isStaff) {
      if (user?.schoolId) {
        fetchAllChildren();
      }
    } else {
      fetchChildAndActivities();
      generateAiSummary();
    }
  }, [user, isStaff]);

  const generateAiSummary = async () => {
    if (user?.role !== 'parent' || !user.uid) return;
    
    setIsAiLoading(true);
    try {
      // Fetch the child ID for this parent
      const { data: childData } = await supabase
        .from('children')
        .select('id')
        .contains('parent_uids', [user.uid])
        .limit(1)
        .single();

      if (!childData) {
        setAiSummary(`O dia do(a) ${childName} está apenas começando! Por enquanto, ele(a) está se divertindo e sendo muito bem cuidado(a). ✨`);
        return;
      }

      // Fetch today's activities to summarize
      const today = new Date().toISOString().split('T')[0];
      const { data: entries } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('child_id', childData.id)
        .gte('created_at', today);

      if (!entries || entries.length === 0) {
        setAiSummary(`O dia do(a) ${childName} está apenas começando! Por enquanto, ele(a) está se divertindo e sendo muito bem cuidado(a). ✨`);
        return;
      }

      // Simple rule-based summary for now (can be replaced by real Gemini call later)
      const hasGoodFeeding = entries.some(e => e.feeding?.status === 'tudo' || e.feeding?.status === 'muito');
      const hasNap = entries.some(e => e.sleep);
      const mood = entries.find(e => e.mood)?.mood?.status || 'feliz';

      let summary = `Hoje o(a) ${childName} está tendo um dia maravilhoso! `;
      if (hasGoodFeeding) summary += `Se alimentou super bem e está com muita energia. `;
      if (hasNap) summary += `Teve um soninho revigorante para descansar. `;
      summary += `Ele(a) está se sentindo ${mood} e aproveitando cada momento. `;
      summary += `\n\n"Cada sorriso do seu filho é um raio de sol que ilumina o mundo!" ☀️`;

      setAiSummary(summary);
    } catch (err) {
      // Erro ao gerar resumo de IA
    } finally {
      setIsAiLoading(false);
    }
  };

  const fetchAllChildren = async () => {
    if (!user?.schoolId) {
      return;
    }
    try {
      // 1. Busca crianças da escola
      const { data: childrenData, error } = await supabase
        .from('children')
        .select('*')
        .eq('school_id', user.schoolId);

      if (error) {
        throw error;
      }
      
      if (!childrenData || childrenData.length === 0) {
        setAllChildren([]);
        setGeneralSummary(prev => ({ ...prev, totalChildren: 0 }));
        return;
      }

      // 2. Validação de Orfandade (Filtro Anti-Órfãs)
      const { data: validRels, error: relError } = await supabase
        .from('parent_child_relationships')
        .select('child_id')
        .in('child_id', childrenData.map(c => c.id));
      
      const validChildIds = new Set(validRels?.map(r => r.child_id) || []);
      const finalChildren = [];

      for (const child of childrenData) {
        if (validChildIds.has(child.id)) {
          finalChildren.push({
            id: child.id,
            name: child.name,
            schoolId: child.school_id
          });
        }
      }

      setAllChildren(finalChildren);
      
      // Calcular resumo geral
      const today = new Date().toISOString().split('T')[0];
      const { data: todayEntries } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('school_id', user?.schoolId)
        .gte('created_at', today);

      setGeneralSummary({
        totalChildren: finalChildren.length,
        totalActivitiesToday: todayEntries?.length || 0,
        alertsToday: todayEntries?.filter(e => e.important_alert).length || 0
      });

      if (finalChildren.length > 0 && !selectedChildId) {
        setSelectedChildId(finalChildren[0].id);
      }
    } catch (error) {
      // Ignorar erro
    }
  };

  useEffect(() => {
    if (selectedChildId) {
      fetchChildAndActivities(selectedChildId);
    }
  }, [selectedChildId]);

  const fetchChildAndActivities = async (forcedChildId?: string) => {
    if (!user) return;
    
    try {
      let childId = forcedChildId || '';
      
      if (!childId && user.role === 'parent') {
        // For parents, fetch their child's ID
        const { data: childData } = await supabase
          .from('children')
          .select('id')
          .contains('parent_uids', [user.uid])
          .limit(1)
          .single();
        
        if (childData) {
          childId = childData.id;
        }
      }

      if (childId) {
        // Fetch today's entries for stats
        const today = new Date().toISOString().split('T')[0];
        const { data: todayEntries } = await supabase
          .from('diary_entries')
          .select('*')
          .eq('child_id', childId)
          .gte('created_at', today);

        if (todayEntries) {
          const stats = {
            agua: 0,
            fraldas: 0,
            sono: 0,
            comida: 0,
            banho: 0,
            humor: 'Bem',
            humorIcon: '😊'
          };

          todayEntries.forEach(entry => {
            if (entry.mood && Object.keys(entry.mood).length > 0) {
              stats.humor = entry.mood.status;
              stats.humorIcon = entry.mood.icon;
            }
            if (entry.feeding && Object.keys(entry.feeding).length > 0) {
              if (entry.feeding.status === 'tudo') stats.comida += 33; // Approx
              if (entry.feeding.status === 'muito') stats.comida += 25;
            }
            if (entry.hygiene && Object.keys(entry.hygiene).length > 0) {
              if (entry.hygiene.type === 'Banho') {
                stats.banho += 1;
              } else {
                stats.fraldas += 1;
              }
            }
            if (entry.water && Object.keys(entry.water).length > 0) {
              stats.agua += 1;
            }
            if (entry.sleep && Object.keys(entry.sleep).length > 0) {
              // Calculate duration if possible, or just count
              stats.sono += 1.5; // Default nap duration for stats
            }
          });
          
          setTodayStats(prev => ({ ...prev, ...stats }));
        }

        // Fetch recent activities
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
              time: `${entryDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${entryDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
              title,
              description: desc,
              icon
            };
          });
          setActivities(mappedActivities);
        }
      }
    } catch (error) {
      console.error('Erro ao buscar dados do dashboard:', error);
    }
  };

  const chartData = {
    diario: [
      { name: '08:00', agua: 1, fraldas: 0, sono: 0, comida: 0, saude: 10 },
      { name: '10:00', agua: 2, fraldas: 1, sono: 0, comida: 20, saude: 10 },
      { name: '12:00', agua: 1, fraldas: 1, sono: 0, comida: 100, saude: 10 },
      { name: '14:00', agua: 1, fraldas: 1, sono: 1.5, comida: 0, saude: 9 },
      { name: '16:00', agua: 1, fraldas: 1, sono: 0, comida: 30, saude: 9 },
    ],
    semanal: [
      { name: 'Seg', agua: 5, fraldas: 4, sono: 2, comida: 95, saude: 10 },
      { name: 'Ter', agua: 7, fraldas: 5, sono: 1.5, comida: 100, saude: 9 },
      { name: 'Qua', agua: 6, fraldas: 4, sono: 2.5, comida: 80, saude: 8 },
      { name: 'Qui', agua: 8, fraldas: 6, sono: 2, comida: 100, saude: 10 },
      { name: 'Sex', agua: 5, fraldas: 4, sono: 1.5, comida: 90, saude: 9 },
    ],
    mensal: [
      { name: 'Sem 1', agua: 30, fraldas: 25, sono: 10, comida: 92, saude: 9 },
      { name: 'Sem 2', agua: 35, fraldas: 28, sono: 12, comida: 98, saude: 10 },
      { name: 'Sem 3', agua: 32, fraldas: 24, sono: 9, comida: 85, saude: 8 },
      { name: 'Sem 4', agua: 38, fraldas: 30, sono: 11, comida: 95, saude: 10 },
    ]
  };

  const fetchReminders = async () => {
    try {
      const { data, error } = await supabase
        .from('reminders')
        .select('*')
        .order('type', { ascending: true });
      
      if (error) {
        console.error('Erro ao buscar lembretes:', error);
        setReminders([]);
      } else {
        setReminders(data || []);
      }
    } catch (err) {
      console.error('Erro inesperado ao buscar lembretes:', err);
      setReminders([]);
    }
  };

  const fetchUpcomingEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .gte('date', new Date().toISOString())
      .order('date', { ascending: true })
      .limit(2);
    
    if (!error) {
      setUpcomingEvents(data || []);
    }
  };

  const handleUpdateReminder = async (type: 'to_parents' | 'to_school') => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const existing = reminders.find(r => r.type === type);
      
      if (existing) {
        const { error } = await supabase
          .from('reminders')
          .update({ 
            text: reminderText, 
            updated_at: new Date().toISOString(),
            updated_by: authUser.id 
          })
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('reminders')
          .insert([{ 
            type, 
            text: reminderText, 
            updated_by: authUser.id 
          }]);
        if (error) throw error;
      }

      // Create notifications for the target audience
      if (type === 'to_parents') {
        // Notify all parents
        const { data: parents } = await supabase
          .from('profiles')
          .select('id')
          .eq('role', 'parent');
        
        if (parents) {
          for (const p of parents) {
            await createNotification({
              user_id: p.id,
              title: 'Lembrete da Creche 🎒',
              description: reminderText.substring(0, 50) + (reminderText.length > 50 ? '...' : ''),
              type: 'reminder',
              link: 'dashboard'
            });
          }
        }
      } else {
        // Notify all staff
        const { data: staff } = await supabase
          .from('profiles')
          .select('id')
          .in('role', ['admin', 'monitor']);
        
        if (staff) {
          for (const s of staff) {
            await createNotification({
              user_id: s.id,
              title: 'Lembrete de Responsável 🏫',
              description: `${user?.name}: ${reminderText.substring(0, 40)}${reminderText.length > 40 ? '...' : ''}`,
              type: 'reminder',
              link: 'dashboard'
            });
          }
        }
      }

      toast.success('Lembrete atualizado!');
      setEditingReminder(null);
      fetchReminders();
    } catch (error: any) {
      toast.error('Erro ao atualizar lembrete');
    }
  };

  const getReminder = (type: 'to_parents' | 'to_school') => {
    return reminders.find(r => r.type === type);
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleString('pt-BR', { 
      day: '2-digit', 
      month: '2-digit', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  return (
    <div className="flex flex-col px-4 sm:px-6 py-4 pb-32">
      <div className="flex flex-col gap-8">
        {/* Welcome Message */}
      <div className="flex justify-between items-start">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-1"
        >
          <h2 className="text-2xl font-bold text-gray-800">
            {user?.role === 'admin' || user?.role === 'monitor' ? 'Painel Administrativo 🛡️' : `O dia do(a) ${childName} 🌈`}
          </h2>
          <p className="text-sm text-gray-500">
            {user?.role === 'admin' || user?.role === 'monitor' ? 'Visão geral de todo(a)s o(a)s pequeno(a)s' : 'Acompanhe as aventuras de hoje!'}
          </p>
        </motion.div>
      </div>

      {/* Staff General Summary & Child Selector */}
      {isStaff && (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-3 gap-4">
            <Card className="rounded-3xl border-none card-shadow bg-white p-4 flex flex-col items-center justify-center text-center">
              <Users className="text-primary mb-1" size={20} />
              <span className="text-lg font-bold text-gray-800">{generalSummary.totalChildren}</span>
              <span className="text-[10px] text-gray-400 font-bold uppercase">Pequeno(a)s</span>
            </Card>
            <Card className="rounded-3xl border-none card-shadow bg-white p-4 flex flex-col items-center justify-center text-center">
              <ClipboardList className="text-secondary mb-1" size={20} />
              <span className="text-lg font-bold text-gray-800">{generalSummary.totalActivitiesToday}</span>
              <span className="text-[10px] text-gray-400 font-bold uppercase">Atividades</span>
            </Card>
            <Card className="rounded-3xl border-none card-shadow bg-white p-4 flex flex-col items-center justify-center text-center">
              <Bell className="text-destructive mb-1" size={20} />
              <span className="text-lg font-bold text-gray-800">{generalSummary.alertsToday}</span>
              <span className="text-[10px] text-gray-400 font-bold uppercase">Alertas</span>
            </Card>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-[28px] p-4 card-shadow border-2 border-primary/5 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Baby size={20} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Visualizando dados de:</p>
                <p className="text-sm font-bold text-gray-800">
                  {allChildren.length > 0 
                    ? (allChildren.find(c => c.id === selectedChildId)?.name || 'Selecionar...') 
                    : 'Nenhum(a) pequeno(a) encontrado(a)'}
                </p>
              </div>
            </div>
            <select 
              value={selectedChildId || ''}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="bg-gray-50 border-none rounded-xl px-4 py-2 text-xs font-bold outline-none cursor-pointer hover:bg-gray-100 transition-all appearance-none pr-10 relative min-w-[140px]"
              style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0/0 24 24\' fill=\'none\' stroke=\'%23FF6B6B\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpolyline points=\'6 9 12 15 18 9\'%3E%3C/polyline%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', backgroundSize: '16px' }}
            >
              <option value="" disabled>{allChildren.length > 0 ? 'Selecione...' : 'Sem pequeno(a)s'}</option>
              {allChildren.map((child, idx) => (
                <option key={`child-opt-${child.id}-${idx}`} value={child.id}>{child.name}</option>
              ))}
            </select>
          </motion.div>
        </div>
      )}

      {/* Status Summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <SummaryCard 
          icon={Utensils} 
          label="Barriguinha" 
          value={`${todayStats.comida}% Cheia! 😋`} 
          status={todayStats.comida >= 80 ? 'ok' : 'attention'} 
          colorClass="bg-[#FF6B6B]/15 text-[#FF6B6B] border-[#FF6B6B]/20"
        />
        <SummaryCard 
          icon={Smile} 
          label="Sentimento" 
          value={todayStats.humorIcon ? `${todayStats.humorIcon} ${todayStats.humor}` : todayStats.humor} 
          status="ok" 
          colorClass="bg-[#FFD93D]/15 text-[#B58900] border-[#FFD93D]/20"
        />
        <SummaryCard 
          icon={Baby} 
          label="Fraldas" 
          value={`${todayStats.fraldas} trocas 👶`} 
          status={todayStats.fraldas >= standardAverages.fraldas - 1 ? 'ok' : 'attention'} 
          colorClass="bg-[#4ECDC4]/15 text-[#2A9D8F] border-[#4ECDC4]/20"
        />
        <SummaryCard 
          icon={Droplets} 
          label="Água" 
          value={`${todayStats.agua} vezes 💧`} 
          status={todayStats.agua >= standardAverages.agua - 1 ? 'ok' : 'attention'} 
          colorClass="bg-[#45B7D1]/15 text-[#0077B6] border-[#45B7D1]/20"
        />
        <SummaryCard 
          icon={Moon} 
          label="Descanso" 
          value={`${todayStats.sono}h 💤`} 
          status={todayStats.sono >= standardAverages.sono - 0.5 ? 'ok' : 'attention'} 
          colorClass="bg-[#A78BFA]/15 text-[#6D28D9] border-[#A78BFA]/20"
        />
        <SummaryCard 
          icon={Bath} 
          label="Banho" 
          value={todayStats.banho > 0 ? `${todayStats.banho} banho(s) ✨` : 'Não tomou'} 
          status={todayStats.banho > 0 ? 'ok' : 'attention'} 
          colorClass="bg-blue-500/15 text-blue-600 border-blue-200"
        />
      </div>

      {/* AI Summary for Parents */}
      {!isStaff && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="my-2"
        >
          <Card className="rounded-[40px] border-none bg-gradient-to-br from-secondary/10 to-primary/10 card-shadow overflow-hidden">
            <CardHeader className="pb-2 pt-6 px-8 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                <span className="text-xl">✨</span> Resumo do Dia
              </CardTitle>
              <Badge variant="secondary" className="bg-white/50 text-[9px] uppercase font-bold">Inteligência Artificial</Badge>
            </CardHeader>
            <CardContent className="px-8 pb-6">
              {isAiLoading ? (
                <div className="flex items-center gap-3 py-4">
                  <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-gray-400 font-medium">Gerando resumo carinhoso...</p>
                </div>
              ) : (
                <p className="text-sm text-gray-700 leading-relaxed italic">
                  {aiSummary}
                </p>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Upcoming Events Section */}
      {upcomingEvents.length > 0 && (
        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-bold text-gray-800 uppercase tracking-widest px-2 flex items-center gap-2">
            <CalendarIcon size={16} className="text-primary" />
            Próximos Eventos
          </h3>
          <div className="grid grid-cols-1 gap-4">
            {upcomingEvents.map((event, idx) => (
              <Card key={`dash-event-${event.id || idx}`} className="rounded-[32px] border-none card-shadow overflow-hidden bg-white">
                <div className="h-1 bg-primary w-full" />
                <CardContent className="p-5 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 flex flex-col items-center justify-center text-primary">
                      <span className="text-[10px] font-bold uppercase">{new Date(event.date).toLocaleDateString('pt-BR', { month: 'short' })}</span>
                      <span className="text-lg font-bold leading-none">{new Date(event.date).getDate()}</span>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-gray-800">{event.title}</h4>
                      <div className="flex items-center gap-3 mt-1">
                        <div className="flex items-center gap-1 text-[10px] text-gray-400">
                          <Clock size={12} />
                          <span>{new Date(event.date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        {event.location && (
                          <div className="flex items-center gap-1 text-[10px] text-gray-400">
                            <MapPin size={12} />
                            <span>{event.location}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="rounded-full text-primary">
                    <Bell size={18} />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Reminders Section */}
      <div className="flex flex-col gap-6">
        {/* Reminder for Parents (from School) */}
        <div className="space-y-2">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 rounded-[32px] bg-primary/10 border-2 border-primary/20 flex gap-5 items-center card-shadow relative group"
          >
            <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center text-primary">
              <Bell size={28} strokeWidth={2.5} />
            </div>
            <div className="flex-1">
              <div className="flex justify-between items-start">
                <h3 className="text-sm font-bold text-primary">Lembrete para o(a)s Responsáveis 🎒</h3>
                {isStaff && editingReminder !== 'to_parents' && (
                  <button 
                    onClick={() => {
                      setEditingReminder('to_parents');
                      setReminderText(getReminder('to_parents')?.text || '');
                    }}
                    className="p-2 hover:bg-primary/10 rounded-lg text-primary transition-colors"
                  >
                    <Edit2 size={16} />
                  </button>
                )}
              </div>
              
              {editingReminder === 'to_parents' ? (
                <div className="mt-2 space-y-2">
                  <Input 
                    value={reminderText}
                    onChange={(e) => setReminderText(e.target.value)}
                    className="bg-white border-primary/20 text-xs"
                    placeholder="Digite o lembrete..."
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleUpdateReminder('to_parents')} className="bg-primary text-white text-[10px] h-8">
                      <Save size={14} className="mr-1" /> Salvar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingReminder(null)} className="text-[10px] h-8">
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-600 leading-relaxed mt-1">
                  {getReminder('to_parents')?.text || 'Nenhum lembrete no momento.'}
                </p>
              )}
            </div>
          </motion.div>
          {getReminder('to_parents')?.updated_at && (
            <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest ml-6">
              Última atualização: {formatDate(getReminder('to_parents').updated_at)}
            </p>
          )}
        </div>

        {/* Reminder for School (from Parents) */}
        <div className="space-y-2">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 rounded-[32px] bg-primary/10 border-2 border-primary/20 flex gap-5 items-center card-shadow relative"
          >
            <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center text-primary">
              <MessageSquare size={28} strokeWidth={2.5} />
            </div>
            <div className="flex-1">
              <div className="flex justify-between items-start">
                <h3 className="text-sm font-bold text-primary">Lembrete para a Creche 🏫</h3>
                {!isStaff && editingReminder !== 'to_school' && (
                  <button 
                    onClick={() => {
                      setEditingReminder('to_school');
                      setReminderText(getReminder('to_school')?.text || '');
                    }}
                    className="p-2 hover:bg-primary/10 rounded-lg text-primary transition-colors"
                  >
                    <Edit2 size={16} />
                  </button>
                )}
              </div>

              {editingReminder === 'to_school' ? (
                <div className="mt-2 space-y-2">
                  <Input 
                    value={reminderText}
                    onChange={(e) => setReminderText(e.target.value)}
                    className="bg-white border-primary/20 text-xs"
                    placeholder="Digite o lembrete..."
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleUpdateReminder('to_school')} className="bg-primary text-white text-[10px] h-8">
                      <Save size={14} className="mr-1" /> Salvar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingReminder(null)} className="text-[10px] h-8">
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-600 leading-relaxed mt-1">
                  {getReminder('to_school')?.text || 'Nenhum lembrete no momento.'}
                </p>
              )}
            </div>
          </motion.div>
          {getReminder('to_school')?.updated_at && (
            <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest ml-6">
              Última atualização: {formatDate(getReminder('to_school').updated_at)}
            </p>
          )}
        </div>
      </div>

      {/* Recent Activities */}
      <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 overflow-hidden bg-white">
        <CardHeader className="pb-4 pt-8 px-8">
          <CardTitle className="text-lg font-bold text-gray-800 flex items-center gap-2">
            <span className="text-2xl">📸</span> Linha do Tempo
          </CardTitle>
        </CardHeader>
        <CardContent className="px-8 pb-8">
          <div className="flex flex-col">
            {activities.map((activity, index) => (
              <ActivityItem 
                key={`dash-activity-${activity.id || index}`} 
                time={activity.time} 
                title={activity.title} 
                description={activity.description} 
                icon={activity.icon} 
              />
            ))}
          </div>
          <Button 
            onClick={() => onNavigate?.('diary')}
            className="w-full py-6 rounded-2xl bg-secondary hover:bg-secondary/90 text-white font-bold text-sm shadow-lg shadow-secondary/20 mt-4"
          >
            Ver Diário Completo 📖
          </Button>
        </CardContent>
      </Card>

      {/* Analytics Section - MOVED TO BOTTOM */}
      <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 overflow-hidden bg-white">
        <CardHeader className="pb-2 pt-8 px-8 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg font-bold text-gray-800 flex items-center gap-2">
              <BarChart3 className="text-primary" size={24} />
              Análise de Rotina
            </CardTitle>
            <p className="text-xs text-gray-400">Comparativo de todas as atividades</p>
          </div>
          <div className="flex bg-gray-100 p-1 rounded-xl">
            {(['diario', 'semanal', 'mensal'] as const).map((p) => (
              <button
                key={`period-tab-${p}`}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all ${period === p ? 'bg-white text-primary shadow-sm' : 'text-gray-400'}`}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-8">
          <div className="h-80 w-full min-h-[320px] min-w-0">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={chartData[period]}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 'bold', fill: '#9ca3af' }}
                />
                <YAxis hide />
                <Tooltip 
                  contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)' }}
                  cursor={{ fill: '#f9fafb', radius: 10 }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', paddingTop: '20px' }} />
                <Bar dataKey="agua" fill="#45B7D1" radius={[4, 4, 0, 0]} name="Água" />
                <Bar dataKey="fraldas" fill="#4ECDC4" radius={[4, 4, 0, 0]} name="Fraldas" />
                <Bar dataKey="sono" fill="#A78BFA" radius={[4, 4, 0, 0]} name="Sono (h)" />
                <Bar dataKey="comida" fill="#FF6B6B" radius={[4, 4, 0, 0]} name="Comida (%)" />
                <Bar dataKey="saude" fill="#F472B6" radius={[4, 4, 0, 0]} name="Saúde" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
