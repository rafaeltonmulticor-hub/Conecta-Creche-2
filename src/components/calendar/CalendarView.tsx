import { useState, useEffect } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent } from '@/components/ui/card';
import { MapPin, Clock, Users, Plus, Save, X, Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { useNotifications } from '../../hooks/useNotifications';

export function CalendarView() {
  const { user } = useAuth();
  const { createNotification } = useNotifications();
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [events, setEvents] = useState<any[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // New event form
  const [newEvt, setNewEvt] = useState({
    title: '',
    description: '',
    dateStr: new Date().toISOString().split('T')[0],
    time: '08:00',
    location: '',
    isHoliday: false
  });

  const isStaff = user?.role === 'admin' || user?.role === 'monitor';

  const holidays = [
    { date: '2026-01-01', title: 'Confraternização Universal' },
    { date: '2026-02-16', title: 'Carnaval' },
    { date: '2026-02-17', title: 'Carnaval' },
    { date: '2026-04-03', title: 'Sexta-feira Santa' },
    { date: '2026-04-21', title: 'Tiradentes' },
    { date: '2026-05-01', title: 'Dia do Trabalho' },
    { date: '2026-06-04', title: 'Corpus Christi' },
    { date: '2026-09-07', title: 'Independência do Brasil' },
    { date: '2026-10-12', title: 'Nossa Senhora Aparecida' },
    { date: '2026-11-02', title: 'Finados' },
    { date: '2026-11-15', title: 'Proclamação da República' },
    { date: '2026-12-25', title: 'Natal' },
  ];

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .order('date', { ascending: true });
    
    if (!error) {
      setEvents(data);
    }
  };

  const handleAddEvent = async () => {
    if (!newEvt.dateStr || !newEvt.title) {
      toast.error('Preencha pelo menos o título e a data');
      return;
    }

    setLoading(true);
    try {
      const eventDate = new Date(newEvt.dateStr);
      const [hours, minutes] = newEvt.time.split(':');
      eventDate.setHours(parseInt(hours), parseInt(minutes));

      const { error } = await supabase
        .from('events')
        .insert([{
          school_id: user?.schoolId || '00000000-0000-0000-0000-000000000000',
          title: newEvt.title,
          description: newEvt.description,
          date: eventDate.toISOString(),
          location: newEvt.location,
          confirmations: []
        }]);

      if (error) throw error;

      // Notify everyone about the new event
      const { data: allUsers } = await supabase
        .from('profiles')
        .select('id')
        .neq('id', user?.uid);

      if (allUsers) {
        for (const u of allUsers) {
          await createNotification({
            user_id: u.id,
            title: 'Novo Evento na Agenda 📅',
            description: `${newEvt.title} - ${new Date(eventDate).toLocaleDateString('pt-BR')}`,
            type: 'event',
            link: 'calendar'
          });
        }
      }

      toast.success('Evento criado com sucesso! 🎊');
      setIsAdding(false);
      setNewEvt({ title: '', description: '', dateStr: new Date().toISOString().split('T')[0], time: '08:00', location: '', isHoliday: false });
      fetchEvents();
    } catch (error: any) {
      console.error('Error adding event:', error);
      toast.error('Erro ao criar evento');
    } finally {
      setLoading(false);
    }
  };

  const eventDates = [...events.map(e => new Date(e.date)), ...holidays.map(h => new Date(h.date))];

  return (
    <div className="flex flex-col px-6 py-4 pb-32">
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-gray-800">Agenda da Creche 📅</h2>
        {isStaff && (
          <Button 
            onClick={() => setIsAdding(true)} 
            className="rounded-2xl bg-primary text-white font-bold h-10 px-4 flex gap-2 items-center shadow-lg shadow-primary/20"
          >
            <Plus size={18} />
            Novo
          </Button>
        )}
      </div>
      
      <div className="bg-white rounded-[40px] card-shadow p-6 border-4 border-primary/5">
        <Calendar
          mode="single"
          selected={date}
          onSelect={setDate}
          className="rounded-2xl"
          modifiers={{ event: eventDates }}
          modifiersStyles={{
            event: { 
              fontWeight: 'bold', 
              backgroundColor: '#FF6B6B', 
              color: 'white', 
              borderRadius: '12px' 
            }
          }}
        />
      </div>

      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm"
          >
            <Card className="w-full max-w-md rounded-[40px] border-none shadow-2xl overflow-hidden">
              <div className="bg-primary p-6 text-white flex justify-between items-center">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Bell size={20} />
                  Novo Evento
                </h3>
                <button onClick={() => setIsAdding(false)} className="p-2 hover:bg-white/20 rounded-full transition-all">
                  <X size={20} />
                </button>
              </div>
              <CardContent className="p-6 space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Título do Evento</label>
                  <Input value={newEvt.title} onChange={e => setNewEvt({...newEvt, title: e.target.value})} placeholder="Ex: Festa Junina" className="rounded-2xl bg-gray-50 border-none" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Data</label>
                    <Input type="date" value={newEvt.dateStr} onChange={e => setNewEvt({...newEvt, dateStr: e.target.value})} className="rounded-2xl bg-gray-50 border-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Horário</label>
                    <Input type="time" value={newEvt.time} onChange={e => setNewEvt({...newEvt, time: e.target.value})} className="rounded-2xl bg-gray-50 border-none" />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Local</label>
                  <Input value={newEvt.location} onChange={e => setNewEvt({...newEvt, location: e.target.value})} placeholder="Ex: Pátio" className="rounded-2xl bg-gray-50 border-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Descrição</label>
                  <Textarea value={newEvt.description} onChange={e => setNewEvt({...newEvt, description: e.target.value})} placeholder="Detalhes do evento..." className="rounded-2xl bg-gray-50 border-none min-h-[100px]" />
                </div>
                <Button onClick={handleAddEvent} disabled={loading} className="w-full py-6 rounded-2xl bg-primary text-white font-bold shadow-lg shadow-primary/20">
                  {loading ? 'Criando...' : 'Publicar Evento'}
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-4">
        <h3 className="text-sm font-bold text-gray-800 uppercase tracking-widest px-2">Próximos Eventos</h3>
        
        {/* Holidays */}
        {holidays.filter(h => new Date(h.date) >= new Date()).slice(0, 2).map((holiday, i) => (
          <Card key={`cal-holiday-${holiday.date}-${i}`} className="rounded-3xl border-none card-shadow overflow-hidden bg-gray-50/50">
            <div className="h-1 bg-gray-300 w-full" />
            <CardContent className="p-5 flex justify-between items-center">
              <div>
                <h4 className="text-sm font-bold text-gray-400">{holiday.title}</h4>
                <p className="text-[10px] text-gray-400 font-bold uppercase">Feriado Nacional</p>
              </div>
              <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded-lg">
                {new Date(holiday.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
              </span>
            </CardContent>
          </Card>
        ))}

        {/* Real Events */}
        {events.length === 0 ? (
          <p className="text-center py-10 text-gray-400 text-xs font-medium">Nenhum evento interno agendado.</p>
        ) : events.map((event, idx) => (
          <motion.div
            key={`cal-event-${event.id || 'no-id'}-${idx}`}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <Card className="rounded-3xl border-none card-shadow overflow-hidden">
              <div className="h-1 bg-primary w-full" />
              <CardContent className="p-5 flex flex-col gap-3">
                <div className="flex justify-between items-start">
                  <h4 className="text-sm font-bold text-gray-800">{event.title}</h4>
                  <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded-lg">
                    {new Date(event.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                  </span>
                </div>
                <p className="text-xs text-gray-500 leading-relaxed">{event.description}</p>
                <div className="flex flex-wrap gap-3 mt-1">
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
                  <div className="flex items-center gap-1 text-[10px] text-primary font-medium">
                    <Users size={12} />
                    <span>{event.confirmations?.length || 0} confirmados</span>
                  </div>
                </div>
                <button className="w-full py-2 text-xs font-bold text-white bg-primary rounded-xl hover:bg-primary/90 transition-colors mt-2">
                  Confirmar Presença
                </button>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
      </div>
    </div>
  );
}
