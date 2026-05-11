import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Settings, Trash2, Database, ShieldAlert, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

export function SystemSettings() {
  const handleClearMessages = () => {
    toast.error('Ação protegida. Entre em contato com o suporte técnico.');
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-[40px] border-none card-shadow overflow-hidden">
        <CardHeader className="bg-gray-50 border-b border-gray-100">
          <CardTitle className="text-lg flex items-center gap-2 text-gray-800">
            <Settings size={20} />
            Configurações do Sistema
          </CardTitle>
        </CardHeader>
        <CardContent className="p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 bg-gray-50 rounded-3xl border border-gray-100 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Database className="text-primary" size={20} />
                <h4 className="text-sm font-bold text-gray-800">Banco de Dados</h4>
              </div>
              <p className="text-[10px] text-gray-400">Sincronização em tempo real ativa com Supabase.</p>
              <button className="flex items-center gap-2 text-[10px] font-bold text-primary uppercase tracking-widest hover:underline">
                <RefreshCw size={12} /> Verificar Conexão
              </button>
            </div>
            
            <div className="p-5 bg-gray-50 rounded-3xl border border-gray-100 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <ShieldAlert className="text-secondary" size={20} />
                <h4 className="text-sm font-bold text-gray-800">Segurança</h4>
              </div>
              <p className="text-[10px] text-gray-400">Políticas RLS aplicadas para proteção de dados.</p>
              <span className="text-[9px] font-bold text-green-500 bg-green-50 px-2 py-0.5 rounded-full w-fit">PROTEGIDO</span>
            </div>
          </div>

          <div className="p-6 bg-red-50 rounded-[32px] border border-red-100">
            <div className="flex items-center gap-2 mb-1">
              <Trash2 className="text-red-600" size={16} />
              <h4 className="text-sm font-bold text-red-600">Zona de Perigo</h4>
            </div>
            <p className="text-[10px] text-red-400 mb-5 font-medium">Ações irreversíveis que afetam todos os dados da creche.</p>
            <button 
              onClick={handleClearMessages}
              className="w-full py-4 rounded-2xl border-2 border-red-200 text-red-500 text-xs font-bold hover:bg-red-500 hover:text-white transition-all"
            >
              Limpar Todas as Mensagens
            </button>
          </div>
          
          <div className="text-center pt-4">
            <p className="text-[10px] text-gray-300 font-bold uppercase tracking-widest">Versão 2.1.0 - Conecta Creche</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
