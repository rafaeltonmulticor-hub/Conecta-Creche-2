import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Mail, Lock, User, UserPlus, AlertCircle, Loader2, ArrowLeft, CheckCircle2, School, Baby } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';

interface RegisterProps {
  onBack: () => void;
}

export function Register({ onBack }: RegisterProps) {
  const { signUpSchool } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (password !== confirmPassword) {
      return setError('As senhas não coincidem.');
    }

    if (password.length < 6) {
      return setError('A senha deve ter pelo menos 6 caracteres.');
    }

    if (!schoolName.trim()) {
      return setError('O nome da creche é obrigatório.');
    }

    setLoading(true);
    
    try {
      await signUpSchool(email, password, name, schoolName);
      setSuccess(true);
      toast.success('Conta criada com sucesso!');
    } catch (err: any) {
      console.error('Registration error:', err);
      setError(err.message || 'Erro ao criar conta. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md z-10"
      >
        <Card className="rounded-[40px] border-none shadow-2xl shadow-primary/10 overflow-hidden text-center p-12">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-green-50 text-green-500 rounded-[32px] mb-6">
            <CheckCircle2 size={40} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Creche Cadastrada!</h2>
          <p className="text-gray-500 mb-8 leading-relaxed">
            Sua creche foi cadastrada com sucesso. Verifique seu e-mail para confirmar o cadastro e começar a usar o painel administrativo.
          </p>
          <Button 
            onClick={onBack}
            className="w-full h-[56px] rounded-2xl text-lg font-bold"
          >
            Ir para o Login
          </Button>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="w-full max-w-md z-10"
    >
      <div className="mb-6">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-gray-400 hover:text-primary font-bold transition-colors"
        >
          <ArrowLeft size={20} />
          Voltar
        </button>
      </div>

      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Cadastrar Creche</h1>
        <p className="text-gray-500 mt-2">Traga sua instituição para o Conecta Creche</p>
      </div>

      <Card className="rounded-[40px] border-none shadow-2xl shadow-primary/10 overflow-hidden">
        <CardHeader className="bg-primary/5 border-b border-primary/10 pb-8 pt-8">
          <CardTitle className="text-center text-xl text-primary">Nova Creche</CardTitle>
          <CardDescription className="text-center">Preencha os dados da instituição para começar</CardDescription>
        </CardHeader>
        <CardContent className="pt-8 pb-8 px-8">
          <form onSubmit={handleRegister} className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase ml-2">Nome da Creche</label>
              <div className="relative">
                <School className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  type="text"
                  value={schoolName}
                  onChange={e => setSchoolName(e.target.value)}
                  placeholder="Nome da sua instituição"
                  className="pl-12 h-[56px] rounded-2xl bg-gray-50 border-none focus-visible:ring-primary/20 transition-all"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase ml-2">Nome do Administrador</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="pl-12 h-[56px] rounded-2xl bg-gray-50 border-none focus-visible:ring-primary/20 transition-all"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase ml-2">E-mail</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="pl-12 h-[56px] rounded-2xl bg-gray-50 border-none focus-visible:ring-primary/20 transition-all"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase ml-2">Senha</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="pl-12 h-[56px] rounded-2xl bg-gray-50 border-none focus-visible:ring-primary/20 transition-all"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase ml-2">Confirmar Senha</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <Input 
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Repita sua senha"
                  className="pl-12 h-[56px] rounded-2xl bg-gray-50 border-none focus-visible:ring-primary/20 transition-all"
                  required
                />
              </div>
            </div>

            {error && (
              <motion.div 
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-red-50 text-red-600 p-4 rounded-2xl text-sm flex items-center gap-3 border border-red-100"
              >
                <AlertCircle size={18} className="shrink-0" />
                <p className="font-medium">{error}</p>
              </motion.div>
            )}

            <Button 
              type="submit" 
              disabled={loading}
              className="w-full h-[56px] rounded-2xl text-lg font-bold shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all active:scale-[0.98]"
            >
              {loading ? (
                <Loader2 className="animate-spin mr-2" />
              ) : (
                <UserPlus className="mr-2" size={20} />
              )}
              {loading ? 'Criando conta...' : 'Criar minha conta'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  );
}
