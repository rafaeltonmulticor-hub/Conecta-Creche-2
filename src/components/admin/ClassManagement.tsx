import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Trash2, Edit2, Save, X, LayoutGrid } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../lib/AuthContext';

interface Class {
  id: string;
  name: string;
  description: string;
}

export function ClassManagement() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<Class[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  useEffect(() => {
    if (user?.schoolId) {
      fetchClasses();
    }
  }, [user?.schoolId]);

  const fetchClasses = async () => {
    if (!user?.schoolId) return;
    try {
      const { data, error } = await supabase
        .from('classes')
        .select('*')
        .eq('school_id', user.schoolId)
        .order('name');
      
      if (error) throw error;
      setClasses(data || []);
    } catch (error: any) {
      console.error('Erro ao carregar turmas:', error);
      toast.error('Erro ao carregar turmas');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim()) {
      return toast.error('Nome da turma é obrigatório');
    }
    
    if (!user?.schoolId) {
      return toast.error('Erro: Escola não identificada. Por favor, faça login novamente.');
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('classes').insert([{ 
        name: name.trim(), 
        description: description.trim(),
        school_id: user.schoolId
      }]);

      if (error) throw error;

      toast.success('Turma criada com sucesso! 🎉');
      setName('');
      setDescription('');
      await fetchClasses();
    } catch (error: any) {
      toast.error('Erro ao criar turma: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdate = async (id: string) => {
    if (!editName) return toast.error('Nome da turma é obrigatório');

    setIsSubmitting(true);
    const { error } = await supabase
      .from('classes')
      .update({ name: editName, description: editDescription })
      .eq('id', id);
    setIsSubmitting(false);

    if (error) toast.error('Erro ao atualizar turma');
    else {
      toast.success('Turma atualizada!');
      setEditingId(null);
      fetchClasses();
    }
  };

  const startEditing = (c: Class) => {
    setEditingId(c.id);
    setEditName(c.name);
    setEditDescription(c.description || '');
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza? Isso pode afetar crianças vinculadas.')) return;
    const { error } = await supabase.from('classes').delete().eq('id', id);
    if (error) toast.error('Erro ao excluir turma');
    else {
      toast.success('Turma excluída');
      fetchClasses();
    }
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-[32px] border-none card-shadow overflow-hidden">
        <CardHeader className="bg-primary/5 border-b border-primary/10">
          <CardTitle className="text-lg flex items-center gap-2">
            <LayoutGrid className="text-primary" size={20} />
            Nova Turma
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form 
            onSubmit={(e) => {
              handleCreate(e);
            }} 
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Nome da Turma</label>
              <Input 
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="ex: Maternal I"
                className="rounded-2xl bg-gray-50 border-none h-12"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Descrição / Faixa Etária</label>
              <Input 
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="ex: 2 a 3 anos"
                className="rounded-2xl bg-gray-50 border-none h-12"
              />
            </div>
            <div className="md:col-span-2">
              <Button 
                type="submit"
                disabled={isSubmitting} 
                className="w-full py-6 rounded-2xl bg-primary hover:bg-primary/90 font-bold"
              >
                {isSubmitting ? 'Criando...' : 'Adicionar Turma'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {classes.map(c => (
          <Card key={c.id} className="rounded-3xl border-none card-shadow bg-white p-4">
            {editingId === c.id ? (
              <div className="space-y-3 w-full">
                <Input 
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="rounded-xl bg-gray-50 border-none h-10 text-sm"
                  placeholder="Nome da turma"
                />
                <Input 
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  className="rounded-xl bg-gray-50 border-none h-10 text-sm"
                  placeholder="Descrição"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => handleUpdate(c.id)} className="flex-1 bg-primary text-white rounded-xl">
                    <Save size={16} className="mr-2" /> Salvar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="rounded-xl">
                    <X size={16} />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-center w-full">
                <div>
                  <h4 className="font-bold text-gray-800">{c.name}</h4>
                  <p className="text-xs text-gray-400">{c.description || 'Sem descrição'}</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => startEditing(c)} className="text-gray-300 hover:text-primary rounded-xl">
                    <Edit2 size={18} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(c.id)} className="text-gray-300 hover:text-destructive rounded-xl">
                    <Trash2 size={18} />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
