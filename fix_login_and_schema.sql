-- ===============================================================
-- SCRIPT DE CORREÇÃO MESTRE: LOGIN, RLS E SINCRONIZAÇÃO
-- ===============================================================

-- 1. LIMPEZA DE POLÍTICAS EXISTENTES (Evitar conflitos e recursão)
DO $$ 
DECLARE 
    r record;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public') 
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', r.policyname, r.tablename);
    END LOOP;
END $$;

-- 2. FUNÇÕES DE SEGURANÇA (SECURITY DEFINER)
-- Estas funções quebram a recursão infinita ao consultar o perfil sem disparar o RLS.
CREATE OR REPLACE FUNCTION public.get_auth_role() 
RETURNS TEXT 
LANGUAGE plpgsql 
SECURITY DEFINER 
SET search_path = public
AS $$
BEGIN
    RETURN (SELECT role FROM public.profiles WHERE id = auth.uid());
END;
$$;

CREATE OR REPLACE FUNCTION public.get_auth_school_id() 
RETURNS UUID 
LANGUAGE plpgsql 
SECURITY DEFINER 
SET search_path = public
AS $$
BEGIN
    RETURN (SELECT school_id FROM public.profiles WHERE id = auth.uid());
END;
$$;

-- Helpers de permissão
CREATE OR REPLACE FUNCTION public.is_super_admin() RETURNS BOOLEAN AS $$
  SELECT public.get_auth_role() = 'super_admin';
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS BOOLEAN AS $$
  SELECT public.get_auth_role() IN ('admin', 'super_admin');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION public.is_staff() RETURNS BOOLEAN AS $$
  SELECT public.get_auth_role() IN ('admin', 'monitor', 'teacher', 'super_admin');
$$ LANGUAGE sql STABLE;

-- 3. ATUALIZAÇÃO DO SCHEMA E RESTRIÇÕES
-- Garantir que o papel 'super_admin' seja válido
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('parent', 'monitor', 'teacher', 'admin', 'super_admin'));

-- Adicionar colunas faltantes na tabela profiles (causa do erro de schema no login)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS blood_type TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS allergies TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS authorized_pickups JSONB DEFAULT '[]';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pickups_updated_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;

-- Criar tabela de planos (necessária para o join no AuthContext)
CREATE TABLE IF NOT EXISTS public.plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    max_children INTEGER DEFAULT 50,
    features TEXT[] DEFAULT '{}',
    ai_limit TEXT DEFAULT 'none',
    price DECIMAL(10,2) DEFAULT 0,
    has_ai BOOLEAN DEFAULT false,
    ai_daily_limit INTEGER DEFAULT 0
);

-- Inserir planos padrão se não existirem
INSERT INTO public.plans (id, name, max_children, features, ai_limit, price, has_ai, ai_daily_limit)
VALUES 
('basic', 'Plano Essencial', 30, '{"Diário Digital", "Galeria de Fotos", "Chat Comunitário"}', 'none', 99.00, false, 0),
('intermediate', 'Plano Crescer', 100, '{"Tudo do Essencial", "Relatórios IA", "Gestão Financeira"}', 'standard', 199.00, true, 10),
('premium', 'Plano Excelência', 500, '{"Tudo do Crescer", "IA Avançada", "Suporte VIP"}', 'advanced', 399.00, true, 50)
ON CONFLICT (id) DO NOTHING;

-- Atualizar tabela schools para usar plan_id e campos de faturamento
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS plan_id TEXT REFERENCES public.plans(id);
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS base_price DECIMAL(10,2) DEFAULT 0;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10,2) DEFAULT 0;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS final_price DECIMAL(10,2) DEFAULT 0;
UPDATE public.schools SET plan_id = 'basic' WHERE plan_id IS NULL;

-- Garantir existência da tabela de relacionamentos
CREATE TABLE IF NOT EXISTS public.parent_child_relationships (
    parent_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    child_id UUID REFERENCES public.children(id) ON DELETE CASCADE,
    PRIMARY KEY (parent_id, child_id)
);

-- Remover restrições antigas para permitir a migração de dados sem erros
ALTER TABLE public.diary_entries DROP CONSTRAINT IF EXISTS diary_entries_child_id_fkey;
ALTER TABLE public.medications DROP CONSTRAINT IF EXISTS medications_child_id_fkey;

-- 4. MIGRAÇÃO E SINCRONIZAÇÃO DE DADOS
-- Criar perfis para usuários que existem no Auth mas não no Profiles
INSERT INTO public.profiles (id, name, email, role)
SELECT 
    id, 
    COALESCE(raw_user_meta_data->>'name', split_part(email, '@', 1)), 
    email, 
    CASE WHEN email = 'rafaeltonmulticor@gmail.com' THEN 'super_admin' ELSE 'parent' END
FROM auth.users
WHERE id NOT IN (SELECT id FROM public.profiles)
ON CONFLICT (id) DO NOTHING;

-- Migração de dados: perfis de pais que usavam seu próprio ID como child_id
DO $$
DECLARE
    p RECORD;
    new_child_id UUID;
BEGIN
    FOR p IN SELECT id, child_name, school_id FROM public.profiles WHERE role = 'parent' AND child_name IS NOT NULL LOOP
        -- Verificar se já existe uma criança vinculada
        SELECT child_id INTO new_child_id FROM public.parent_child_relationships WHERE parent_id = p.id LIMIT 1;
        
        IF new_child_id IS NULL THEN
            -- Criar a criança se não existir
            INSERT INTO public.children (name, school_id, parent_uids) 
            VALUES (p.child_name, p.school_id, ARRAY[p.id]) 
            RETURNING id INTO new_child_id;
            
            -- Vincular na tabela de relacionamentos
            INSERT INTO public.parent_child_relationships (parent_id, child_id) 
            VALUES (p.id, new_child_id);
        END IF;
        
        -- Atualizar diary_entries que estavam usando o ID do pai como child_id
        -- (Apenas se o child_id atual não existir na tabela children)
        UPDATE public.diary_entries 
        SET child_id = new_child_id 
        WHERE child_id = p.id;
        
        -- Atualizar medications
        UPDATE public.medications 
        SET child_id = new_child_id 
        WHERE child_id = p.id;
    END LOOP;
END $$;

-- Garantir que o CEO atual tenha o cargo correto
UPDATE public.profiles 
SET role = 'super_admin' 
WHERE email = 'rafaeltonmulticor@gmail.com';

-- 5. TRIGGER DE CRIAÇÃO AUTOMÁTICA DE PERFIL
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role)
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), 
    new.email, 
    CASE WHEN new.email = 'rafaeltonmulticor@gmail.com' THEN 'super_admin' ELSE 'parent' END
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. NOVAS POLÍTICAS DE RLS (SEGURAS E NÃO-RECURSIVAS)

-- PROFILES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_self_access" ON public.profiles FOR ALL TO authenticated USING (id = auth.uid());
CREATE POLICY "profiles_admin_access" ON public.profiles FOR SELECT TO authenticated USING (public.is_super_admin() OR (school_id = public.get_auth_school_id() AND public.is_admin()));

-- SCHOOLS
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "schools_super_admin_all" ON public.schools FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "schools_admin_access" ON public.schools FOR SELECT TO authenticated USING (id = public.get_auth_school_id());

-- CHILDREN
ALTER TABLE public.children ENABLE ROW LEVEL SECURITY;
CREATE POLICY "children_staff_access" ON public.children FOR ALL TO authenticated USING (public.is_super_admin() OR (school_id = public.get_auth_school_id() AND public.is_staff()));
CREATE POLICY "children_parent_access" ON public.children FOR SELECT TO authenticated USING (auth.uid() = ANY(parent_uids));

-- DIARY ENTRIES
ALTER TABLE public.diary_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "diary_staff_access" ON public.diary_entries FOR ALL TO authenticated USING (public.is_super_admin() OR (school_id = public.get_auth_school_id() AND public.is_staff()));
CREATE POLICY "diary_parent_access" ON public.diary_entries FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.children WHERE id = diary_entries.child_id AND auth.uid() = ANY(parent_uids)));

-- PLANS
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plans_read_access" ON public.plans FOR SELECT TO authenticated USING (true);

-- 7. REAPLICAR RESTRIÇÕES DE INTEGRIDADE (Após migração)
-- Remover registros órfãos que não puderam ser migrados (caso existam) para não travar a constraint
DELETE FROM public.diary_entries WHERE child_id NOT IN (SELECT id FROM public.children);
DELETE FROM public.medications WHERE child_id NOT IN (SELECT id FROM public.children);

-- Aplicar as chaves estrangeiras apontando para a tabela children
ALTER TABLE public.diary_entries ADD CONSTRAINT diary_entries_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.children(id) ON DELETE CASCADE;
ALTER TABLE public.medications ADD CONSTRAINT medications_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.children(id) ON DELETE CASCADE;

-- NOTIFY SCHEMA RELOAD
NOTIFY pgrst, 'reload schema';
