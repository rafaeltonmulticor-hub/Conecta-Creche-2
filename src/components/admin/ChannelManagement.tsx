import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MessageSquare, Users, Bell, ShieldCheck } from 'lucide-react';

export function ChannelManagement() {
  return (
    <div className="space-y-6">
      <Card className="rounded-[40px] border-none card-shadow overflow-hidden">
        <CardHeader className="bg-blue-50/50 border-b border-blue-100">
          <CardTitle className="text-lg flex items-center gap-2 text-blue-900">
            <MessageSquare size={20} />
            Canais de Comunicação
          </CardTitle>
        </CardHeader>
        <CardContent className="p-8 space-y-4">
          <div className="flex items-center justify-between p-5 bg-gray-50 rounded-3xl border border-gray-100">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                <Users size={24} />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-800">Chat da Comunidade</p>
                <p className="text-[10px] text-gray-400 font-medium">Aberto para todos os pais e monitores</p>
              </div>
            </div>
            <div className="flex h-7 w-12 items-center rounded-full bg-secondary p-1 transition-colors cursor-pointer">
              <div className="h-5 w-5 translate-x-5 rounded-full bg-white transition-transform" />
            </div>
          </div>
          <div className="flex items-center justify-between p-5 bg-gray-50 rounded-3xl border border-gray-100">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-secondary/10 flex items-center justify-center text-secondary">
                <Bell size={24} />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-800">Mural de Avisos</p>
                <p className="text-[10px] text-gray-400 font-medium">Apenas administradores podem postar</p>
              </div>
            </div>
            <div className="flex h-7 w-12 items-center rounded-full bg-secondary p-1 transition-colors cursor-pointer">
              <div className="h-5 w-5 translate-x-5 rounded-full bg-white transition-transform" />
            </div>
          </div>
          <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 flex gap-3 items-start">
            <ShieldCheck className="text-blue-500 shrink-0" size={18} />
            <p className="text-[11px] text-blue-700 leading-relaxed">
              Os canais permitem que você controle como a informação flui na creche. O Mural é ideal para comunicados oficiais, enquanto o Chat da Comunidade promove a integração.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
