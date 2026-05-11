import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { CreditCard, Search, Filter, Calendar, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

export function SubscriptionList() {
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const fetchSubscriptions = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('schools')
        .select('*, plans(name, price)')
        .order('next_billing_date', { ascending: true });
      
      if (error) throw error;
      setSubscriptions(data || []);
    } catch (error) {
      toast.error('Erro ao carregar assinaturas');
    } finally {
      setLoading(false);
    }
  };

  const filtered = subscriptions.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <h3 className="text-xl font-bold text-gray-800">Gestão de Assinaturas</h3>
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <Input 
            placeholder="Buscar creche..." 
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="pl-10 rounded-xl h-11 bg-white border-gray-200"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filtered.map((sub) => (
          <Card key={sub.id} className="rounded-[32px] border-none shadow-md bg-white overflow-hidden">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                    <CreditCard size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800">{sub.name}</h4>
                    <p className="text-xs text-gray-400">{sub.plans?.name || 'Plano não definido'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-8 flex-1 max-w-2xl">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Status</p>
                    <SubscriptionStatusBadge status={sub.billing_status || sub.status} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Próxima Cobrança</p>
                    <div className="flex items-center gap-2 text-sm font-bold text-gray-700">
                      <Calendar size={14} className="text-gray-400" />
                      {sub.next_billing_date ? new Date(sub.next_billing_date).toLocaleDateString('pt-BR') : 'Não agendada'}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Valor Final</p>
                    <p className="text-sm font-black text-primary">R$ {Number(sub.final_price || sub.plans?.price || 0).toLocaleString()}</p>
                  </div>
                  <div className="flex justify-end items-center">
                    <Button variant="ghost" className="text-xs font-bold text-primary hover:bg-primary/5 rounded-xl">
                      Gerenciar
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function SubscriptionStatusBadge({ status }: { status: string }) {
  const configs: any = {
    active: { label: 'Ativa', class: 'bg-green-100 text-green-700' },
    trial: { label: 'Em Teste', class: 'bg-amber-100 text-amber-700' },
    past_due: { label: 'Atrasada', class: 'bg-red-100 text-red-700', icon: AlertCircle },
    canceled: { label: 'Cancelada', class: 'bg-gray-100 text-gray-700' }
  };

  const config = configs[status] || configs.active;
  const Icon = config.icon;

  return (
    <Badge className={`${config.class} border-none px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-1 w-fit`}>
      {Icon && <Icon size={12} />}
      {config.label}
    </Badge>
  );
}
