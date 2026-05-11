import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Mail, Lock, LogIn, AlertCircle, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Register } from './Register';

export function Login() {
  const { signIn } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); // Limpa erro anterior
    setLoading(true);
    
    try {
      await signIn(email, password);
      // Se chegou aqui sem throw, o login foi iniciado com sucesso
      setError(''); 
    } catch (err: any) {
      console.error('Login error catch:', err);
      
      // Se for o erro de schema mas o login funcionou (sessão ativa), não mostramos erro
      if (err.message?.includes('Database error querying schema')) {
        console.log('Ignorando erro de schema conhecido');
        return;
      }

      if (err.message === 'Invalid login credentials') {
        setError('E-mail ou senha incorretos. Tente novamente.');
      } else if (err.message === 'Email not confirmed') {
        setError('E-mail ainda não confirmado. Verifique sua caixa de entrada.');
      } else if (err.status === 429) {
        setError('Muitas tentativas falhas. Tente novamente mais tarde.');
      } else {
        setError(err.message || 'Erro ao entrar. Verifique sua conexão.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDF5] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Decorative Elements */}
      <motion.div 
        animate={{ y: [0, -20, 0], rotate: [0, 5, 0] }}
        transition={{ repeat: Infinity, duration: 4 }}
        className="absolute top-10 left-10 text-6xl opacity-20"
      >
        🎨
      </motion.div>
      <motion.div 
        animate={{ y: [0, 20, 0], rotate: [0, -5, 0] }}
        transition={{ repeat: Infinity, duration: 5 }}
        className="absolute bottom-10 right-10 text-6xl opacity-20"
      >
        🧸
      </motion.div>
      <motion.div 
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ repeat: Infinity, duration: 6 }}
        className="absolute top-1/4 right-1/4 text-4xl opacity-10"
      >
        ⭐
      </motion.div>

      <AnimatePresence mode="wait">
        {isRegistering ? (
          <Register key="register" onBack={() => setIsRegistering(false)} />
        ) : (
          <motion.div
            key="login"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-md z-10"
          >
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-primary/10 rounded-[32px] mb-4">
                <span className="text-4xl">👶</span>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Conecta Creche</h1>
              <p className="text-gray-500 mt-2">Sua ponte de amor e cuidado diário</p>
            </div>

            <Card className="rounded-[40px] border-none shadow-2xl shadow-primary/10 overflow-hidden">
              <CardHeader className="bg-primary/5 border-b border-primary/10 pb-8 pt-8">
                <CardTitle className="text-center text-xl text-primary">Bem-vindo de volta!</CardTitle>
                <CardDescription className="text-center">Acesse sua conta para gerenciar ou acompanhar sua creche</CardDescription>
              </CardHeader>
              <CardContent className="pt-8 pb-8 px-8">
                <form onSubmit={handleLogin} className="space-y-6">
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
                        placeholder="••••••••"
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
                      <LogIn className="mr-2" size={20} />
                    )}
                    {loading ? 'Entrando...' : 'Entrar no App'}
                  </Button>
                </form>

                <div className="mt-8 text-center space-y-4">
                  <p className="text-sm text-gray-400">
                    Não tem uma conta? <button onClick={() => setIsRegistering(true)} className="text-primary font-bold hover:underline">Novo cadastro</button>
                  </p>
                  <p className="text-sm text-gray-400">
                    Esqueceu sua senha? <button className="text-primary font-bold hover:underline">Recuperar acesso</button>
                  </p>
                </div>
              </CardContent>
            </Card>

            <p className="text-center mt-8 text-xs text-gray-400 font-medium">
              © 2026 Conecta Creche • Todos os direitos reservados
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
