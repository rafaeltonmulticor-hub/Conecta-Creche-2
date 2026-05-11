import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Save, Plus, Trash2, Check, X, Shield, Zap, Crown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

export function PlanEditor() {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPlan, setEditingPlan] = useState<any | null>(null);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('plans').select('*').order('price', { ascending: true });
      if (error) throw error;
      setPlans(data || []);
    } catch (error) {
      toast.error('Erro ao carregar planos');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePlan = async (plan: any) => {
    try {
      const { error } = await supabase
        .from('plans')
        .upsert(plan);
      
      if (error) throw error;
      toast.success('Plano salvo com sucesso!');
      setEditingPlan(null);
      fetchPlans();
    } catch (error) {
      toast.error('Erro ao salvar plano');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h3 className="text-xl font-bold text-gray-800">Gerenciar Planos</h3>
        <Button onClick={() => setEditingPlan({ id: '', name: '', max_children: 0, features: [], ai_limit: 'none', price: 0 })}>
          <Plus size={18} className="mr-2" /> Novo Plano
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <Card key={plan.id} className="rounded-[32px] border-none shadow-lg bg-white overflow-hidden flex flex-col">
            <div className="h-2 bg-primary w-full" />
            <CardHeader className="p-8">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-xl font-bold text-gray-800">{plan.name}</CardTitle>
                  <p className="text-2xl font-black text-primary mt-2">R$ {Number(plan.price).toLocaleString()}</p>
                </div>
                <div className="p-3 bg-primary/10 rounded-2xl text-primary">
                  {plan.id === 'premium' ? <Crown size={24} /> : plan.id === 'intermediate' ? <Zap size={24} /> : <Shield size={24} />}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 pt-0 flex-1 flex flex-col">
              <div className="space-y-4 flex-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Limite de Crianças:</span>
                  <span className="font-bold text-gray-800">{plan.max_children}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">IA:</span>
                  <span className="font-bold text-gray-800 uppercase">{plan.ai_limit}</span>
                </div>
                <div className="pt-4 border-t border-gray-50">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Funcionalidades</p>
                  <ul className="space-y-2">
                    {plan.features.map((f: string, i: number) => (
                      <li key={i} className="flex items-center gap-2 text-xs text-gray-500">
                        <Check size={14} className="text-green-500" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <Button 
                variant="outline" 
                className="w-full mt-8 rounded-2xl font-bold border-gray-200"
                onClick={() => setEditingPlan(plan)}
              >
                Editar Plano
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {editingPlan && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[40px] w-full max-w-lg p-10 shadow-2xl"
          >
            <h3 className="text-2xl font-black text-gray-900 mb-8">Editar Plano</h3>
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase ml-2">ID do Plano</label>
                  <Input 
                    value={editingPlan.id} 
                    onChange={e => setEditingPlan({...editingPlan, id: e.target.value})}
                    className="rounded-2xl h-12 bg-gray-50 border-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase ml-2">Nome</label>
                  <Input 
                    value={editingPlan.name} 
                    onChange={e => setEditingPlan({...editingPlan, name: e.target.value})}
                    className="rounded-2xl h-12 bg-gray-50 border-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase ml-2">Preço (R$)</label>
                  <Input 
                    type="number"
                    value={editingPlan.price} 
                    onChange={e => setEditingPlan({...editingPlan, price: Number(e.target.value)})}
                    className="rounded-2xl h-12 bg-gray-50 border-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase ml-2">Limite Crianças</label>
                  <Input 
                    type="number"
                    value={editingPlan.max_children} 
                    onChange={e => setEditingPlan({...editingPlan, max_children: Number(e.target.value)})}
                    className="rounded-2xl h-12 bg-gray-50 border-none"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase ml-2">Limite IA</label>
                <select 
                  value={editingPlan.ai_limit}
                  onChange={e => setEditingPlan({...editingPlan, ai_limit: e.target.value})}
                  className="w-full rounded-2xl h-12 bg-gray-50 border-none px-4 text-sm font-medium outline-none"
                >
                  <option value="none">Nenhum</option>
                  <option value="standard">Padrão (10/dia)</option>
                  <option value="advanced">Avançado (50/dia)</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3 mt-10">
              <Button variant="ghost" className="flex-1 rounded-2xl h-14 font-bold" onClick={() => setEditingPlan(null)}>
                Cancelar
              </Button>
              <Button className="flex-1 rounded-2xl h-14 font-bold bg-primary text-white" onClick={() => handleSavePlan(editingPlan)}>
                <Save size={18} className="mr-2" /> Salvar Plano
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
