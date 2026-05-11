import React, { useState, useEffect, useRef } from 'react';
import { User as UserIcon, ShieldCheck, Heart, Pill, LogOut, ChevronRight, Users, UserCog, Camera, Save, Phone, MapPin, Stethoscope, AlertCircle, Droplet, FileText, X, Plus, Baby, Mail, Key } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { uploadFile } from '../../lib/storage';
import { Child, Medication } from '../../types';
import { toast } from 'sonner';

export function Profile() {
  const { user, logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [child, setChild] = useState<Child | null>(null);
  const [school, setSchool] = useState<any | null>(null);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showPickupsManager, setShowPickupsManager] = useState(false);
  const [selectedPickupPerson, setSelectedPickupPerson] = useState<any | null>(null);
  const [isAddingPickup, setIsAddingPickup] = useState(false);
  const [newPickup, setNewPickup] = useState({ fullName: '', cpf: '', phone: '' });
  
  // Form states
  const [profileData, setProfileData] = useState({
    name: user?.name || '',
    address: user?.address || '',
    phone: user?.phone || '',
    pediatricianName: user?.pediatricianName || '',
    pediatricianPhone: user?.pediatricianPhone || '',
    emergencyNumbers: user?.emergencyNumbers || '',
  });

  const [childData, setChildData] = useState({
    name: user?.childName || '',
    allergies: user?.allergies || '',
    bloodType: user?.bloodType || '',
    authorizedPickups: user?.authorizedPickups || [] as any[],
  });

  const isStaff = user?.role === 'admin' || user?.role === 'monitor';
  const isSchoolAdmin = user?.role === 'admin';
  const isParent = user?.role === 'parent';

  useEffect(() => {
    const fetchChildData = async () => {
      if (user && isParent) {
        try {
          const { data: childData, error } = await supabase
            .from('children')
            .select('*')
            .contains('parent_uids', [user.uid])
            .limit(1)
            .single();

          if (childData) {
            setChild({
              id: childData.id,
              name: childData.name,
              schoolId: childData.school_id,
              photoUrl: childData.photo_url,
              authorizedPickups: childData.authorized_pickups || [],
              parentUids: childData.parent_uids || [],
              bloodType: childData.blood_type,
              allergies: childData.allergies,
              lastUpdated: childData.created_at,
              pickupsUpdatedAt: childData.pickups_updated_at
            });
            fetchMedications(childData.id);
          } else {
            // Fallback to profile data if no child record exists yet
            setChild({
              id: user.uid,
              name: user.childName || 'Pequeno(a)',
              schoolId: user.schoolId || '',
              photoUrl: user.photoUrl,
              authorizedPickups: user.authorizedPickups || [],
              parentUids: [user.uid],
              bloodType: user.bloodType,
              allergies: user.allergies,
              lastUpdated: new Date().toISOString(),
              pickupsUpdatedAt: user.pickupsUpdatedAt
            });
          }
        } catch (err) {
          console.error('Error fetching child data:', err);
        }
      }
    };

    fetchChildData();
    if (user?.schoolId) {
      fetchSchool();
    }
  }, [user, isParent]);

  const fetchSchool = async () => {
    if (!user?.schoolId) return;
    try {
      const { data, error } = await supabase
        .from('schools')
        .select('*, plans(*)')
        .eq('id', user.schoolId)
        .single();
      if (!error && data) {
        setSchool(data);
      }
    } catch (error) {
      console.error('Error fetching school:', error);
    }
  };

  const fetchMedications = async (childId?: string) => {
    const targetId = childId || child?.id || user?.uid;
    if (!targetId) return;
    
    try {
      const { data: medsData, error: medsError } = await supabase
        .from('medications')
        .select('*')
        .eq('child_id', targetId);
      
      if (!medsError && medsData) {
        setMedications(medsData.map(m => ({
          id: m.id,
          childId: m.child_id,
          name: m.name,
          dosage: m.dosage,
          schedule: m.schedule,
          active: m.active
        })));
      }
    } catch (error) {
      console.error('Error fetching medications:', error);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      // Update Profile (including child name and other details)
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          name: profileData.name,
          address: profileData.address,
          phone: profileData.phone,
          pediatrician_name: profileData.pediatricianName,
          pediatrician_phone: profileData.pediatricianPhone,
          emergency_numbers: profileData.emergencyNumbers,
          child_name: childData.name,
          blood_type: childData.bloodType,
          allergies: childData.allergies
        })
        .eq('id', user.uid);

      if (profileError) throw profileError;

      toast.success('Informações atualizadas com sucesso!');
      setIsEditing(false);
      // Refresh data
      window.location.reload(); 
    } catch (error: any) {
      console.error('Error saving profile:', error);
      toast.error(error.message || 'Erro ao salvar alterações');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoChange = () => {
    fileInputRef.current?.click();
  };

  const onFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, selecione uma imagem válida.');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5MB.');
      return;
    }

    setIsUploading(true);
    const toastId = toast.loading('Fazendo upload da foto...');

    try {
      const fileName = `${user.uid}-${Date.now()}.${file.name.split('.').pop()}`;
      const publicUrl = await uploadFile(file, 'avatars', fileName);

      // Update profile with new photo URL
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ photo_url: publicUrl })
        .eq('id', user.uid);

      if (updateError) throw updateError;

      toast.success('Foto de perfil atualizada!', { id: toastId });
      // Refresh to show new photo
      window.location.reload();
    } catch (error: any) {
      console.error('Error uploading photo:', error);
      toast.error('Erro ao atualizar foto: ' + error.message, { id: toastId });
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddPickup = async () => {
    if (!newPickup.fullName || !newPickup.cpf || !newPickup.phone) {
      toast.error('Preencha todos os campos da pessoa autorizada');
      return;
    }

    const updatedPickups = [...childData.authorizedPickups, { ...newPickup, id: crypto.randomUUID() }];
    const now = new Date().toISOString();

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          authorized_pickups: updatedPickups,
          pickups_updated_at: now
        })
        .eq('id', user?.uid);

      if (error) throw error;

      setChildData({ ...childData, authorizedPickups: updatedPickups });
      if (child) setChild({ ...child, authorizedPickups: updatedPickups, pickupsUpdatedAt: now });
      setNewPickup({ fullName: '', cpf: '', phone: '' });
      setIsAddingPickup(false);
      toast.success('Pessoa autorizada adicionada com sucesso!');
    } catch (error: any) {
      toast.error('Erro ao adicionar pessoa: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemovePickup = async (id: string) => {
    const updatedPickups = childData.authorizedPickups.filter(p => p.id !== id);
    const now = new Date().toISOString();

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          authorized_pickups: updatedPickups,
          pickups_updated_at: now
        })
        .eq('id', user?.uid);

      if (error) throw error;

      setChildData({ ...childData, authorizedPickups: updatedPickups });
      if (child) setChild({ ...child, authorizedPickups: updatedPickups, pickupsUpdatedAt: now });
      toast.success('Autorização removida.');
    } catch (error: any) {
      toast.error('Erro ao remover: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (showPrivacy) {
    return (
      <div className="flex flex-col px-6 py-4 pb-32">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-4 mb-2">
          <Button variant="ghost" size="icon" onClick={() => setShowPrivacy(false)} className="rounded-full">
            <ChevronRight className="rotate-180" />
          </Button>
          <h2 className="text-xl font-bold text-gray-800">Privacidade e Dados</h2>
        </div>
        
        <Card className="rounded-[32px] border-none card-shadow overflow-hidden">
          <CardContent className="p-8 space-y-6">
            <div className="flex items-center gap-3 text-primary">
              <ShieldCheck size={32} />
              <h3 className="text-lg font-bold">Termos de Uso e Privacidade</h3>
            </div>
            
            <div className="space-y-4 text-sm text-gray-600 leading-relaxed">
              <p>
                O aplicativo <strong>Conecta Creche</strong> foi desenvolvido para facilitar a comunicação entre o(a)s responsáveis e a instituição de ensino, garantindo a segurança e o acompanhamento em tempo real das atividades do(a)s pequeno(a)s.
              </p>
              <p className="font-bold text-gray-800">1. Coleta de Dados</p>
              <p>
                Coletamos informações pessoais como nome, e-mail, telefone, endereço e dados de saúde do(a) pequeno(a) (alergias, medicamentos, tipo sanguíneo) apenas para fins de cuidado e segurança dentro do ambiente escolar.
              </p>
              <p className="font-bold text-gray-800">2. Segurança das Informações</p>
              <p>
                Todos os dados são armazenados de forma segura e criptografada. O acesso é restrito ao(a)s responsáveis legais e à equipe autorizada da creche. Não compartilhamos dados com terceiros para fins comerciais.
              </p>
              <p className="font-bold text-gray-800">3. Responsabilidade do(a)s Responsáveis</p>
              <p>
                É de inteira responsabilidade do(a)s responsáveis manter as informações de saúde e pessoas autorizadas atualizadas. O app registra a data da última alteração para fins de auditoria.
              </p>
              <p className="font-bold text-gray-800">4. Uso de Imagens</p>
              <p>
                As fotos postadas na galeria e no diário são de uso exclusivo da comunidade escolar e não devem ser baixadas ou compartilhadas em redes sociais externas sem autorização prévia.
              </p>
              <p className="font-bold text-gray-800">5. Neutralidade e Respeito</p>
              <p>
                Em conformidade com as melhores práticas de inclusão e para resguardo jurídico da instituição e do(a)s usuário(a)s, todas as referências a pessoas e crianças no sistema utilizam linguagem neutra ou flexão de gênero (o/a). Este aplicativo não realiza distinções baseadas em orientação sexual ou identidade de gênero, focando exclusivamente no bem-estar e desenvolvimento pedagógico.
              </p>
            </div>
            
            <Button onClick={() => setShowPrivacy(false)} className="w-full py-6 rounded-2xl bg-primary text-white font-bold">
              Entendi e Aceito
            </Button>
          </CardContent>
        </Card>
      </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col px-6 py-4 pb-32">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-3 py-6">
        <div className="relative group">
          <Avatar className="h-28 w-28 border-4 border-primary/20 shadow-xl transition-transform group-hover:scale-105">
            <AvatarImage src={isStaff ? user?.photoUrl : (child?.photoUrl || 'https://picsum.photos/seed/child/200/200')} />
            <AvatarFallback className="bg-primary/10 text-primary text-3xl font-bold">
              {isStaff ? user?.name.charAt(0) : (child?.name.charAt(0) || 'C')}
            </AvatarFallback>
          </Avatar>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={onFileSelected} 
            accept="image/*" 
            className="hidden" 
          />
          <button 
            type="button"
            onClick={handlePhotoChange}
            className="absolute bottom-0 right-0 w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg border border-gray-100 text-primary hover:bg-primary hover:text-white transition-all z-10"
          >
            <Camera size={20} />
          </button>
        </div>
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800">{isStaff ? user?.name : (child?.name || 'Carregando...')}</h2>
          <p className="text-sm text-gray-500 font-medium">
            {isSchoolAdmin ? `Gestor: ${school?.name || 'Minha Creche'}` : isStaff ? `Equipe: ${user?.role}` : `Maternal I | ${school?.name || 'Creche'}`}
          </p>
          {child?.lastUpdated && isParent && (
            <p className="text-[10px] text-gray-400 mt-1 font-bold uppercase tracking-widest">
              Última atualização: {new Date(child.lastUpdated).toLocaleDateString('pt-BR')}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-sm font-bold text-gray-800 uppercase tracking-widest">
            {isEditing ? 'Editando Informações' : 'Dados do Perfil'}
          </h3>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => isEditing ? handleSave() : setIsEditing(true)}
            className={`rounded-xl font-bold text-xs ${isEditing ? 'text-primary bg-primary/10' : 'text-gray-400'}`}
            disabled={isSaving}
          >
            {isSaving ? 'Salvando...' : isEditing ? <><Save size={14} className="mr-1" /> Salvar</> : 'Editar Dados'}
          </Button>
        </div>

        {isEditing ? (
          <Card className="rounded-[32px] border-none card-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-primary uppercase tracking-widest border-b border-primary/10 pb-1">Dados Pessoais</h4>
                <div className="grid grid-cols-1 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-2">NOME</label>
                    <Input value={profileData.name} onChange={e => setProfileData({...profileData, name: e.target.value})} className="rounded-xl bg-gray-50 border-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-2">ENDEREÇO COMPLETO</label>
                    <Input value={profileData.address} onChange={e => setProfileData({...profileData, address: e.target.value})} className="rounded-xl bg-gray-50 border-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-2">TELEFONE DE CONTATO</label>
                    <Input value={profileData.phone} onChange={e => setProfileData({...profileData, phone: e.target.value})} className="rounded-xl bg-gray-50 border-none" />
                  </div>
                </div>

                {!isStaff && (
                  <>
                    <h4 className="text-[10px] font-bold text-secondary uppercase tracking-widest border-b border-secondary/10 pb-1 mt-6">Dados do(a) Pequeno(a)</h4>
                    <div className="grid grid-cols-1 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 ml-2">NOME DO(A) PEQUENO(A)</label>
                        <Input value={childData.name} onChange={e => setChildData({...childData, name: e.target.value})} className="rounded-xl bg-gray-50 border-none" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-400 ml-2">TIPO SANGUÍNEO</label>
                          <Input value={childData.bloodType} onChange={e => setChildData({...childData, bloodType: e.target.value})} placeholder="ex: A+" className="rounded-xl bg-gray-50 border-none" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-400 ml-2">ALERGIAS</label>
                          <Input value={childData.allergies} onChange={e => setChildData({...childData, allergies: e.target.value})} placeholder="ex: Lactose" className="rounded-xl bg-gray-50 border-none" />
                        </div>
                      </div>
                    </div>

                    <h4 className="text-[10px] font-bold text-accent-foreground uppercase tracking-widest border-b border-accent/20 pb-1 mt-6">Saúde e Emergência</h4>
                    <div className="grid grid-cols-1 gap-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-400 ml-2">PEDIATRA</label>
                          <Input value={profileData.pediatricianName} onChange={e => setProfileData({...profileData, pediatricianName: e.target.value})} className="rounded-xl bg-gray-50 border-none" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-400 ml-2">TEL. PEDIATRA</label>
                          <Input value={profileData.pediatricianPhone} onChange={e => setProfileData({...profileData, pediatricianPhone: e.target.value})} className="rounded-xl bg-gray-50 border-none" />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 ml-2">NÚMEROS DE URGÊNCIA</label>
                        <Textarea value={profileData.emergencyNumbers} onChange={e => setProfileData({...profileData, emergencyNumbers: e.target.value})} placeholder="Nome e Telefone de parentes..." className="rounded-xl bg-gray-50 border-none min-h-[80px]" />
                      </div>
                    </div>
                  </>
                )}
              </div>
              
              <Button onClick={handleSave} disabled={isSaving} className="w-full py-6 rounded-2xl bg-primary text-white font-bold mt-4">
                {isSaving ? 'Salvando...' : 'Confirmar Alterações'}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card className="rounded-[32px] border-none card-shadow overflow-hidden">
              <CardContent className="p-0">
                <div className="p-5 space-y-4">
                  <InfoItem icon={MapPin} label="Endereço" value={user?.address || 'Não informado'} color="text-primary" />
                  <InfoItem icon={Phone} label="Telefone" value={user?.phone || 'Não informado'} color="text-primary" />
                  
                  {isSchoolAdmin && (
                    <>
                      <div className="h-px bg-gray-100 my-2" />
                      <InfoItem icon={ShieldCheck} label="Plano Atual" value={school?.plan?.name || 'Trial'} color="text-amber-500" />
                      <InfoItem icon={FileText} label="Status da Assinatura" value={school?.status === 'active' ? 'Ativa' : 'Pendente'} color="text-green-500" />
                    </>
                  )}

                  {isParent && (
                    <>
                      <div className="h-px bg-gray-100 my-2" />
                      <InfoItem icon={Droplet} label="Tipo Sanguíneo" value={child?.bloodType || 'Não informado'} color="text-destructive" />
                      <InfoItem icon={Heart} label="Alergias" value={child?.allergies || 'Nenhuma'} color="text-destructive" />
                      <div className="h-px bg-gray-100 my-2" />
                      <InfoItem icon={Stethoscope} label="Pediatra" value={profileData.pediatricianName ? `${profileData.pediatricianName} (${profileData.pediatricianPhone})` : 'Não informado'} color="text-secondary" />
                      <InfoItem icon={AlertCircle} label="Contatos de Emergência" value={user?.emergencyNumbers || 'Não informado'} color="text-secondary" />
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            {!isStaff && medications.length > 0 && (
              <>
                <h3 className="text-sm font-bold text-gray-800 mt-2">Medicamentos Ativos</h3>
                <Card className="rounded-3xl border-none card-shadow">
                  <CardContent className="p-5 space-y-3">
                    {medications.map((med, idx) => (
                      <div key={`profile-med-${med.id || idx}`} className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center text-accent-foreground">
                          <Pill size={16} />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-gray-800">{med.name} - {med.dosage}</p>
                          <p className="text-[10px] text-gray-500">{med.schedule.join(', ')}</p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}

        <h3 className="text-sm font-bold text-gray-800 mt-2">Configurações e Segurança</h3>
        <div className="flex flex-col gap-2">
          {isParent && (
            <ProfileMenuItem 
              icon={Users} 
              label="Pessoas Autorizadas" 
              value={child?.authorizedPickups ? `${child.authorizedPickups.length} pessoas` : 'Nenhuma cadastrada'} 
              onClick={() => setShowPickupsManager(true)}
            />
          )}
          <ProfileMenuItem icon={FileText} label="Privacidade e Dados" onClick={() => setShowPrivacy(true)} />
          
          <ProfileMenuItem icon={LogOut} label="Sair da Conta" colorClass="text-destructive" onClick={logout} />
        </div>
      </div>
      </div>

      {/* Authorized Pickups Manager Modal */}
      <AnimatePresence>
        {showPickupsManager && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="bg-white w-full max-w-lg rounded-t-[40px] sm:rounded-[40px] overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-primary/5">
                <div>
                  <h3 className="text-xl font-bold text-gray-800">Pessoas Autorizadas 👥</h3>
                  {child?.pickupsUpdatedAt && (
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">
                      Última alteração: {new Date(child.pickupsUpdatedAt).toLocaleString('pt-BR')}
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="icon" onClick={() => setShowPickupsManager(false)} className="rounded-full">
                  <X size={20} />
                </Button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                {isAddingPickup ? (
                  <div className="space-y-4 p-4 bg-gray-50 rounded-3xl border-2 border-primary/10">
                    <h4 className="text-sm font-bold text-primary">Nova Autorização</h4>
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 ml-2">NOME COMPLETO</label>
                        <Input 
                          value={newPickup.fullName} 
                          onChange={e => setNewPickup({...newPickup, fullName: e.target.value})}
                          placeholder="Nome de quem irá retirar"
                          className="rounded-xl border-none bg-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-400 ml-2">CPF</label>
                          <Input 
                            value={newPickup.cpf} 
                            onChange={e => setNewPickup({...newPickup, cpf: e.target.value})}
                            placeholder="000.000.000-00"
                            className="rounded-xl border-none bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-400 ml-2">TELEFONE</label>
                          <Input 
                            value={newPickup.phone} 
                            onChange={e => setNewPickup({...newPickup, phone: e.target.value})}
                            placeholder="(00) 00000-0000"
                            className="rounded-xl border-none bg-white"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" onClick={() => setIsAddingPickup(false)} className="flex-1 rounded-xl">Cancelar</Button>
                      <Button onClick={handleAddPickup} disabled={isSaving} className="flex-1 rounded-xl bg-primary text-white">
                        {isSaving ? 'Salvando...' : 'Autorizar'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button 
                    onClick={() => setIsAddingPickup(true)}
                    className="w-full py-6 rounded-2xl bg-primary/10 text-primary border-2 border-dashed border-primary/30 font-bold flex items-center justify-center gap-2 hover:bg-primary/20 transition-all"
                  >
                    <Plus size={20} /> Adicionar Nova Pessoa
                  </Button>
                )}

                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-2">Lista de Autorizados</h4>
                  {childData.authorizedPickups.length === 0 ? (
                    <div className="text-center py-10 text-gray-400">
                      <Users size={48} className="mx-auto mb-2 opacity-20" />
                      <p className="text-sm">Nenhuma pessoa autorizada ainda.</p>
                    </div>
                  ) : (
                    childData.authorizedPickups.map((person: any, idx: number) => (
                      <div 
                        key={`pickup-${person.id || idx}`}
                        className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100 group hover:border-primary/30 transition-all"
                      >
                        <button 
                          onClick={() => setSelectedPickupPerson(person)}
                          className="flex-1 text-left"
                        >
                          <p className="text-sm font-bold text-gray-800">{person.fullName}</p>
                          <p className="text-[10px] text-gray-400">Clique para ver detalhes</p>
                        </button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleRemovePickup(person.id)}
                          className="text-gray-300 hover:text-destructive transition-colors"
                        >
                          <X size={18} />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}

        {selectedPickupPerson && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-[40px] p-8 card-shadow relative"
            >
              <button 
                onClick={() => setSelectedPickupPerson(null)}
                className="absolute top-6 right-6 text-gray-300 hover:text-gray-500 transition-colors"
              >
                <X size={24} />
              </button>

              <div className="flex flex-col items-center text-center space-y-6">
                <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center text-primary">
                  <UserIcon size={40} />
                </div>
                
                <div>
                  <h3 className="text-xl font-bold text-gray-800">{selectedPickupPerson.fullName}</h3>
                  <p className="text-xs text-primary font-bold uppercase tracking-widest mt-1">Pessoa Autorizada</p>
                </div>

                <div className="w-full space-y-4 bg-gray-50 p-6 rounded-3xl border border-gray-100">
                  <div className="text-left">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">CPF</p>
                    <p className="text-sm font-bold text-gray-800">{selectedPickupPerson.cpf}</p>
                  </div>
                  <div className="text-left">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Telefone</p>
                    <p className="text-sm font-bold text-gray-800">{selectedPickupPerson.phone}</p>
                  </div>
                </div>

                <Button 
                  onClick={() => setSelectedPickupPerson(null)}
                  className="w-full py-6 rounded-2xl bg-primary text-white font-bold"
                >
                  Fechar Detalhes
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value, color }: any) {
  return (
    <div className="flex items-start gap-3">
      <div className={`mt-0.5 ${color}`}>
        <Icon size={16} />
      </div>
      <div>
        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{label}</p>
        <p className="text-xs font-medium text-gray-700 leading-tight">{value}</p>
      </div>
    </div>
  );
}

function ProfileMenuItem({ icon: Icon, label, value, colorClass, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className="flex items-center justify-between p-4 bg-white rounded-2xl card-shadow border border-gray-50 hover:bg-gray-50 transition-colors"
    >
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl bg-muted flex items-center justify-center ${colorClass || 'text-gray-500'}`}>
          <Icon size={20} />
        </div>
        <div className="text-left">
          <p className={`text-sm font-bold ${colorClass || 'text-gray-800'}`}>{label}</p>
          {value && <p className="text-[10px] text-gray-400">{value}</p>}
        </div>
      </div>
      <ChevronRight size={18} className="text-gray-300" />
    </button>
  );
}
