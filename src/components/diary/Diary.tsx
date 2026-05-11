import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Utensils, Moon, Smile, Bath, Camera, Plus, Save, Droplets, Baby, ChevronRight, Search, X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { Child, DiaryEntry } from '../../types';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNotifications } from '../../hooks/useNotifications';

const MOODS = [
  { status: 'Alegre', icon: '😊' },
  { status: 'Triste', icon: '😢' },
  { status: 'Calmo', icon: '😌' },
  { status: 'Agitado', icon: '🌀' },
  { status: 'Animado', icon: '🤩' },
  { status: 'Cansado', icon: '😴' },
  { status: 'Irritado', icon: '😠' },
  { status: 'Nervoso', icon: '😰' },
  { status: 'Ansioso', icon: '😟' },
  { status: 'Assustado', icon: '😨' },
  { status: 'Choroso', icon: '😭' },
  { status: 'Carinhoso', icon: '🥰' },
  { status: 'Afetuoso', icon: '🫂' },
  { status: 'Independente', icon: '🚶' },
  { status: 'Apegado', icon: '🤱' },
  { status: 'Sociável', icon: '🤝' },
  { status: 'Tímido', icon: '🫣' },
  { status: 'Retraído', icon: '😶' },
  { status: 'Colaborativo', icon: '🤝' },
  { status: 'Desobediente', icon: '😤' }
];

export function Diary({ initialChildId, onClearInitialChild }: { initialChildId?: string | null, onClearInitialChild?: () => void }) {
  const { user } = useAuth();
  const { createNotification } = useNotifications();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedChild, setSelectedChild] = useState<Child | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [loadingChildren, setLoadingChildren] = useState(false);
  const [diaryEntries, setDiaryEntries] = useState<any[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const isStaff = user?.role === 'admin' || user?.role === 'monitor';

  useEffect(() => {
    if (initialChildId && children.length > 0) {
      const child = children.find(c => c.id === initialChildId);
      if (child) {
        setSelectedChild(child);
        if (onClearInitialChild) onClearInitialChild();
      }
    }
  }, [initialChildId, children]);

  useEffect(() => {
    if (isStaff) {
      fetchChildren();
    } else {
      if (user) fetchDiaryEntries();
    }
  }, [isStaff, user, selectedDate]);

  const fetchDiaryEntries = async () => {
    if (!user || !selectedChild) return;
    setLoadingEntries(true);
    try {
      const { data, error } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('child_id', selectedChild.id)
        .eq('date', selectedDate);

      if (error) throw error;
      setDiaryEntries(data || []);
    } catch (err) {
      console.error('Error fetching diary entries:', err);
      toast.error('Erro ao carregar diário');
    } finally {
      setLoadingEntries(false);
    }
  };

  const fetchChildren = async () => {
    setLoadingChildren(true);
    try {
      let query = supabase.from('children').select('*');
      
      if (isStaff) {
        query = query.eq('school_id', user?.schoolId);
      } else {
        query = query.contains('parent_uids', [user?.uid]);
      }

      const { data, error } = await supabase
        .from('children')
        .select('*')
        .eq('school_id', user?.schoolId)
        .not('parent_uids', 'is', null)
        .not('parent_uids', 'eq', '{}'); // Filter out children with empty parent_uids array
      
      let filteredData = data;
      if (!isStaff) {
        filteredData = data?.filter(c => c.parent_uids?.includes(user?.uid));
      }

      if (error) throw error;
      
      const mappedChildren = filteredData?.map(c => ({
        id: c.id,
        name: c.name,
        birthDate: c.birth_date,
        schoolId: c.school_id,
        classId: c.class_id || 'Maternal I',
        photoUrl: c.photo_url,
        allergies: c.allergies,
        authorizedPickups: c.authorized_pickups || [],
        parentUids: c.parent_uids || [],
        bloodType: c.blood_type || '',
        lastUpdated: c.created_at
      })) || [];

      setChildren(mappedChildren);
      
      if (mappedChildren.length > 0 && !selectedChild) {
        setSelectedChild(mappedChildren[0]);
      }
    } catch (err) {
      console.error('Diary: Error in fetchChildren:', err);
      toast.error('Erro ao carregar lista de crianças');
    } finally {
      setLoadingChildren(false);
    }
  };

  return (
    <div className="flex flex-col px-6 py-4 pb-32">
      <div className="flex flex-col gap-6">
        {isStaff && (
        <div className="flex flex-col gap-4">
          <div className="flex justify-between items-center px-1">
            <h3 className="text-sm font-bold text-gray-800 uppercase tracking-widest">Selecione o Pequeno(a) 👶</h3>
            <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded-lg">
              {children.length} Alunos
            </span>
          </div>
          
          <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-2 px-2">
            {loadingChildren ? (
              Array(4).fill(0).map((_, i) => (
                <div key={`skeleton-${i}`} className="flex-shrink-0 w-20 h-24 bg-gray-100 animate-pulse rounded-3xl" />
              ))
            ) : (
              children.map((child) => (
                <button
                  key={`child-select-${child.id}`}
                  onClick={() => setSelectedChild(child)}
                  className={`flex-shrink-0 flex flex-col items-center gap-2 p-2 rounded-[32px] transition-all border-2 ${
                    selectedChild?.id === child.id 
                      ? 'bg-primary/10 border-primary shadow-lg shadow-primary/10 scale-105' 
                      : 'bg-white border-transparent hover:bg-gray-50'
                  }`}
                >
                  <div className={`w-14 h-14 rounded-2xl overflow-hidden border-2 relative ${
                    selectedChild?.id === child.id ? 'border-primary' : 'border-gray-100'
                  }`}>
                    {child.photoUrl ? (
                      <img src={child.photoUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400">
                        <Baby size={24} />
                      </div>
                    )}
                    {selectedChild?.id === child.id && (
                      <div className="absolute inset-0 bg-primary/40 flex items-center justify-center backdrop-blur-[1px]">
                        <div className="bg-white text-primary rounded-full p-1 shadow-lg">
                          <Check size={16} strokeWidth={4} />
                        </div>
                      </div>
                    )}
                  </div>
                  <span className={`text-[10px] font-bold truncate w-16 text-center ${
                    selectedChild?.id === child.id ? 'text-primary' : 'text-gray-500'
                  }`}>
                    {child.name.split(' ')[0]}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {!isStaff ? (
        <>
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-800">Diário do(a) Pequeno(a) 📝</h2>
            <input 
              type="date" 
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-xs font-bold bg-white border-2 border-primary/10 rounded-2xl px-4 py-2 outline-none focus:ring-4 focus:ring-primary/10 transition-all"
            />
          </div>
          
          <Tabs defaultValue="feeding" className="w-full">
            <TabsList className="grid grid-cols-4 gap-2 bg-transparent h-auto p-0 mb-8">
              <TabsTrigger 
                value="feeding" 
                className="rounded-2xl py-4 data-[state=active]:bg-[#FF6B6B] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[#FF6B6B]/20 transition-all border-2 border-transparent data-[state=active]:border-white/20 bg-white text-gray-400 font-bold text-xs flex flex-col gap-1"
              >
                <Utensils size={18} />
              </TabsTrigger>
              <TabsTrigger 
                value="hygiene" 
                className="rounded-2xl py-4 data-[state=active]:bg-[#4ECDC4] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[#4ECDC4]/20 transition-all border-2 border-transparent data-[state=active]:border-white/20 bg-white text-gray-400 font-bold text-xs flex flex-col gap-1"
              >
                <Bath size={18} />
              </TabsTrigger>
              <TabsTrigger 
                value="sleep" 
                className="rounded-2xl py-4 data-[state=active]:bg-[#A78BFA] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[#A78BFA]/20 transition-all border-2 border-transparent data-[state=active]:border-white/20 bg-white text-gray-400 font-bold text-xs flex flex-col gap-1"
              >
                <Moon size={18} />
              </TabsTrigger>
              <TabsTrigger 
                value="photos" 
                className="rounded-2xl py-4 data-[state=active]:bg-[#FFD93D] data-[state=active]:text-[#4A4A4A] data-[state=active]:shadow-lg data-[state=active]:shadow-[#FFD93D]/20 transition-all border-2 border-transparent data-[state=active]:border-white/20 bg-white text-gray-400 font-bold text-xs flex flex-col gap-1"
              >
                <Camera size={18} />
              </TabsTrigger>
            </TabsList>

            <TabsContent value="feeding" className="mt-0">
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="flex flex-col gap-4"
              >
                {loadingEntries ? (
                  <div className="py-12 flex justify-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : diaryEntries.filter(e => e.category === 'feeding').length > 0 ? (
                  diaryEntries
                    .filter(e => e.category === 'feeding')
                    .map((e, i) => (
                      <MealCard 
                        key={`meal-${e.id || i}`}
                        title={`${e.feeding?.meal || 'Refeição'} 🍎`} 
                        time={format(new Date(e.timestamp), 'HH:mm')} 
                        status={`Comeu ${e.feeding?.status || 'tudo'}`} 
                        description={e.feeding?.description} 
                      />
                    ))
                ) : (
                  <div className="py-12 text-center text-gray-400 bg-white rounded-3xl card-shadow border-2 border-dashed border-gray-100">
                    <Utensils className="mx-auto mb-2 opacity-20" size={32} />
                    <p className="text-xs font-medium">Nenhum registro de alimentação hoje.</p>
                  </div>
                )}
              </motion.div>
            </TabsContent>

            <TabsContent value="hygiene" className="mt-0">
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="flex flex-col gap-4"
              >
                {loadingEntries ? (
                  <div className="py-12 flex justify-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : diaryEntries.filter(e => e.category === 'hygiene' || e.category === 'bath').length > 0 ? (
                  diaryEntries
                    .filter(e => e.category === 'hygiene' || e.category === 'bath')
                    .map((e, i) => (
                      <HygieneCard 
                        key={`hygiene-${e.id || i}`}
                        title={e.category === 'bath' ? 'Banho 🧼' : 'Troca de Fralda 👶'} 
                        time={format(new Date(e.timestamp), 'HH:mm')} 
                        status={e.category === 'bath' ? 'Realizado' : e.hygiene?.status || 'Xixi'} 
                      />
                    ))
                ) : (
                  <div className="py-12 text-center text-gray-400 bg-white rounded-3xl card-shadow border-2 border-dashed border-gray-100">
                    <Bath className="mx-auto mb-2 opacity-20" size={32} />
                    <p className="text-xs font-medium">Nenhum registro de higiene hoje.</p>
                  </div>
                )}
              </motion.div>
            </TabsContent>

            <TabsContent value="sleep" className="mt-0">
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="flex flex-col gap-4"
              >
                {loadingEntries ? (
                  <div className="py-12 flex justify-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : diaryEntries.filter(e => e.category === 'sleep').length > 0 ? (
                  diaryEntries
                    .filter(e => e.category === 'sleep')
                    .map((e, i) => (
                      <Card key={`sleep-${e.id || i}`} className="rounded-[40px] border-none card-shadow bg-white overflow-hidden">
                        <CardContent className="p-8 flex items-center gap-6">
                          <div className="w-16 h-16 rounded-3xl bg-[#A78BFA]/10 flex items-center justify-center text-[#A78BFA]">
                            <Moon size={32} strokeWidth={2.5} />
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Registro de Sono</p>
                            <h3 className="text-lg font-bold text-gray-800">
                              {e.sleep?.start} às {e.sleep?.end}
                            </h3>
                            <p className="text-xs text-gray-500 mt-1">{e.sleep?.notes || 'O pequeno descansou bem.'}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                ) : (
                  <div className="py-12 text-center text-gray-400 bg-white rounded-3xl card-shadow border-2 border-dashed border-gray-100">
                    <Moon className="mx-auto mb-2 opacity-20" size={32} />
                    <p className="text-xs font-medium">Nenhum registro de sono hoje.</p>
                  </div>
                )}
              </motion.div>
            </TabsContent>

            <TabsContent value="photos" className="mt-0">
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="grid grid-cols-2 gap-5"
              >
                {loadingEntries ? (
                  <div className="col-span-2 py-12 flex justify-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : diaryEntries.filter(e => e.photo_url).length > 0 ? (
                  diaryEntries
                    .filter(e => e.photo_url)
                    .map((e, i) => (
                      <PhotoCard key={`photo-${e.id || i}`} url={e.photo_url} caption={e.text || 'Registro do dia'} />
                    ))
                ) : (
                  <div className="col-span-2 py-12 text-center text-gray-400 bg-white rounded-3xl card-shadow border-2 border-dashed border-gray-100">
                    <Camera className="mx-auto mb-2 opacity-20" size={32} />
                    <p className="text-xs font-medium">Nenhuma foto registrada hoje.</p>
                  </div>
                )}
              </motion.div>
            </TabsContent>
          </Tabs>
        </>
      ) : (
        <AnimatePresence mode="wait">
          {!selectedChild ? (
            <motion.div
              key="selection"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center py-20 px-6 text-center bg-white/50 rounded-[40px] border-2 border-dashed border-gray-200"
            >
              <div className="w-20 h-20 rounded-full bg-primary/5 flex items-center justify-center text-primary/30 mb-4">
                <Plus size={64} />
              </div>
              <h3 className="text-lg font-bold text-gray-800">Pronto para começar?</h3>
              <p className="text-sm text-gray-500 max-w-[240px] mt-2">
                Selecione o(a) pequeno(a) no menu acima para registrar as atividades de hoje.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="staff-view"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <DiaryStaffView 
                date={selectedDate} 
                onDateChange={setSelectedDate} 
                child={selectedChild} 
                onBack={() => setSelectedChild(null)} 
              />
            </motion.div>
          )}
        </AnimatePresence>
      )}
      </div>
    </div>
  );
}

// ChildSelectionView removed as it's integrated into the top selector

function DiaryStaffView({ date, onDateChange, child, onBack }: any) {
  const { user: authUser } = useAuth();
  const { createNotification } = useNotifications();
  const [category, setCategory] = useState('feeding');
  const [loading, setLoading] = useState(false);
  const [mealStatus, setMealStatus] = useState('tudo');
  const [hygieneStatus, setHygieneStatus] = useState('xixi');
  const [hygieneType, setHygieneType] = useState('Fralda');
  const [mealType, setMealType] = useState('');
  const [mealDescription, setMealDescription] = useState('');
  const [bathTime, setBathTime] = useState(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
  const [sleepStart, setSleepStart] = useState('13:00');
  const [sleepEnd, setSleepEnd] = useState('14:30');
  const [sleepNotes, setSleepNotes] = useState('');
  const [waterAmount, setWaterAmount] = useState('');
  const [absenceReason, setAbsenceReason] = useState('');
  const [selectedMood, setSelectedMood] = useState(MOODS[0]);
  const [isImportantAlert, setIsImportantAlert] = useState(false);

  const handleSave = async () => {
    setLoading(true);
    try {
      if (!authUser) throw new Error('Usuário não autenticado');

      const entry: any = {
        child_id: child.id,
        date: date,
        teacher_id: authUser?.uid,
        school_id: authUser?.schoolId,
        important_alert: isImportantAlert,
        category: category
      };

      if (category === 'feeding') {
        entry.feeding = {
          type: mealType,
          description: mealDescription,
          status: mealStatus
        };
      } else if (category === 'hygiene') {
        entry.hygiene = {
          type: 'Fralda',
          status: hygieneStatus
        };
      } else if (category === 'bath') {
        entry.hygiene = {
          type: 'Banho',
          status: 'realizado',
          time: bathTime
        };
      } else if (category === 'mood') {
        entry.mood = {
          status: selectedMood.status,
          icon: selectedMood.icon
        };
      } else if (category === 'water') {
        entry.water = {
          amount: waterAmount || '1 copo',
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        };
      } else if (category === 'sleep') {
        entry.sleep = {
          start: sleepStart,
          end: sleepEnd,
          notes: sleepNotes
        };
      } else if (category === 'absence') {
        entry.absence = {
          reason: absenceReason || 'Não informado',
          timestamp: new Date().toISOString()
        };
      }

      const { error } = await supabase
        .from('diary_entries')
        .insert([entry]);

      if (error) throw error;

      // Notify the parent
      await createNotification({
        user_id: child.id, // child.id is the parent's profile id in this implementation
        title: isImportantAlert ? '⚠️ ALERTA IMPORTANTE' : 'Nova Atividade no Diário 📝',
        description: isImportantAlert 
          ? `Atenção: Um alerta importante foi registrado para ${child.name}. Verifique o diário.`
          : `Uma nova atividade de ${
              category === 'feeding' ? 'alimentação' : 
              category === 'hygiene' ? 'higiene' : 
              category === 'bath' ? 'banho' :
              category === 'sleep' ? 'sono' : 'rotina'
            } foi registrada para ${child.name}.`,
        type: isImportantAlert ? 'alert' : 'diary',
        link: 'diary'
      });

      toast.success(isImportantAlert ? 'Alerta registrado com sucesso! ⚠️' : 'Atividade registrada com sucesso! ✨', {
        description: `${child.name} - ${category === 'feeding' ? 'Alimentação' : category === 'hygiene' ? 'Higiene' : category === 'bath' ? 'Banho' : category === 'sleep' ? 'Sono' : 'Rotina'}`,
        duration: 4000,
      });
      if (isImportantAlert) setIsImportantAlert(false);
      
      // Reset some fields after success
      setMealType('');
      setMealDescription('');
      setSleepNotes('');
      setWaterAmount('');
      setAbsenceReason('');
    } catch (error: any) {
      console.error('Error saving diary entry:', error);
      toast.error('Erro ao salvar no diário');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col px-4 sm:px-6 py-4 pb-32">
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onBack} className="rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold text-[10px] px-3">
            <ChevronRight className="rotate-180 mr-1" size={14} />
            Trocar
          </Button>
          <h2 className="text-xl font-bold text-gray-800">Lançar ✍️</h2>
        </div>
        <input 
          type="date" 
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className="text-xs font-bold bg-white border-2 border-primary/10 rounded-2xl px-4 py-2 outline-none"
        />
      </div>

      <div className="p-4 sm:p-6 bg-white rounded-[40px] card-shadow border-4 border-primary/5">
        <div className="grid grid-cols-4 gap-3 sm:gap-4 mb-8">
          <CategoryBtn active={category === 'feeding'} onClick={() => setCategory('feeding')} icon={Utensils} color="bg-[#FF6B6B]" label="Comida" />
          <CategoryBtn active={category === 'hygiene'} onClick={() => setCategory('hygiene')} icon={Baby} color="bg-[#4ECDC4]" label="Troca" />
          <CategoryBtn active={category === 'bath'} onClick={() => setCategory('bath')} icon={Bath} color="bg-blue-500" label="Banho" />
          <CategoryBtn active={category === 'mood'} onClick={() => setCategory('mood')} icon={Smile} color="bg-[#FFD93D]" label="Humor" />
          <CategoryBtn active={category === 'water'} onClick={() => setCategory('water')} icon={Droplets} color="bg-[#45B7D1]" label="Água" />
          <CategoryBtn active={category === 'sleep'} onClick={() => setCategory('sleep')} icon={Moon} color="bg-[#A78BFA]" label="Sono" />
          <CategoryBtn active={category === 'absence'} onClick={() => setCategory('absence')} icon={X} color="bg-destructive" label="Falta" />
        </div>

        <div className="space-y-6">
          {category === 'mood' && (
            <div className="space-y-4">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Como o(a) pequeno(a) está se sentindo?</label>
              <div className="grid grid-cols-4 gap-2">
                {MOODS.map((mood) => (
                  <button
                    key={`mood-btn-${mood.status}`}
                    onClick={() => setSelectedMood(mood)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition-all ${selectedMood.status === mood.status ? 'bg-[#FFD93D]/20 border-[#FFD93D] scale-105' : 'bg-gray-50 border-transparent text-gray-400'}`}
                  >
                    <span className="text-xl">{mood.icon}</span>
                    <span className="text-[8px] font-bold uppercase truncate w-full text-center">{mood.status}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {category === 'feeding' && (
            <div className="space-y-4">
              <InputGroup 
                label="Refeição" 
                placeholder="Ex: Almoço" 
                value={mealType}
                onChange={(e: any) => setMealType(e.target.value)}
              />
              <InputGroup 
                label="O que comeu?" 
                placeholder="Ex: Arroz, feijão e frango" 
                value={mealDescription}
                onChange={(e: any) => setMealDescription(e.target.value)}
              />
              <div className="grid grid-cols-3 gap-2">
                <button 
                  onClick={() => setMealStatus('tudo')}
                  className={`py-3 rounded-xl text-[10px] font-bold border-2 transition-all ${mealStatus === 'tudo' ? 'bg-blue-500/20 text-blue-600 border-blue-200' : 'bg-gray-50 text-gray-400 border-transparent'}`}
                >
                  Comeu tudo
                </button>
                <button 
                  onClick={() => setMealStatus('pouco')}
                  className={`py-3 rounded-xl text-[10px] font-bold border-2 transition-all ${mealStatus === 'pouco' ? 'bg-accent/20 text-accent-foreground border-accent/20' : 'bg-gray-50 text-gray-400 border-transparent'}`}
                >
                  Comeu pouco
                </button>
                <button 
                  onClick={() => setMealStatus('nada')}
                  className={`py-3 rounded-xl text-[10px] font-bold border-2 transition-all ${mealStatus === 'nada' ? 'bg-destructive/10 text-destructive border-destructive/20' : 'bg-gray-50 text-gray-400 border-transparent'}`}
                >
                  Não comeu
                </button>
              </div>
            </div>
          )}

          {category === 'hygiene' && (
            <div className="space-y-4">
              <InputGroup label="Tipo de Troca" value={hygieneType} readOnly />
              <div className="grid grid-cols-3 gap-2">
                <button 
                  onClick={() => setHygieneStatus('xixi')}
                  className={`py-3 rounded-xl text-[10px] font-bold border-2 transition-all ${hygieneStatus === 'xixi' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-gray-50 text-gray-400 border-transparent'}`}
                >
                  Xixi
                </button>
                <button 
                  onClick={() => setHygieneStatus('coco')}
                  className={`py-3 rounded-xl text-[10px] font-bold border-2 transition-all ${hygieneStatus === 'coco' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-gray-50 text-gray-400 border-transparent'}`}
                >
                  Cocô
                </button>
                <button 
                  onClick={() => setHygieneStatus('ambos')}
                  className={`py-3 rounded-xl text-[10px] font-bold border-2 transition-all ${hygieneStatus === 'ambos' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-gray-50 text-gray-400 border-transparent'}`}
                >
                  Ambos
                </button>
              </div>
            </div>
          )}

          {category === 'bath' && (
            <div className="space-y-4">
              <InputGroup 
                label="Horário do Banho" 
                type="time" 
                value={bathTime}
                onChange={(e: any) => setBathTime(e.target.value)}
              />
              <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 text-center">
                <p className="text-xs font-bold text-blue-600">Registro de Banho 🧼</p>
                <p className="text-[10px] text-gray-500 mt-1">O(a) pequeno(a) tomou banho e está limpinho(a)!</p>
              </div>
            </div>
          )}

          {category === 'water' && (
            <div className="space-y-4">
              <InputGroup 
                label="Quantidade" 
                placeholder="Ex: 1 copo / 200ml" 
                value={waterAmount}
                onChange={(e: any) => setWaterAmount(e.target.value)}
              />
              <p className="text-[10px] text-gray-400 text-center italic">A hidratação é fundamental para o crescimento! 💧</p>
            </div>
          )}

          {category === 'sleep' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <InputGroup 
                  label="Início" 
                  type="time" 
                  value={sleepStart}
                  onChange={(e: any) => setSleepStart(e.target.value)}
                />
                <InputGroup 
                  label="Fim" 
                  type="time" 
                  value={sleepEnd}
                  onChange={(e: any) => setSleepEnd(e.target.value)}
                />
              </div>
              <textarea 
                placeholder="Observações sobre o sono..."
                value={sleepNotes}
                onChange={(e) => setSleepNotes(e.target.value)}
                className="w-full h-24 rounded-2xl bg-gray-50 border-none p-4 text-xs font-medium outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          )}

          {category === 'absence' && (
            <div className="space-y-4">
              <div className="p-4 bg-destructive/5 rounded-2xl border border-destructive/10 text-center">
                <p className="text-xs font-bold text-destructive">Registrar Falta</p>
                <p className="text-[10px] text-gray-500 mt-1">O(a) pequeno(a) não compareceu à creche nesta data.</p>
              </div>
              <textarea 
                placeholder="Motivo da falta (opcional)..."
                value={absenceReason}
                onChange={(e) => setAbsenceReason(e.target.value)}
                className="w-full h-24 rounded-2xl bg-gray-50 border-none p-4 text-xs font-medium outline-none focus:ring-2 focus:ring-destructive/20"
              />
            </div>
          )}

          <div className="flex items-center gap-3 p-4 bg-amber-50 rounded-2xl border border-amber-100">
            <input 
              type="checkbox" 
              id="important-alert"
              checked={isImportantAlert}
              onChange={(e) => setIsImportantAlert(e.target.checked)}
              className="w-5 h-5 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
            />
            <label htmlFor="important-alert" className="text-xs font-bold text-amber-800 cursor-pointer">
              Marcar como Alerta Importante ⚠️
            </label>
          </div>

          <button 
            onClick={handleSave}
            disabled={loading}
            className="w-full py-5 rounded-2xl bg-primary text-white font-bold text-sm shadow-xl shadow-primary/20 flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Save size={28} />
                Salvar no Diário
              </>
            )}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}

function CategoryBtn({ active, onClick, icon: Icon, color, label }: any) {
  return (
    <button 
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 group"
    >
      <div className={`w-full aspect-square rounded-2xl flex items-center justify-center transition-all ${active ? `${color} text-white shadow-xl scale-110 z-10` : 'bg-gray-50 text-gray-400 hover:bg-gray-100'}`}>
        <Icon size={24} className="sm:w-8 sm:h-8" strokeWidth={active ? 2.5 : 2} />
      </div>
      <span className={`text-[9px] font-bold uppercase tracking-tighter transition-colors ${active ? 'text-gray-800' : 'text-gray-400'}`}>
        {label}
      </span>
    </button>
  );
}

function InputGroup({ label, placeholder, type = "text", value, onChange, readOnly }: any) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">{label}</label>
      <input 
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        className={`w-full py-4 px-5 rounded-2xl bg-gray-50 border-none text-xs font-medium outline-none focus:ring-2 focus:ring-primary/20 ${readOnly ? 'opacity-70 cursor-not-allowed' : ''}`}
      />
    </div>
  );
}

function MealCard({ title, time, status, description }: any) {
  return (
    <Card className="rounded-3xl border-none card-shadow">
      <CardContent className="p-5">
        <div className="flex justify-between items-start mb-2">
          <div>
            <h3 className="text-sm font-bold">{title}</h3>
            <p className="text-[10px] text-gray-400">{time}</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${status === 'Comeu tudo' ? 'bg-secondary/20 text-secondary-foreground' : 'bg-accent/20 text-accent-foreground'}`}>
            {status}
          </span>
        </div>
        <p className="text-xs text-gray-500">{description}</p>
      </CardContent>
    </Card>
  );
}

function HygieneCard({ title, time, status }: any) {
  return (
    <Card className="rounded-3xl border-none card-shadow">
      <CardContent className="p-5 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
            {title.includes('Banho') ? <Bath size={20} /> : <Smile size={20} />}
          </div>
          <div>
            <h3 className="text-sm font-bold">{title}</h3>
            <p className="text-[10px] text-gray-400">{time}</p>
          </div>
        </div>
        <span className="text-xs font-medium text-gray-600">{status}</span>
      </CardContent>
    </Card>
  );
}

function PhotoCard({ url, caption }: any) {
  return (
    <div className="flex flex-col gap-2">
      <div className="aspect-square rounded-3xl overflow-hidden card-shadow">
        <img src={url} alt={caption} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
      </div>
      <p className="text-[10px] font-medium text-center text-gray-500">{caption}</p>
    </div>
  );
}
