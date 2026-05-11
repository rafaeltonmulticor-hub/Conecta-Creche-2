import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayoutDashboard, 
  School as SchoolIcon, 
  Settings, 
  CreditCard, 
  History, 
  TrendingUp, 
  Users, 
  ShieldAlert, 
  Clock,
  Search,
  Filter,
  MoreVertical,
  Plus,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  LogOut,
  MessageSquare
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/AuthContext';
import { toast } from 'sonner';

import { PlanEditor } from './PlanEditor';
import { PaymentHistory } from './PaymentHistory';
import { SubscriptionList } from './SubscriptionList';
import { PrivateChat } from '../chat/PrivateChat';

export function SuperAdminDashboard() {
  const { logout } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState({
    totalSchools: 0,
    activeSchools: 0,
    trialSchools: 0,
    blockedSchools: 0,
    estimatedRevenue: 0
  });
  const [schools, setSchools] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSchool, setSelectedSchool] = useState<any | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch Schools
      const { data: schoolsData, error: schoolsError } = await supabase
        .from('schools')
        .select('*, plans(*)');
      
      if (schoolsError) throw schoolsError;
      setSchools(schoolsData || []);

      // Fetch Plans
      const { data: plansData, error: plansError } = await supabase
        .from('plans')
        .select('*');
      
      if (plansError) throw plansError;
      setPlans(plansData || []);

      // Calculate Stats
      const active = schoolsData?.filter(s => s.status === 'active').length || 0;
      const trial = schoolsData?.filter(s => s.status === 'trial').length || 0;
      const blocked = schoolsData?.filter(s => s.status === 'suspended').length || 0;
      const revenue = schoolsData?.reduce((acc, s) => acc + (Number(s.final_price) || 0), 0) || 0;

      setStats({
        totalSchools: schoolsData?.length || 0,
        activeSchools: active,
        trialSchools: trial,
        blockedSchools: blocked,
        estimatedRevenue: revenue
      });

    } catch (error: any) {
      toast.error('Erro ao carregar dados do painel');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSchoolStatus = async (schoolId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('schools')
        .update({ status: newStatus })
        .eq('id', schoolId);
      
      if (error) throw error;
      toast.success('Status da creche atualizado!');
      fetchData();
      if (selectedSchool?.id === schoolId) {
        setSelectedSchool({ ...selectedSchool, status: newStatus });
      }
    } catch (error) {
      toast.error('Erro ao atualizar status');
    }
  };

  const handleApplyDiscount = async (schoolId: string, discount: number) => {
    try {
      const school = schools.find(s => s.id === schoolId);
      if (!school) return;

      const basePrice = Number(school.base_price) || Number(school.plans?.price) || 0;
      const finalPrice = Math.max(0, basePrice - discount);

      const { error } = await supabase
        .from('schools')
        .update({ 
          discount_amount: discount,
          final_price: finalPrice,
          base_price: basePrice
        })
        .eq('id', schoolId);
      
      if (error) throw error;
      toast.success('Desconto aplicado com sucesso!');
      fetchData();
      if (selectedSchool?.id === schoolId) {
        setSelectedSchool({ ...selectedSchool, discount_amount: discount, final_price: finalPrice, base_price: basePrice });
      }
    } catch (error) {
      toast.error('Erro ao aplicar desconto');
    }
  };

  const filteredSchools = schools.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 md:px-6 py-6 md:py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="w-full md:w-auto">
              <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">Painel Super Admin 👑</h1>
              <p className="text-sm md:text-base text-gray-500 mt-1 font-medium">Controle total do ecossistema Conecta Creche</p>
            </div>
            <div className="flex flex-wrap gap-2 md:gap-3 w-full md:w-auto">
              <Button variant="outline" className="flex-1 md:flex-none rounded-2xl border-gray-200 font-bold h-11 md:h-10" onClick={fetchData}>
                Atualizar Dados
              </Button>
              <Button variant="ghost" className="flex-1 md:flex-none rounded-2xl text-destructive font-bold hover:bg-red-50 h-11 md:h-10" onClick={logout}>
                <LogOut size={18} className="mr-2" /> Sair
              </Button>
              <Button className="w-full md:w-auto rounded-2xl bg-primary text-white font-bold shadow-lg shadow-primary/20 h-11 md:h-10">
                <Plus size={18} className="mr-2" /> Nova Creche
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 mt-8 md:mt-10 bg-gray-50 p-1.5 rounded-[24px] w-full md:w-fit border border-gray-100 overflow-x-auto no-scrollbar">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'schools', label: 'Creches', icon: SchoolIcon },
              { id: 'plans', label: 'Planos', icon: Settings },
              { id: 'subscriptions', label: 'Assinaturas', icon: CreditCard },
              { id: 'payments', label: 'Pagamentos', icon: History },
              { id: 'support', label: 'Suporte', icon: MessageSquare },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 md:px-6 py-2.5 md:py-3 rounded-[18px] text-xs md:text-sm font-bold transition-all whitespace-nowrap ${
                    isActive 
                      ? 'bg-white text-primary shadow-sm ring-1 ring-gray-200' 
                      : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100/50'
                  }`}
                >
                  <Icon size={18} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="super-dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                <StatCard label="Total de Creches" value={stats.totalSchools} icon={SchoolIcon} color="blue" />
                <StatCard label="Ativas" value={stats.activeSchools} icon={CheckCircle2} color="green" />
                <StatCard label="Em Teste" value={stats.trialSchools} icon={Clock} color="amber" />
                <StatCard label="Bloqueadas" value={stats.blockedSchools} icon={XCircle} color="red" />
                <StatCard label="Receita Estimada" value={`R$ ${stats.estimatedRevenue.toLocaleString()}`} icon={TrendingUp} color="primary" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <Card className="lg:col-span-2 rounded-[40px] border-none shadow-xl shadow-gray-200/50 bg-white overflow-hidden">
                  <CardHeader className="p-8 border-b border-gray-50">
                    <CardTitle className="text-xl font-bold text-gray-800">Crescimento Recente</CardTitle>
                    <CardDescription>Novas creches cadastradas nos últimos 30 dias</CardDescription>
                  </CardHeader>
                  <CardContent className="p-8">
                    <div className="h-[300px] flex items-center justify-center text-gray-400 font-medium italic">
                      [Gráfico de Crescimento]
                    </div>
                  </CardContent>
                </Card>

                <Card className="rounded-[40px] border-none shadow-xl shadow-gray-200/50 bg-white overflow-hidden">
                  <CardHeader className="p-8 border-b border-gray-50">
                    <CardTitle className="text-xl font-bold text-gray-800">Alertas Críticos</CardTitle>
                  </CardHeader>
                  <CardContent className="p-8 space-y-6">
                    <AlertItem 
                      icon={ShieldAlert} 
                      title="3 Creches com pagamento atrasado" 
                      desc="Vencimento há mais de 5 dias" 
                      type="error" 
                    />
                    <AlertItem 
                      icon={Clock} 
                      title="5 Períodos de teste expirando" 
                      desc="Expira em menos de 48 horas" 
                      type="warning" 
                    />
                    <AlertItem 
                      icon={AlertCircle} 
                      title="Nova solicitação de suporte" 
                      desc="Creche 'Pequenos Passos' solicitou ajuda" 
                      type="info" 
                    />
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          )}

          {activeTab === 'schools' && (
            <motion.div
              key="super-schools"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-96">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                  <Input 
                    placeholder="Buscar creche por nome..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-12 h-14 rounded-2xl bg-white border-none shadow-sm focus-visible:ring-primary/20"
                  />
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" className="rounded-xl h-14 px-6 border-gray-200 font-bold">
                    <Filter size={20} className="mr-2" /> Filtros
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {filteredSchools.map((school) => (
                  <Card 
                    key={school.id} 
                    className="rounded-[32px] border-none shadow-md hover:shadow-xl transition-all bg-white overflow-hidden group cursor-pointer"
                    onClick={() => setSelectedSchool(school)}
                  >
                    <CardContent className="p-6">
                      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="flex items-center gap-5">
                          <div className="w-16 h-16 rounded-2xl bg-gray-50 flex items-center justify-center text-2xl shadow-inner">
                            🏫
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-gray-800 group-hover:text-primary transition-colors">{school.name}</h3>
                            <div className="flex items-center gap-3 mt-1">
                              <Badge variant="secondary" className="rounded-full text-[10px] uppercase font-bold">
                                {school.plans?.name || 'Sem plano'}
                              </Badge>
                              <span className="text-xs text-gray-400 font-medium">•</span>
                              <span className="text-xs text-gray-400 font-medium">{school.address || 'Endereço não informado'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-12">
                          <div className="text-center md:text-right">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Status</p>
                            <StatusBadge status={school.status} />
                          </div>
                          <div className="text-center md:text-right">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Valor Mensal</p>
                            <p className="text-lg font-black text-gray-900">R$ {Number(school.final_price || school.plans?.price || 0).toLocaleString()}</p>
                          </div>
                          <Button variant="ghost" size="icon" className="rounded-full hover:bg-gray-100">
                            <MoreVertical size={20} className="text-gray-400" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'plans' && (
            <motion.div
              key="super-plans"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <PlanEditor />
            </motion.div>
          )}

          {activeTab === 'payments' && (
            <motion.div
              key="super-payments"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <PaymentHistory />
            </motion.div>
          )}

          {activeTab === 'subscriptions' && (
            <motion.div
              key="super-subscriptions"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <SubscriptionList />
            </motion.div>
          )}

          {activeTab === 'support' && (
            <motion.div
              key="super-support"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-[600px] bg-white rounded-[40px] shadow-xl overflow-hidden"
            >
              <PrivateChat />
            </motion.div>
          )}

          {/* Add more tabs content here */}
        </AnimatePresence>
      </div>

      {/* School Detail Modal (Simplified) */}
      <AnimatePresence>
        {selectedSchool && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedSchool(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[40px] shadow-2xl overflow-hidden"
            >
              <div className="p-10">
                <div className="flex justify-between items-start mb-10">
                  <div className="flex items-center gap-6">
                    <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center text-4xl">
                      🏫
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-gray-900">{selectedSchool.name}</h2>
                      <p className="text-gray-500 font-medium">{selectedSchool.address}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedSchool(null)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                    <XCircle size={24} className="text-gray-400" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-8 mb-10">
                  <div className="space-y-6">
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Plano Atual</p>
                      <div className="flex items-center gap-3">
                        <Badge className="bg-primary/10 text-primary border-none px-4 py-1.5 rounded-full font-bold">
                          {selectedSchool.plans?.name || 'Básico'}
                        </Badge>
                        <button className="text-xs font-bold text-primary hover:underline">Alterar Plano</button>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Status da Assinatura</p>
                      <StatusBadge status={selectedSchool.status} />
                    </div>
                  </div>
                  <div className="space-y-6">
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Financeiro</p>
                      <div className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Valor Base:</span>
                          <span className="font-bold text-gray-800">R$ {Number(selectedSchool.base_price || selectedSchool.plans?.price || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Desconto:</span>
                          <span className="font-bold text-red-500">- R$ {Number(selectedSchool.discount_amount || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-lg pt-2 border-t border-gray-100">
                          <span className="font-bold text-gray-900">Total:</span>
                          <span className="font-black text-primary">R$ {Number(selectedSchool.final_price || selectedSchool.plans?.price || 0).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-8 border-t border-gray-100">
                  <Button 
                    className="flex-1 rounded-2xl h-14 font-bold bg-gray-900 text-white"
                    onClick={() => handleApplyDiscount(selectedSchool.id, 50)}
                  >
                    Aplicar Desconto R$ 50
                  </Button>
                  <Button 
                    variant="outline" 
                    className={`flex-1 rounded-2xl h-14 font-bold ${selectedSchool.status === 'suspended' ? 'text-green-600 border-green-200' : 'text-red-600 border-red-200'}`}
                    onClick={() => handleUpdateSchoolStatus(selectedSchool.id, selectedSchool.status === 'suspended' ? 'active' : 'suspended')}
                  >
                    {selectedSchool.status === 'suspended' ? 'Desbloquear Acesso' : 'Bloquear Acesso'}
                  </Button>
                  <Button variant="ghost" className="w-full rounded-2xl h-14 font-bold text-gray-400">
                    Cancelar Assinatura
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

function StatCard({ label, value, icon: Icon, color }: any) {
  const colors: any = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    primary: 'bg-primary/10 text-primary'
  };

  return (
    <Card className="rounded-[32px] border-none shadow-lg shadow-gray-200/50 bg-white p-6">
      <div className={`w-12 h-12 rounded-2xl ${colors[color]} flex items-center justify-center mb-4`}>
        <Icon size={24} />
      </div>
      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{label}</p>
      <p className="text-2xl font-black text-gray-900">{value}</p>
    </Card>
  );
}

function AlertItem({ icon: Icon, title, desc, type }: any) {
  const colors: any = {
    error: 'bg-red-50 text-red-600 border-red-100',
    warning: 'bg-amber-50 text-amber-600 border-amber-100',
    info: 'bg-blue-50 text-blue-600 border-blue-100'
  };

  return (
    <div className={`p-4 rounded-2xl border ${colors[type]} flex gap-4 items-center`}>
      <div className="shrink-0">
        <Icon size={20} />
      </div>
      <div>
        <h4 className="text-sm font-bold">{title}</h4>
        <p className="text-xs opacity-80">{desc}</p>
      </div>
      <ArrowRight size={16} className="ml-auto opacity-40" />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const configs: any = {
    active: { label: 'Ativa', class: 'bg-green-100 text-green-700' },
    trial: { label: 'Em Teste', class: 'bg-amber-100 text-amber-700' },
    suspended: { label: 'Bloqueada', class: 'bg-red-100 text-red-700' },
    canceled: { label: 'Cancelada', class: 'bg-gray-100 text-gray-700' }
  };

  const config = configs[status] || configs.active;

  return (
    <Badge className={`${config.class} border-none px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest`}>
      {config.label}
    </Badge>
  );
}
