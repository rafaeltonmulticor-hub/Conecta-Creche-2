import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { History, Download, Filter, Search, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

export function PaymentHistory() {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('invoices')
        .select('*, schools(name)')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setPayments(data || []);
    } catch (error) {
      toast.error('Erro ao carregar pagamentos');
    } finally {
      setLoading(false);
    }
  };

  const filteredPayments = payments.filter(p => 
    p.schools?.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <h3 className="text-xl font-bold text-gray-800">Histórico de Pagamentos</h3>
        <div className="flex gap-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <Input 
              placeholder="Buscar por creche..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-10 rounded-xl h-11 bg-white border-gray-200"
            />
          </div>
          <Button variant="outline" className="rounded-xl h-11 border-gray-200">
            <Filter size={18} className="mr-2" /> Filtros
          </Button>
        </div>
      </div>

      <Card className="rounded-[32px] border-none shadow-lg bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Creche</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Valor</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Data</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Método</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredPayments.map((payment) => (
                <tr key={payment.id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <p className="text-sm font-bold text-gray-800">{payment.schools?.name}</p>
                    <p className="text-[10px] text-gray-400">ID: {payment.id.substring(0, 8)}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm font-black text-gray-900">R$ {Number(payment.amount).toLocaleString()}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm text-gray-600">{new Date(payment.created_at).toLocaleDateString('pt-BR')}</p>
                    <p className="text-[10px] text-gray-400">{new Date(payment.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant="outline" className="rounded-full text-[10px] uppercase font-bold border-gray-200 text-gray-500">
                      {payment.payment_method || 'PIX'}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <PaymentStatusBadge status={payment.status} />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Button variant="ghost" size="icon" className="rounded-full hover:bg-primary/10 hover:text-primary">
                      <Download size={18} />
                    </Button>
                  </td>
                </tr>
              ))}
              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <History size={48} strokeWidth={1} />
                      <p className="font-medium">Nenhum pagamento encontrado</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function PaymentStatusBadge({ status }: { status: string }) {
  const configs: any = {
    paid: { label: 'Pago', class: 'bg-green-100 text-green-700', icon: CheckCircle2 },
    pending: { label: 'Pendente', class: 'bg-amber-100 text-amber-700', icon: Clock },
    failed: { label: 'Falhou', class: 'bg-red-100 text-red-700', icon: XCircle },
    refunded: { label: 'Reembolsado', class: 'bg-gray-100 text-gray-700', icon: History }
  };

  const config = configs[status] || configs.pending;
  const Icon = config.icon;

  return (
    <Badge className={`${config.class} border-none px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-1 w-fit`}>
      <Icon size={12} />
      {config.label}
    </Badge>
  );
}
