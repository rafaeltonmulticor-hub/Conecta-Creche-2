import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, Crown, Zap, Shield, Info } from 'lucide-react';
import { useAuth } from '../../lib/AuthContext';
import { motion } from 'motion/react';

export function PlanManagement() {
  const { school } = useAuth();
  const currentPlan = school?.plan;

  const plans = [
    {
      id: 'basic',
      name: 'Plano Básico',
      icon: Shield,
      color: 'text-gray-500',
      bg: 'bg-gray-50',
      price: 'R$ 99,90',
      maxChildren: 20,
      features: ['Diário de Atividades', 'Chat Privado'],
      ai: 'Não incluso'
    },
    {
      id: 'intermediate',
      name: 'Plano Intermediário',
      icon: Zap,
      color: 'text-secondary',
      bg: 'bg-secondary/5',
      price: 'R$ 199,90',
      maxChildren: 50,
      features: ['Diário de Atividades', 'Chat Privado', 'Comunidade', 'Agenda'],
      ai: 'Uso Padrão'
    },
    {
      id: 'premium',
      name: 'Plano Premium',
      icon: Crown,
      color: 'text-primary',
      bg: 'bg-primary/5',
      price: 'R$ 399,90',
      maxChildren: 200,
      features: ['Todas as funcionalidades', 'Galeria de Fotos', 'IA Avançada'],
      ai: 'Uso Ilimitado'
    }
  ];

  return (
    <div className="space-y-6">
      <Card className="rounded-[32px] border-none card-shadow overflow-hidden bg-gradient-to-br from-primary/5 to-secondary/5">
        <CardContent className="p-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-3xl bg-white flex items-center justify-center text-primary shadow-sm">
                <Crown size={32} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Plano Atual</p>
                <h3 className="text-2xl font-bold text-gray-800">{currentPlan?.name || 'Carregando...'}</h3>
                <div className="flex gap-2 mt-1">
                  <Badge variant="secondary" className="rounded-full text-[10px] uppercase font-bold bg-green-100 text-green-700">
                    Modo de Teste Ativo
                  </Badge>
                  <Badge variant="outline" className="rounded-full text-[10px] uppercase font-bold border-primary/20 text-primary">
                    Uso Liberado
                  </Badge>
                </div>
              </div>
            </div>
            <div className="text-center md:text-right">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Uso de Crianças</p>
              <p className="text-2xl font-bold text-gray-800">
                <span className="text-primary">0</span> / {currentPlan?.maxChildren || 0}
              </p>
              <div className="w-48 h-2 bg-gray-200 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-primary w-[5%]" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const Icon = plan.icon;
          const isCurrent = school?.planId === plan.id;

          return (
            <motion.div
              key={plan.id}
              whileHover={{ y: -5 }}
              className={`relative rounded-[40px] p-8 card-shadow flex flex-col ${isCurrent ? 'bg-white ring-4 ring-primary/20' : 'bg-white/60'}`}
            >
              {isCurrent && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-primary text-white px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
                  Plano Atual
                </div>
              )}
              
              <div className={`w-14 h-14 rounded-2xl ${plan.bg} ${plan.color} flex items-center justify-center mb-6`}>
                <Icon size={28} />
              </div>

              <h4 className="text-lg font-bold text-gray-800 mb-1">{plan.name}</h4>
              <p className="text-2xl font-black text-gray-900 mb-6">{plan.price}<span className="text-xs font-medium text-gray-400">/mês</span></p>

              <div className="space-y-4 flex-1">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                  <Check size={16} className="text-green-500" />
                  Até {plan.maxChildren} crianças
                </div>
                <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                  <Check size={16} className="text-green-500" />
                  IA: {plan.ai}
                </div>
                <div className="pt-4 border-t border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Funcionalidades</p>
                  <ul className="space-y-2">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2 text-xs text-gray-500">
                        <div className="w-1 h-1 rounded-full bg-gray-300" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <button 
                disabled={isCurrent}
                className={`w-full mt-8 py-4 rounded-2xl font-bold transition-all ${
                  isCurrent 
                    ? 'bg-gray-100 text-gray-400 cursor-default' 
                    : 'bg-gray-800 text-white hover:bg-gray-900 bouncy-hover'
                }`}
              >
                {isCurrent ? 'Plano Ativo' : 'Mudar de Plano'}
              </button>
            </motion.div>
          );
        })}
      </div>

      <div className="p-6 bg-blue-50 rounded-[32px] border border-blue-100 flex gap-4 items-start">
        <Info className="text-blue-500 shrink-0" size={20} />
        <div>
          <h5 className="text-sm font-bold text-blue-900">Precisa de mais?</h5>
          <p className="text-xs text-blue-700 leading-relaxed mt-1">
            Para creches com mais de 200 crianças ou necessidades personalizadas, entre em contato com nosso suporte comercial para um plano Enterprise sob medida.
          </p>
        </div>
      </div>
    </div>
  );
}
