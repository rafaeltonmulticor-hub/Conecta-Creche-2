import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from './supabase';
import { User, School } from '../types';
import { toast } from 'sonner';

interface AuthContextType {
  user: User | null;
  school: School | null;
  session: any | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signUpSchool: (email: string, password: string, name: string, schoolName: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<any | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(true);
  const isRegistering = React.useRef(false);

  useEffect(() => {
    // Buscar sessão inicial
    supabase.auth.getSession().then(({ data: { session } }) => {
      console.log('Auth: sessão inicial:', session?.user?.email);
      setSession(session);
      if (session?.user?.id) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    // Escutar mudanças na autenticação
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth: evento:', event, session?.user?.email);
      setSession(session);
      
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user?.id) {
        if (!isRegistering.current) {
          fetchProfile(session.user.id);
        } else {
          console.log('Auth: evento ignorado - Registro em andamento');
        }
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setSchool(null);
        setLoading(false);
      } else if (!session?.user) {
        setLoading(false);
      }
    });

    // Fallback: se após 5 segundos ainda estiver carregando, encerra o loading forçadamente
    const timeout = setTimeout(() => {
      setLoading(prev => {
        if (prev) {
          console.warn('Auth: tempo limite de carregamento excedido. Forçando encerramento.');
          return false;
        }
        return prev;
      });
    }, 5000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  const fetchProfile = async (uid: string) => {
    console.log('LOGIN STEP 5 - fetchProfile iniciou', uid);
    if (!uid) {
      console.error('UID inválido');
      setLoading(false);
      return;
    }

    // Se o usuário já estiver no estado e for o mesmo UID, não precisamos buscar novamente
    // Isso evita que o fetchProfile (disparado pelo onAuthStateChange) sobrescreva o estado
    // que acabou de ser definido pelo signUpSchool.
    if (user && user.uid === uid) {
      console.log('fetchProfile: Usuário já carregado no estado, pulando busca no banco.');
      setLoading(false);
      return;
    }

    try {
      // 3. Garantir que o papel (role) sempre venha do banco
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();

      console.log('PROFILE FETCH RESULT:', profile);
      if (profile) {
        console.log('fetchProfile: Perfil carregado com sucesso. school_id:', profile.school_id);
      }
      console.log('LOGIN STEP 6 - resultado query profiles', { data: profile, error });
      // 4. Adicionar log do role final
      console.log('ROLE FINAL DO PROFILE:', profile?.role);

      if (error) {
        console.error('Erro ao buscar perfil:', error);
        throw error;
      }

      if (!profile) {
        console.log('LOGIN STEP 7 - perfil não encontrado');
        
        // Só tentamos criar o perfil automaticamente se for o Super Admin
        // Para outros casos (como cadastro de creche ou pai), o perfil DEVE ser criado 
        // explicitamente nas funções de signUp para garantir o role e school_id corretos.
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user) {
          const isSuperAdmin = userData.user.email === 'rafaeltonmulticor@gmail.com';
          
          if (isSuperAdmin) {
            console.log('Criando perfil automático para Super Admin');
            const profileData: any = {
              id: uid,
              name: userData.user.user_metadata?.name || 'Super Admin',
              email: userData.user.email || '',
              role: 'super_admin',
              updated_at: new Date().toISOString()
            };

            const { data: createdProfile, error: createError } = await supabase
              .from('profiles')
              .upsert(profileData, { onConflict: 'id' })
              .select()
              .maybeSingle();
            
            console.log('PROFILE CREATED (Super Admin):', createdProfile);
            if (createdProfile) {
              setUser(mapSupabaseToUser(createdProfile));
            }
            if (createError) throw createError;
          } else {
            console.log('Perfil não encontrado no banco, tentando recuperar dos metadados do Auth...');
            const metadata = userData.user.user_metadata;
            
            // Fallback: Criar perfil básico usando metadados do Auth
            const fallbackProfile: any = {
              id: uid,
              name: metadata?.name || userData.user.email?.split('@')[0] || 'Usuário',
              email: userData.user.email || '',
              role: metadata?.role || 'parent',
              school_id: metadata?.school_id || null,
              active: true,
              updated_at: new Date().toISOString()
            };

            console.log('Criando perfil de fallback:', fallbackProfile);
            
            const { data: createdProfile, error: createError } = await supabase
              .from('profiles')
              .upsert(fallbackProfile, { onConflict: 'id' })
              .select()
              .maybeSingle();
            
            if (createError) {
              console.error('Erro ao criar perfil de fallback:', createError);
              // Se falhar o upsert (provavelmente RLS), tentamos pelo menos carregar o estado local
              // para não travar o app, embora algumas funcionalidades possam falhar sem o registro no banco.
              setUser(mapSupabaseToUser(fallbackProfile));
            } else if (createdProfile) {
              console.log('Perfil de fallback criado com sucesso:', createdProfile);
              setUser(mapSupabaseToUser(createdProfile));
            } else {
              // Caso extremo: upsert não retornou erro nem dado
              setUser(mapSupabaseToUser(fallbackProfile));
            }
          }
        }
      } else {
        const mappedUser = mapSupabaseToUser(profile);
        setUser(mappedUser);
      }
    } catch (error) {
      console.error('LOGIN TRY/CATCH FETCHPROFILE', error);
    } finally {
      setLoading(false);
    }
  };

  const mapSupabaseToUser = (data: any): User => ({
    uid: data.id,
    name: data.name,
    email: data.email,
    role: data.role,
    schoolId: data.school_id || null,
    photoUrl: data.photo_url,
    childName: data.child_name,
    address: data.address,
    phone: data.phone,
    pediatricianName: data.pediatrician_name,
    pediatricianPhone: data.pediatrician_phone,
    emergencyNumbers: data.emergency_numbers,
    bloodType: data.blood_type,
    allergies: data.allergies,
    authorizedPickups: data.authorized_pickups || [],
    pickupsUpdatedAt: data.pickups_updated_at,
    active: data.active !== false
  });

  const signIn = async (email: string, password: string) => {
    console.log('LOGIN ETAPA 1 - iniciando signIn', email);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      console.log('LOGIN RESULT:', data, error);
      console.log('LOGIN ETAPA 2 - resposta signIn', { data, error });
      
      // Se houver sessão, o fetchProfile no useEffect cuidará de carregar os dados
      if (data?.session) {
        console.log('LOGIN ETAPA 3 - sessão/usuário (Sucesso)', {
          uid: data.session.user.id
        });
        return;
      }

      if (error) {
        console.error('LOGIN ERROR - Falha no signIn', error);
        throw error;
      }
    } catch (error) {
      console.error('LOGIN TRY/CATCH SIGNIN', error);
      throw error;
    }
  };

  const signUp = async (email: string, password: string, name: string) => {
    console.log('--- INÍCIO FLUXO SIGNUP RESPONSÁVEL ---');
    console.log('Dados:', { email, name });
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { 
            name,
            role: 'parent' // Explicitamente definindo no metadata para o trigger
          }
        }
      });
      
      console.log('SIGNUP RESULT:', data, error);
      if (error) throw error;
      if (!data.user) throw new Error('Falha ao criar usuário');

      // Criação/Atualização explícita do perfil
      const profileData = {
        id: data.user.id,
        name: name,
        email: email,
        role: 'parent',
        updated_at: new Date().toISOString()
      };

      console.log('PROFILE CREATED NO SIGNUP:', profileData);
      console.log('ROLE SALVO:', profileData?.role);
      
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .upsert(profileData)
        .select()
        .single();
      
      console.log('PROFILE UPSERT RESULT:', profile);
      if (profileError) throw profileError;

      if (profile) {
        setUser(mapSupabaseToUser(profile));
      }
      console.log('--- FLUXO SIGNUP RESPONSÁVEL CONCLUÍDO ---');
    } catch (error: any) {
      console.error('Error in signUp:', error);
      toast.error(error.message || 'Erro ao criar conta');
      throw error;
    }
  };

  const signUpSchool = async (email: string, password: string, name: string, schoolName: string) => {
    console.log('--- INÍCIO FLUXO SIGNUP SCHOOL ---');
    console.log('Dados recebidos:', { email, name, schoolName });
    setLoading(true);
    isRegistering.current = true;
    
    try {
      // 1. Criar usuário no Supabase Auth
      console.log('STEP 1: Criando usuário no Auth com role=admin...');
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { 
            name,
            role: 'admin' // CRITICAL: Define o role no metadata para o trigger
          }
        }
      });

      console.log('SIGNUP AUTH RESULT:', { 
        user: authData.user?.id, 
        email: authData.user?.email,
        session: !!authData.session,
        error: authError 
      });
      
      if (authError) throw authError;
      if (!authData.user) throw new Error('Usuário não retornado pelo Auth');

      const userId = authData.user.id;

      // 2. Criar registro da escola
      console.log('STEP 2: Criando registro da escola...');
      const { data: schoolData, error: schoolError } = await supabase
        .from('schools')
        .insert({ 
          name: schoolName,
          status: 'trial',
          plan_id: 'basic'
        })
        .select()
        .maybeSingle();

      console.log('SCHOOL INSERT RESULT:', { data: schoolData, error: schoolError });
      
      if (schoolError) throw new Error('Falha ao criar registro da escola: ' + schoolError.message);
      if (!schoolData) throw new Error('Dados da escola não retornados');

      // 3. Criar/Atualizar registro em public.profiles com role='admin' e school_id
      console.log('STEP 3: Criando perfil de administrador...');
      const profileData = {
        id: userId,
        name: name,
        email: email,
        role: 'admin', // FORÇANDO ADMIN
        school_id: schoolData.id, // VINCULANDO ESCOLA
        active: true,
        updated_at: new Date().toISOString()
      };

      console.log('PROFILE CREATED NO SIGNUP:', profileData);
      console.log('ROLE SALVO:', profileData?.role);
      console.log('SCHOOL_ID SALVO:', profileData?.school_id);
      
      const { data: profileResult, error: profileError } = await supabase
        .from('profiles')
        .upsert(profileData)
        .select()
        .maybeSingle();

      console.log('PROFILE UPSERT RESULT:', { data: profileResult, error: profileError });
      
      if (profileError) throw new Error('Falha ao criar perfil de administrador: ' + profileError.message);

      if (profileResult) {
        console.log('Perfil Admin configurado com sucesso');
        const mappedUser = mapSupabaseToUser(profileResult);
        setUser(mappedUser);
        setSchool(schoolData);
      }

      console.log('--- FLUXO SIGNUP SCHOOL CONCLUÍDO COM SUCESSO ---');
      toast.success('Creche cadastrada com sucesso!');
      
    } catch (error: any) {
      console.error('ERRO FATAL NO FLUXO SIGNUP SCHOOL:', error);
      toast.error(error.message || 'Erro ao cadastrar creche');
      throw error;
    } finally {
      isRegistering.current = false;
      setLoading(false);
    }
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Logout error:", error);
  };

  return (
    <AuthContext.Provider value={{ user, school, session, loading, signIn, signUp, signUpSchool, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
