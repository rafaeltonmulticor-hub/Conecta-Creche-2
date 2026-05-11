import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Baby, Plus, Trash2, Edit2, LayoutGrid, Calendar, Camera } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../lib/AuthContext';

interface Child {
  id: string;
  name: string;
  class_id: string;
  birth_date: string;
  photo_url: string;
  parent_uids?: string[] | null;
  classes?: { name: string };
}

interface Class {
  id: string;
  name: string;
}

export function ChildManagement() {
  const { user, school } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [name, setName] = useState('');
  const [classId, setClassId] = useState<string>('');
  const [birthDate, setBirthDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const maxChildren = school?.plan?.maxChildren || 20;
  const isLimitReached = children.length >= maxChildren;

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const schoolId = user?.schoolId || school?.id;
    if (!schoolId) {
      return;
    }

    const [childrenRes, classesRes] = await Promise.all([
      supabase.from('children')
        .select('*, classes(name)')
        .eq('school_id', schoolId)
        .order('name'),
      supabase.from('classes')
        .select('id, name')
        .eq('school_id', schoolId)
        .order('name')
    ]);

    if (childrenRes.error) toast.error('Erro ao carregar crianças');
    else setChildren(childrenRes.data || []);

    if (classesRes.error) toast.error('Erro ao carregar turmas');
    else setClasses(classesRes.data || []);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !classId) return toast.error('Nome e Turma são obrigatórios');

    if (isLimitReached) {
      return toast.error(`Limite de crianças atingido para o plano ${school?.plan?.name || ''} (${maxChildren}).`);
    }

    setIsSubmitting(true);
    const { error } = await supabase.from('children').insert([{ 
      name, 
      class_id: classId,
      birth_date: birthDate || null,
      school_id: user?.schoolId
    }]);
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message || 'Erro ao cadastrar criança');
    } else {
      toast.success('Criança cadastrada com sucesso!');
      setName('');
      setClassId('');
      setBirthDate('');
      fetchData();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja remover esta criança?')) return;
    const { error } = await supabase.from('children').delete().eq('id', id);
    if (error) toast.error('Erro ao excluir');
    else {
      toast.success('Criança removida');
      fetchData();
    }
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-[32px] border-none card-shadow overflow-hidden">
        <CardHeader className="bg-secondary/5 border-b border-secondary/10 flex flex-row items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Baby className="text-secondary" size={20} />
            Cadastrar Pequeno(a)
          </CardTitle>
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Uso do Plano</span>
            <span className={`text-xs font-bold ${isLimitReached ? 'text-destructive' : 'text-secondary'}`}>
              {children.length} / {maxChildren}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Nome da Criança</label>
              <div className="relative">
                <Baby className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="ex: Pedro Silva"
                  className="pl-12 rounded-2xl bg-gray-50 border-none h-12"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Turma</label>
              <Select value={classId || ''} onValueChange={(v: string) => setClassId(v)}>
                <SelectTrigger className="rounded-2xl bg-gray-50 border-none h-12">
                  <SelectValue placeholder="Selecione a turma">
                    {classes.find(c => c.id === classId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-none shadow-xl">
                  {classes.map(c => (
                    <SelectItem key={c.id || 'empty-class'} value={c.id || ''}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Data de Nascimento</label>
              <div className="relative">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  type="date"
                  value={birthDate}
                  onChange={e => setBirthDate(e.target.value)}
                  className="pl-12 rounded-2xl bg-gray-50 border-none h-12"
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <Button disabled={isSubmitting} className="w-full py-6 rounded-2xl bg-secondary hover:bg-secondary/90 font-bold text-white">
                {isSubmitting ? 'Cadastrando...' : 'Cadastrar Criança'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3">
        {children.map(child => (
          <Card key={child.id} className="rounded-3xl border-none card-shadow bg-white p-4 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-400 overflow-hidden">
                {child.photo_url ? (
                  <img src={child.photo_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Baby size={24} />
                )}
              </div>
              <div>
                <h4 className="font-bold text-gray-800 flex items-center gap-2">
                  {child.name}
                  {(!child.parent_uids || child.parent_uids.length === 0) && (
                    <span className="text-[8px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-bold uppercase animate-pulse">Sem Responsável</span>
                  )}
                </h4>
                <div className="flex gap-2 items-center">
                  <span className="text-[10px] font-bold text-primary bg-primary/5 px-2 py-0.5 rounded-full uppercase">
                    {child.classes?.name || 'Sem turma'}
                  </span>
                  {child.birth_date && (
                    <span className="text-[10px] font-medium text-gray-400">
                      🎂 {new Date(child.birth_date).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => handleDelete(child.id)} className="text-gray-300 hover:text-destructive rounded-xl">
              <Trash2 size={18} />
            </Button>
          </Card>
        ))}
        {children.length === 0 && (
          <div className="text-center py-12 bg-white rounded-[32px] border-2 border-dashed border-gray-100 text-gray-400">
            <Baby className="mx-auto mb-2 opacity-20" size={48} />
            <p className="text-sm font-medium">Nenhuma criança cadastrada ainda.</p>
          </div>
        )}
      </div>
    </div>
  );
}
