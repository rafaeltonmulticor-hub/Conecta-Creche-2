import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { User, UserRole } from '../../types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Trash2, UserPlus, Shield, User as UserIcon, Mail, Key, Baby, Edit2, X, Save, PlusCircle, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';

function UserListItem({ user, onEdit, onDelete, onToggleStatus }: { user: User, onEdit: (u: User) => void, onDelete: (id: string, name: string) => void, onToggleStatus: (u: User) => void }) {
  return (
    <Card className="rounded-3xl border-none card-shadow overflow-hidden hover:shadow-lg transition-shadow">
      <CardContent className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${
            user.role === 'admin' ? 'bg-primary/10 text-primary' : 
            user.role === 'monitor' ? 'bg-secondary/10 text-secondary' : 
            'bg-accent/20 text-accent-foreground'
          }`}>
            {user.role === 'admin' ? '🛡️' : user.role === 'parent' ? '🏠' : '🏫'}
          </div>
          <div>
            <p className="text-sm font-bold text-gray-800">{user.name}</p>
            <p className="text-[10px] text-gray-400 font-medium">{user.email}</p>
            {user.childName && (
              <p className="text-[10px] text-primary font-bold mt-0.5">👶 {user.childName}</p>
            )}
            <div className="flex gap-1 mt-1 items-center">
              <Badge variant="secondary" className="text-[9px] px-2 py-0 rounded-full uppercase font-bold tracking-tighter">
                {user.role}
              </Badge>
              <Badge 
                variant="outline" 
                className={`text-[9px] px-2 py-0 rounded-full uppercase font-bold tracking-tighter ${
                  user.active ? 'bg-green-50 text-green-600 border-green-200' : 'bg-amber-50 text-amber-600 border-amber-200'
                }`}
              >
                {user.active ? 'Ativo' : 'Inativo'}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => onToggleStatus(user)}
            className={`rounded-xl transition-colors ${user.active ? 'text-green-500 hover:bg-green-50' : 'text-amber-500 hover:bg-amber-50'}`}
            title={user.active ? 'Desativar Usuário' : 'Ativar Usuário'}
          >
            <Shield size={18} className={user.active ? 'fill-green-500/20' : ''} />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => onEdit(user)}
            className="text-gray-300 hover:text-primary hover:bg-primary/10 rounded-xl"
          >
            <Edit2 size={18} />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => onDelete(user.uid, user.name)}
            className="text-gray-300 hover:text-destructive hover:bg-destructive/10 rounded-xl"
          >
            <Trash2 size={18} />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function UserManagement() {
  const { user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [children, setChildren] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [showNewChildInput, setShowNewChildInput] = useState(false);
  const [pendingChildren, setPendingChildren] = useState<{id?: string, name: string, class_id?: string, birth_date?: string, isNew: boolean}[]>([]);
  const [currentNewChild, setCurrentNewChild] = useState('');
  const [currentNewChildClassId, setCurrentNewChildClassId] = useState('');
  const [currentNewChildBirthDate, setCurrentNewChildBirthDate] = useState('');
  const [role, setRole] = useState<string>('parent');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit states
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<string>('parent');
  const [editPendingChildren, setEditPendingChildren] = useState<{id?: string, name: string, class_id?: string, birth_date?: string, isNew: boolean}[]>([]);
  const [editPassword, setEditPassword] = useState('');
  const [editShowNewChildInput, setEditShowNewChildInput] = useState(false);
  const [editCurrentNewChild, setEditCurrentNewChild] = useState('');
  const [editCurrentNewChildClassId, setEditCurrentNewChildClassId] = useState('');
  const [editCurrentNewChildBirthDate, setEditCurrentNewChildBirthDate] = useState('');
  const [userToDelete, setUserToDelete] = useState<{uid: string, name: string} | null>(null);

  useEffect(() => {
    // Super Admin pode ver tudo, os demais precisam do schoolId
    if (user?.role === 'super_admin' || user?.schoolId) {
      fetchUsers();
      fetchChildren();
      fetchClasses();
    }
  }, [user?.schoolId, user?.role]);

  useEffect(() => {
    const event = new CustomEvent('modal-state-change', { 
      detail: { isOpen: !!editingUser } 
    });
    window.dispatchEvent(event);
    
    // Lock body scroll when modal is open
    if (editingUser) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    
    return () => {
      document.body.style.overflow = '';
    };
  }, [!!editingUser]);

  const fetchClasses = async () => {
    if (!user?.schoolId) return;
    const { data } = await supabase
      .from('classes')
      .select('id, name')
      .eq('school_id', user.schoolId)
      .order('name');
    setClasses(data || []);
  };

  const fetchChildren = async () => {
    if (!user?.schoolId) return;
    try {
      // 1. Busca todas as crianças da escola e seus relacionamentos em uma única query
      // Nota: Usamos a relação definida pela FK na tabela parent_child_relationships
      const { data: childrenData, error: fetchError } = await supabase
        .from('children')
        .select('id, name, parent_uids, parent_child_relationships(parent_id)')
        .eq('school_id', user.schoolId)
        .order('name');
      
      if (fetchError) {
        // Fallback para query simples se o join falhar por falta de PK/FK exposta
        const { data: simpleData } = await supabase
          .from('children')
          .select('id, name, parent_uids')
          .eq('school_id', user.schoolId)
          .order('name');
        
        if (!simpleData) return;

        const { data: rels } = await supabase
          .from('parent_child_relationships')
          .select('child_id');
        
        const relIds = new Set(rels?.map(r => r.child_id) || []);
        
        const processed = simpleData.map(c => ({
          ...c,
          isOrphan: (!c.parent_uids || c.parent_uids.length === 0) && !relIds.has(c.id)
        }));
        setChildren(processed);
        return;
      };

      if (!childrenData || childrenData.length === 0) {
        setChildren([]);
        return;
      }

      // 2. Processamento de Orfandade baseado na query única
      const processedChildren = childrenData.map(c => {
        const rels = (c as any).parent_child_relationships || [];
        const hasRelTableRecord = rels.length > 0;
        const hasParentUids = c.parent_uids && Array.isArray(c.parent_uids) && c.parent_uids.length > 0;
        
        return {
          ...c,
          isOrphan: !hasRelTableRecord && !hasParentUids
        };
      });

      setChildren(processedChildren);
    } catch (error) {
      // Silencioso
    }
  };

  const fetchUsers = async () => {
    if (!user?.schoolId) return;
    try {
      // 1. Busca básica de perfis
      let query = supabase
        .from('profiles')
        .select('id, name, email, role, school_id, photo_url, child_name')
        .neq('role', 'super_admin');

      if (user?.role !== 'super_admin') {
        query = query.eq('school_id', user.schoolId);
      }

      const { data, error } = await query;
      
      if (error) {
        toast.error('Erro ao carregar usuários');
      } else {
        const mappedUsers: User[] = (data || []).map(u => ({
          uid: u.id,
          name: u.name || 'Sem nome',
          email: u.email || '',
          role: (u.role?.toLowerCase().trim() as UserRole) || 'parent',
          schoolId: u.school_id || '',
          photoUrl: u.photo_url || '',
          childName: u.child_name || '',
          active: true
        }));

        setUsers(mappedUsers);
      }
    } catch (err) {
      // Erro inesperado em fetchUsers
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name || !email || !password) {
      toast.error('Preencha todos os campos');
      return;
    }

    setIsSubmitting(true);
    try {
      const schoolId = user?.schoolId;
      if (!schoolId && role !== 'super_admin') {
        throw new Error('Identificador da escola não encontrado. Logout e Login necessários.');
      }
      
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
          name,
          role,
          school_id: schoolId
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erro ao criar usuário');
      }

      const { user: createdUser } = await response.json();
      const userId = createdUser.id;

      // 3. Processar crianças pendentes
      const finalChildIds: string[] = [];
      const childNames: string[] = [];

      for (const child of pendingChildren) {
        if (child.isNew) {
          const { data: childData, error: childError } = await supabase
            .from('children')
            .insert([{
              name: child.name.trim(),
              school_id: schoolId,
              class_id: child.class_id || null,
              birth_date: child.birth_date || null,
              parent_uids: [userId]
            }])
            .select()
            .single();
          
          if (childError) throw childError;
          
          if (childData) {
            finalChildIds.push(childData.id);
            childNames.push(childData.name);
          }
        } else if (child.id) {
          // Validação: Verificar se a criança já tem outro responsável
          const { data: existingChild } = await supabase
            .from('children')
            .select('parent_uids')
            .eq('id', child.id)
            .single();
          
          if (existingChild?.parent_uids && existingChild.parent_uids.length > 0) {
             throw new Error(`A criança ${child.name} já possui outro responsável vinculado.`);
          }

          finalChildIds.push(child.id);
          childNames.push(child.name);
        }
      }

      // 4. Vincular crianças se for pai
      if (role === 'parent') {
        if (childNames.length > 0) {
          await supabase.from('profiles').update({ child_name: childNames.join(', ') }).eq('id', userId);
        }

        if (finalChildIds.length > 0) {
          const relationships = finalChildIds.map(childId => ({
            parent_id: userId,
            child_id: childId
          }));
          
          const { error: relError } = await supabase.from('parent_child_relationships').insert(relationships);
          if (relError) throw relError;
          
          for (const childId of finalChildIds) {
            // Regra: Uma criança pertence a apenas UM responsável (substituir uids)
            await supabase.from('children').update({ parent_uids: [userId] }).eq('id', childId);
          }
        }
      }
      
      toast.success(`Usuário ${name} criado com sucesso!`);
      setName('');
      setEmail('');
      setPassword('');
      setSelectedChildId('');
      setShowNewChildInput(false);
      setPendingChildren([]);
      setCurrentNewChild('');
      setRole('parent');
      
      await fetchUsers();
      await fetchChildren();
      
    } catch (error: any) {
      toast.error(error.message || 'Erro ao criar usuário');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isChildLinkedToAnotherParent = (child: any, currentParentId?: string) => {
    if (!child) return true;
    
    // Consideramos apenas IDs válidos (strings não vazias)
    const activeParentUids = (child.parent_uids || []).filter((id: string) => typeof id === 'string' && id.length > 0);
    
    const noUids = activeParentUids.length === 0;
    if (noUids) return false;

    // Se tem IDs, verificamos se o currentParentId está entre eles
    if (currentParentId) {
      const otherParents = activeParentUids.filter((id: string) => id !== currentParentId);
      return otherParents.length > 0;
    }

    // Se não informamos currentParentId e tem IDs, ela está vinculada a alguém
    return activeParentUids.length > 0;
  };

  const getAvailableChildrenForParent = (parentId?: string) => {
    const available = children.filter(c => !isChildLinkedToAnotherParent(c, parentId));

    // LOG DE AUDITORIA (conforme solicitado pelo usuário para depuração do select "Vincular Crianças")
    if (!parentId) {
      console.log('CRIANÇAS DISPONÍVEIS PARA NOVO PARENT:', available.map(c => ({ 
        name: c.name, 
        parent_uids: c.parent_uids, 
        isOrphan: c.isOrphan 
      })));
    }

    return available;
  };

  const handleEditClick = (user: any) => {
    setEditingUser(user);
    setEditName(user.name || '');
    setEditEmail(user.email || '');
    setEditRole(user.role || 'parent');
    
    // Buscar todas as crianças vinculadas
    const linkedChildren = children.filter(c => c.parent_uids?.includes(user.uid));
    setEditPendingChildren(linkedChildren.map(c => ({ id: c.id, name: c.name, isNew: false })));
    
    setEditPassword(''); 
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;
    if (!editName || !editEmail) {
      toast.error('Nome e E-mail são obrigatórios');
      return;
    }

    const finalChildren = editPendingChildren || [];
    console.log('--- INICIANDO ATUALIZAÇÃO DE USUÁRIO ---');
    console.log('USUÁRIO:', editingUser.uid);
    console.log('CRIANÇAS SELECIONADAS FINAL:', finalChildren);

    setIsSubmitting(true);
    try {
      // 1. Identificar crianças atualmente vinculadas ao banco
      const { data: relsForSync } = await supabase.from('parent_child_relationships').select('child_id').eq('parent_id', editingUser.uid);
      const { data: childrenWithUid } = await supabase.from('children').select('id').contains('parent_uids', [editingUser.uid]);
      
      const oldChildIds = Array.from(new Set([
        ...(relsForSync?.map(r => r.child_id) || []),
        ...(childrenWithUid?.map(c => c.id) || [])
      ]));
      
      console.log('CRIANÇAS ANTIGAS:', oldChildIds);

      // 2. BLOCO DE DESVINCULAÇÃO TOTAL (Mandatório se role não for parent ou lista vazia)
      if (editRole !== 'parent' || finalChildren.length === 0) {
        console.log('ENTROU NO BLOCO DESVINCULAÇÃO TOTAL (VIA RPC)');
        const { error: rpcError } = await supabase.rpc('desvincular_todas_criancas_do_parent', {
          p_parent_id: editingUser.uid
        });
        
        if (rpcError) throw rpcError;

        await supabase.from('profiles').update({
          name: editName,
          email: editEmail,
          role: editRole,
          child_name: null,
          active: editingUser.active,
          updated_at: new Date().toISOString()
        }).eq('id', editingUser.uid);

        console.log('DESVINCULAÇÃO TOTAL CONCLUÍDA.');
        toast.success('Usuário atualizado e desvinculado!');
        await fetchUsers();
        await fetchChildren();
        setEditingUser(null);
        return;
      }

      // 3. Identificar Diferenças (Removidas, Mantidas, Novas)
      const currentSelectedIds = finalChildren.filter(c => !c.isNew).map(c => c.id as string);
      const removedChildIds = oldChildIds.filter(id => !currentSelectedIds.includes(id));
      const addedChildren = finalChildren.filter(c => c.isNew || !oldChildIds.includes(c.id as string));
      
      console.log('CRIANÇAS REMOVIDAS:', removedChildIds);
      console.log('CRIANÇAS PARA ADICIONAR/MANTER:', finalChildren.map(c => c.name));

      // 4. PROCESSAR REMOÇÕES (Desvinculação Parcial)
      for (const childId of removedChildIds) {
        console.log(`DESVINCULANDO CRIANÇA REMOVIDA: ${childId}`);
        
        // A) Remover da tabela de junção
        await supabase.from('parent_child_relationships')
          .delete()
          .eq('parent_id', editingUser.uid)
          .eq('child_id', childId);
        
        // B) Buscar estado atual da criança no banco para decidir se deleta ou atualiza array
        const { data: childData } = await supabase.from('children').select('parent_uids').eq('id', childId).single();
        if (childData) {
          const currentUids = childData.parent_uids || [];
          const updatedUids = currentUids.filter((id: string) => id !== editingUser.uid);
          
          if (updatedUids.length === 0) {
            console.log(`Criança ${childId} ficou sem responsáveis. DELETANDO.`);
            await supabase.from('children').delete().eq('id', childId);
          } else {
            console.log(`Criança ${childId} ainda tem outros responsáveis. ATUALIZANDO ARRAY.`);
            await supabase.from('children').update({ parent_uids: updatedUids }).eq('id', childId);
          }
        }
      }

      // 5. PROCESSAR ADIÇÕES E MANUTENÇÃO
      const finalActualChildIds: string[] = [];
      for (const child of finalChildren) {
        let cid = child.id;

        if (child.isNew) {
          console.log(`CRIANDO NOVA CRIANÇA: ${child.name}`);
          const { data: newC, error: nErr } = await supabase.from('children').insert([{
            name: child.name,
            school_id: editingUser.schoolId,
            class_id: child.class_id || null,
            birth_date: child.birth_date || null,
            parent_uids: [editingUser.uid]
          }]).select().single();
          
          if (nErr) throw nErr;
          cid = newC.id;
        } else if (cid && !oldChildIds.includes(cid)) {
          console.log(`VINCULANDO CRIANÇA EXISTENTE: ${child.name}`);
          // Garantir exclusividade conforme regra do negócio (opcional, dependendo da necessidade do app)
          const { data: cCheck } = await supabase.from('children').select('parent_uids').eq('id', cid).single();
          const others = (cCheck?.parent_uids || []).filter((id: string) => id !== editingUser.uid);
          if (others.length > 0) {
            console.warn(`Aviso: Criança ${child.name} já tinha outros responsáveis. Adicionando este.`);
          }
        }

        if (cid) {
          finalActualChildIds.push(cid);
          // Garantir vínculo na tabela de junção
          await supabase.from('parent_child_relationships').upsert({
            parent_id: editingUser.uid,
            child_id: cid
          }, { onConflict: 'parent_id,child_id' });
        }
      }

      // 6. Sincronização Final de parent_uids para as crianças mantidas/novas
      for (const cid of finalActualChildIds) {
        const { data: r } = await supabase.from('parent_child_relationships').select('parent_id').eq('child_id', cid);
        const uids = r?.map(rel => rel.parent_id) || [];
        await supabase.from('children').update({ parent_uids: uids }).eq('id', cid);
      }

      // 7. Atualizar Perfil Final
      const finalChildNames = finalChildren.map(c => c.name).join(', ');
      await supabase.from('profiles').update({
        name: editName,
        email: editEmail,
        role: editRole,
        child_name: finalChildNames,
        active: editingUser.active,
        updated_at: new Date().toISOString()
      }).eq('id', editingUser.uid);

      toast.success('Usuário atualizado com sucesso!');
      await fetchUsers();
      await fetchChildren();
      setEditingUser(null);
    } catch (error: any) {
      console.error('ERRO NO UPDATE USER:', error);
      toast.error(error.message || 'Erro ao atualizar usuário');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleUserStatus = async (user: User) => {
    toast.info('Funcionalidade de status requer atualização do banco de dados.');
    /* 
    try {
      const newStatus = !user.active;
      const { error } = await supabase
        .from('profiles')
        .update({ active: newStatus })
        .eq('id', user.uid);

      if (error) throw error;
      
      toast.success(`Usuário ${newStatus ? 'ativado' : 'desativado'} com sucesso!`);
      fetchUsers();
    } catch (err) {
      console.error('Error toggling user status:', err);
      toast.error('Erro ao alterar status do usuário');
    }
    */
  };

  const handleDeleteUser = (uid: string, userName: string) => {
    setUserToDelete({ uid, name: userName });
  };

  const executeDeleteUser = async () => {
    if (!userToDelete) return;
    const { uid } = userToDelete;
    setIsSubmitting(true);

    try {
      // 1. Buscar todas as crianças que têm QUALQUER vínculo com este pai
      const { data: rels } = await supabase
        .from('parent_child_relationships')
        .select('child_id')
        .eq('parent_id', uid);
      
      const { data: childrenWithUid } = await supabase
        .from('children')
        .select('id')
        .contains('parent_uids', [uid]);

      const affectedChildIds = new Set([
        ...(rels?.map(r => r.child_id) || []),
        ...(childrenWithUid?.map(c => c.id) || [])
      ]);

      // 2. Processar cada criança afetada para garantir que não fiquem órfãs
      for (const childId of affectedChildIds) {
        // Buscar TODOS os outros responsáveis desta criança (via tabela de relações)
        const { data: otherRels } = await supabase
          .from('parent_child_relationships')
          .select('parent_id')
          .eq('child_id', childId)
          .neq('parent_id', uid);

        // Buscar a lista atual de parent_uids da criança para garantir sincronia
        const { data: childData } = await supabase
          .from('children')
          .select('parent_uids')
          .eq('id', childId)
          .single();

        const currentUids = childData?.parent_uids || [];
        const uidsInRels = otherRels?.map(r => r.parent_id) || [];
        
        // Unificar fontes de verdade para encontrar responsáveis restantes
        const remainingParentIds = Array.from(new Set([
          ...uidsInRels,
          ...currentUids.filter(id => id !== uid)
        ]));

        if (remainingParentIds.length === 0) {
          // REGRA DE OURO: Se não restou NENHUM responsável, a criança é excluída (exclusão em cascata manual)
          await supabase.from('children').delete().eq('id', childId);
        } else {
          // Se restaram outros, apenas limpamos o rastro do pai excluído no array
          await supabase.from('children').update({ parent_uids: remainingParentIds }).eq('id', childId);
        }
      }

      // 3. Limpar a tabela de relacionamentos (garantir remoção do vínculo do pai atual)
      await supabase.from('parent_child_relationships').delete().eq('parent_id', uid);

      // 4. Limpar referências em chat, diários e galeria
      await supabase.from('community_chat').update({ sender_id: null }).eq('sender_id', uid);
      await supabase.from('diary_entries').update({ teacher_id: null }).eq('teacher_id', uid);
      await supabase.from('gallery_photos').update({ uploaded_by: null }).eq('uploaded_by', uid);

      try {
        await supabase.from('private_messages')
          .delete()
          .contains('participants', [uid]);
      } catch (e) {
        // Silencioso
      }
      
      // 5. Deletar do Auth e Profile via API do servidor
      const deleteResponse = await fetch(`/api/admin/users/${uid}`, {
        method: 'DELETE',
      });
      
      if (!deleteResponse.ok) {
        const errorData = await deleteResponse.json();
        throw new Error(errorData.error || 'Erro ao deletar usuário do sistema');
      }

      toast.success('Usuário e dependentes sem responsáveis removidos com sucesso.');
      setUserToDelete(null);
      fetchUsers();
      fetchChildren();
    } catch (error: any) {
      toast.error('Erro ao remover usuário.');
    } finally {
      setIsSubmitting(false);
    }
  };

    return (
      <div className="flex flex-col gap-8 pb-24">
      <Card className="rounded-[32px] border-none card-shadow overflow-hidden">
        <CardHeader className="bg-primary/5 border-b border-primary/10">
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="text-primary" size={20} />
            Cadastrar Novo Acesso
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Nome Completo</label>
              <div className="relative">
                <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="ex: João Silva"
                  className="pl-12 rounded-2xl bg-gray-50 border-none"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">E-mail / Login</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="ex: joao@creche.com"
                  className="pl-12 rounded-2xl bg-gray-50 border-none"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Senha Provisória</label>
              <div className="relative">
                <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-12 rounded-2xl bg-gray-50 border-none"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Tipo de Acesso</label>
              <Select value={role} onValueChange={(v: string) => setRole(v)}>
                <SelectTrigger className="rounded-2xl bg-gray-50 border-none h-[52px]">
                  <SelectValue placeholder="Selecione o cargo" />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-none shadow-xl">
                  <SelectItem value="parent">👨‍👩‍👧‍👦 Pai / Responsável</SelectItem>
                  <SelectItem value="monitor">👩‍🏫 Monitor(a)</SelectItem>
                  <SelectItem value="admin">🛡️ Administrador</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {role === 'parent' && (
              <div className="md:col-span-2 space-y-4 p-5 bg-primary/5 rounded-[32px] border border-primary/10">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Baby className="text-primary" size={18} />
                    <label className="text-xs font-bold text-primary uppercase tracking-wider">Vincular Crianças</label>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowNewChildInput(!showNewChildInput)}
                    className={`h-8 w-8 rounded-full p-0 transition-all ${showNewChildInput ? 'bg-primary text-white rotate-45' : 'bg-primary/10 text-primary hover:bg-primary/20'}`}
                    title={showNewChildInput ? 'Fechar' : 'Cadastrar nova criança'}
                  >
                    <PlusCircle size={20} />
                  </Button>
                </div>

                <div className="space-y-3">
                  {showNewChildInput ? (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col gap-3 p-4 bg-white rounded-2xl shadow-sm border border-primary/10"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-gray-400 uppercase ml-1">Nome da Criança</label>
                          <Input 
                            value={currentNewChild}
                            onChange={e => setCurrentNewChild(e.target.value)}
                            placeholder="Nome completo..."
                            className="rounded-xl bg-gray-50 border-none h-10 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-gray-400 uppercase ml-1">Turma</label>
                          <Select value={currentNewChildClassId} onValueChange={setCurrentNewChildClassId}>
                            <SelectTrigger className="rounded-xl bg-gray-50 border-none h-10 text-sm">
                              <SelectValue placeholder="Selecione a turma">
                                {classes.find(c => c.id === currentNewChildClassId)?.name}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-none shadow-xl">
                              {classes.map(c => (
                                <SelectItem key={c.id} value={c.id || ''}>{c.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <label className="text-[9px] font-bold text-gray-400 uppercase ml-1">Data de Nascimento</label>
                          <Input 
                            type="date"
                            value={currentNewChildBirthDate}
                            onChange={e => setCurrentNewChildBirthDate(e.target.value)}
                            className="rounded-xl bg-gray-50 border-none h-10 text-sm"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 pt-1">
                        <Button 
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setShowNewChildInput(false);
                            setCurrentNewChild('');
                            setCurrentNewChildClassId('');
                            setCurrentNewChildBirthDate('');
                          }}
                          className="flex-1 h-10 rounded-xl text-xs font-bold"
                        >
                          Cancelar
                        </Button>
                        <Button 
                          type="button"
                          onClick={() => {
                            if (currentNewChild.trim() && currentNewChildClassId) {
                              setPendingChildren([...pendingChildren, { 
                                name: currentNewChild.trim(), 
                                class_id: currentNewChildClassId,
                                birth_date: currentNewChildBirthDate,
                                isNew: true 
                              }]);
                              setCurrentNewChild('');
                              setCurrentNewChildClassId('');
                              setCurrentNewChildBirthDate('');
                              setShowNewChildInput(false);
                            } else {
                              toast.error('Nome e Turma são obrigatórios');
                            }
                          }}
                          className="flex-1 h-10 rounded-xl bg-primary text-white text-xs font-bold"
                        >
                          Confirmar
                        </Button>
                      </div>
                    </motion.div>
                  ) : (
            <div className="flex gap-2">
              <Select 
                value={selectedChildId} 
                onValueChange={(id: string) => {
                  if (id === 'none') {
                    setPendingChildren([]);
                    setSelectedChildId('');
                    return;
                  }
                  const child = children.find(c => c.id === id);
                  if (child) {
                    if (isChildLinkedToAnotherParent(child)) {
                      toast.error('Esta criança já possui outro responsável vinculado.');
                      setSelectedChildId('');
                      return;
                    }
                    if (!pendingChildren.find(p => p.id === id)) {
                      setPendingChildren([...pendingChildren, { id: child.id, name: child.name, isNew: false }]);
                    }
                  }
                  setSelectedChildId('');
                }}
              >
                <SelectTrigger className="rounded-2xl bg-white border-none h-[52px] shadow-sm flex-1">
                  <SelectValue placeholder={getAvailableChildrenForParent().length === 0 ? "Nenhuma criança disponível" : "Vincular a uma criança..."} />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-none shadow-xl">
                  {getAvailableChildrenForParent().length > 0 && (
                    <SelectItem value="none" className="text-red-500 font-bold border-b border-gray-50 mb-1">
                      ❌ Nenhuma criança (Desvincular)
                    </SelectItem>
                  )}
                  {getAvailableChildrenForParent()
                    .filter(c => !pendingChildren.find(p => p.id === c.id))
                    .map(c => (
                      <SelectItem key={c.id || 'empty'} value={c.id || ''} disabled={!!pendingChildren.find(p => p.id === c.id)}>
                        <span>👶 {c.name}</span>
                      </SelectItem>
                    ))}
                  {getAvailableChildrenForParent().length === 0 && (
                            <div className="p-4 text-[10px] text-gray-400 text-center font-medium">
                              Todas as crianças já possuem responsáveis.<br/>Use o <span className="text-primary font-bold">+</span> para criar uma nova.
                            </div>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {pendingChildren.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {pendingChildren.map((child, idx) => (
                        <Badge 
                          key={`pending-child-${idx}`} 
                          className="bg-white text-primary border border-primary/20 py-2 px-4 rounded-2xl flex gap-3 items-center shadow-sm animate-in fade-in zoom-in duration-200"
                        >
                          <span className="text-sm font-bold">👶 {child.name}</span>
                          {child.isNew && (
                            <div className="flex items-center gap-1">
                              <span className="text-[8px] bg-primary/10 px-1.5 py-0.5 rounded text-primary uppercase">Novo</span>
                              <span className="text-[8px] bg-secondary/10 px-1.5 py-0.5 rounded text-secondary uppercase">
                                {classes.find(c => c.id === child.class_id)?.name || 'Turma'}
                              </span>
                            </div>
                          )}
                          <button 
                            type="button"
                            onClick={() => setPendingChildren(pendingChildren.filter((_, i) => i !== idx))}
                            className="text-gray-300 hover:text-red-500 transition-colors"
                          >
                            <X size={16} />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="md:col-span-2 mt-2">
              <Button 
                type="submit"
                disabled={isSubmitting}
                className="w-full py-6 rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold bouncy-hover"
              >
                {isSubmitting ? 'Criando...' : 'Criar Acesso e Notificar'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-8">
        <div className="flex items-center justify-between px-2">
          <div className="flex flex-col">
            <h3 className="text-lg font-bold text-gray-800">Gestão de Usuários</h3>
            <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Controle de acessos e permissões</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="rounded-full px-3 py-1 font-bold">
              {users.length} Total
            </Badge>
          </div>
        </div>

        {/* Monitores Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-2">
            <div className="w-1 h-4 bg-secondary rounded-full" />
            <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Monitores</h4>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {users.filter(u => u.role === 'monitor').map((u, idx) => (
              <UserListItem key={`monitor-${u.uid || idx}`} user={u} onEdit={handleEditClick} onDelete={handleDeleteUser} onToggleStatus={toggleUserStatus} />
            ))}
            {users.filter(u => u.role === 'monitor').length === 0 && (
              <p className="text-xs text-gray-400 italic px-4">Nenhum monitor cadastrado.</p>
            )}
          </div>
        </div>

        {/* Pais Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-2">
            <div className="w-1 h-4 bg-primary rounded-full" />
            <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Pais e Responsáveis</h4>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {users.filter(u => u.role === 'parent').map((u, idx) => (
              <UserListItem key={`parent-${u.uid || idx}`} user={u} onEdit={handleEditClick} onDelete={handleDeleteUser} onToggleStatus={toggleUserStatus} />
            ))}
            {users.filter(u => u.role === 'parent').length === 0 && (
              <p className="text-xs text-gray-400 italic px-4">Nenhum responsável cadastrado.</p>
            )}
          </div>
        </div>

        {/* Admins Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-2">
            <div className="w-1 h-4 bg-gray-400 rounded-full" />
            <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Administradores</h4>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {users.filter(u => u.role === 'admin').map((u, idx) => (
              <UserListItem key={`admin-${u.uid || idx}`} user={u} onEdit={handleEditClick} onDelete={handleDeleteUser} onToggleStatus={toggleUserStatus} />
            ))}
            {users.filter(u => u.role === 'admin').length === 0 && (
              <p className="text-xs text-gray-400 italic px-4">Nenhum administrador cadastrado.</p>
            )}
          </div>
        </div>
      </div>

      {/* Edit User Modal */}
      <AnimatePresence>
        {editingUser && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-lg rounded-[40px] flex flex-col max-h-[90vh] shadow-2xl relative"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-primary/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                    <Edit2 size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-800">Editar Usuário</h3>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">ID: {editingUser.uid.substring(0, 8)}...</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setEditingUser(null)} className="rounded-full">
                  <X size={20} />
                </Button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4">
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Nome Completo</label>
                    <div className="relative">
                      <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                      <Input 
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        className="pl-12 rounded-2xl bg-gray-50 border-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">E-mail / Login</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                      <Input 
                        type="email"
                        value={editEmail}
                        onChange={e => setEditEmail(e.target.value)}
                        className="pl-12 rounded-2xl bg-gray-50 border-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Nova Senha (Opcional)</label>
                    <div className="relative">
                      <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                      <Input 
                        type="password"
                        value={editPassword}
                        onChange={e => setEditPassword(e.target.value)}
                        placeholder="Deixe em branco para manter"
                        className="pl-12 rounded-2xl bg-gray-50 border-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-2">Tipo de Acesso</label>
                    <Select value={editRole} onValueChange={(v: string) => {
                      setEditRole(v);
                    }}>
                      <SelectTrigger 
                        className="rounded-2xl bg-gray-50 border-none h-[52px] w-full pointer-events-auto cursor-pointer z-50"
                      >
                        <SelectValue placeholder="Selecione o cargo" />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl border-none shadow-xl z-[150]">
                        <SelectItem value="parent">👨‍👩‍👧‍👦 Pai / Responsável</SelectItem>
                        <SelectItem value="monitor">👩‍🏫 Monitor(a)</SelectItem>
                        <SelectItem value="admin">🛡️ Administrador</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {editRole === 'parent' && (
                    <div className="space-y-3 p-4 bg-primary/5 rounded-[24px] border border-primary/10">
                      <div className="flex items-center justify-between px-2">
                        <label className="text-[10px] font-bold text-primary uppercase block">Crianças Vinculadas</label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditShowNewChildInput(!editShowNewChildInput)}
                          className={`h-7 w-7 rounded-full p-0 transition-all ${editShowNewChildInput ? 'bg-primary text-white rotate-45' : 'bg-primary/10 text-primary hover:bg-primary/20'}`}
                          title={editShowNewChildInput ? 'Fechar' : 'Cadastrar nova criança'}
                        >
                          <PlusCircle size={16} />
                        </Button>
                      </div>

                      {editShowNewChildInput ? (
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="flex flex-col gap-3 p-4 bg-white rounded-2xl shadow-sm border border-primary/10"
                        >
                          <div className="grid grid-cols-1 gap-3">
                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-gray-400 uppercase ml-1">Nome da Criança</label>
                              <Input 
                                value={editCurrentNewChild}
                                onChange={e => setEditCurrentNewChild(e.target.value)}
                                placeholder="Nome completo..."
                                className="rounded-xl bg-gray-50 border-none h-10 text-sm"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold text-gray-400 uppercase ml-1">Turma</label>
                                <Select value={editCurrentNewChildClassId} onValueChange={setEditCurrentNewChildClassId}>
                                  <SelectTrigger className="rounded-xl bg-gray-50 border-none h-10 text-xs">
                                    <SelectValue placeholder="Turma">
                                      {classes.find(c => c.id === editCurrentNewChildClassId)?.name}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent className="rounded-xl border-none shadow-xl">
                                    {classes.map(c => (
                                      <SelectItem key={c.id} value={c.id || ''}>{c.name}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold text-gray-400 uppercase ml-1">Nascimento</label>
                                <Input 
                                  type="date"
                                  value={editCurrentNewChildBirthDate}
                                  onChange={e => setEditCurrentNewChildBirthDate(e.target.value)}
                                  className="rounded-xl bg-gray-50 border-none h-10 text-[10px]"
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button 
                              type="button"
                              variant="ghost"
                              onClick={() => {
                                setEditShowNewChildInput(false);
                                setEditCurrentNewChild('');
                              }}
                              className="flex-1 h-9 rounded-xl text-xs"
                            >
                              Cancelar
                            </Button>
                            <Button 
                              type="button"
                              onClick={() => {
                                if (editCurrentNewChild.trim() && editCurrentNewChildClassId) {
                                  setEditPendingChildren([...editPendingChildren, { 
                                    name: editCurrentNewChild.trim(), 
                                    class_id: editCurrentNewChildClassId,
                                    birth_date: editCurrentNewChildBirthDate,
                                    isNew: true 
                                  }]);
                                  setEditCurrentNewChild('');
                                  setEditCurrentNewChildClassId('');
                                  setEditCurrentNewChildBirthDate('');
                                  setEditShowNewChildInput(false);
                                } else {
                                  toast.error('Nome e Turma são obrigatórios');
                                }
                              }}
                              className="flex-1 h-9 rounded-xl bg-primary text-white text-xs font-bold"
                            >
                              Adicionar
                            </Button>
                          </div>
                        </motion.div>
                      ) : (
                        <Select value="" onValueChange={(id: string) => {
                          if (id === 'none') {
                            setEditPendingChildren([]);
                            return;
                          }
                          const child = children.find(c => c.id === id);
                          if (child) {
                            if (isChildLinkedToAnotherParent(child, editingUser?.uid)) {
                              toast.error('Esta criança já possui outro responsável vinculado.');
                              return;
                            }
                            if (!editPendingChildren.find(p => p.id === id)) {
                              setEditPendingChildren([...editPendingChildren, { id: child.id, name: child.name, isNew: false }]);
                            }
                          }
                        }}>
                          <SelectTrigger className="rounded-2xl bg-white border-none h-[52px] shadow-sm">
                            <SelectValue placeholder="Vincular criança existente..." />
                          </SelectTrigger>
                          <SelectContent className="rounded-2xl border-none shadow-xl z-[150]">
                            <SelectItem value="none" className="text-red-500 font-bold border-b border-gray-50 mb-1">
                              ❌ Nenhuma criança (Desvincular)
                            </SelectItem>
                            {getAvailableChildrenForParent(editingUser?.uid)
                              .filter(c => !editPendingChildren.find(p => p.id === c.id))
                              .map(c => (
                                <SelectItem key={c.id || 'empty-edit'} value={c.id || ''}>
                                  <span>👶 {c.name}</span>
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      )}

                      {editPendingChildren.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {editPendingChildren.map((child, idx) => (
                            <Badge 
                              key={`edit-child-${idx}`} 
                              className="bg-white text-primary border border-primary/20 py-1.5 px-3 rounded-xl flex gap-2 items-center shadow-sm"
                            >
                              <span className="text-xs font-bold">👶 {child.name}</span>
                              {child.isNew && <span className="text-[8px] bg-primary/10 px-1 py-0.5 rounded text-primary uppercase">Novo</span>}
                              <button 
                                type="button"
                                onClick={() => setEditPendingChildren(editPendingChildren.filter((_, i) => i !== idx))}
                                className="text-gray-300 hover:text-red-500"
                              >
                                <X size={14} />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6 border-t border-gray-100 flex gap-3">
                <Button variant="outline" onClick={() => setEditingUser(null)} className="flex-1 rounded-2xl py-6">
                  Cancelar
                </Button>
                <Button 
                  onClick={handleUpdateUser} 
                  disabled={isSubmitting}
                  className="flex-1 rounded-2xl py-6 bg-primary text-white font-bold flex gap-2"
                >
                  <Save size={18} />
                  {isSubmitting ? 'Salvando...' : 'Salvar Alterações'}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de Confirmação de Exclusão */}
      <AnimatePresence>
        {userToDelete && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4"
            onClick={() => !isSubmitting && setUserToDelete(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 text-center">
                <div className="w-20 h-20 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto mb-6">
                  <AlertTriangle size={40} className="text-destructive" />
                </div>
                
                <h3 className="text-2xl font-bold text-gray-900 mb-2">Confirmar Exclusão</h3>
                <p className="text-gray-500 mb-8">
                  Tem certeza que deseja remover o acesso de <span className="font-bold text-gray-900">{userToDelete.name}</span>? 
                  Esta ação não pode ser desfeita.
                </p>

                <div className="flex gap-3">
                  <Button 
                    variant="outline" 
                    onClick={() => setUserToDelete(null)}
                    disabled={isSubmitting}
                    className="flex-1 rounded-2xl py-6 border-gray-200 hover:bg-gray-50"
                  >
                    Cancelar
                  </Button>
                  <Button 
                    onClick={executeDeleteUser}
                    disabled={isSubmitting}
                    className="flex-1 rounded-2xl py-6 bg-destructive text-white font-bold hover:bg-destructive/90 shadow-lg shadow-destructive/20"
                  >
                    {isSubmitting ? 'Removendo...' : 'Sim, Remover'}
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
