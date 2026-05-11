-- ===============================================================
-- CORREÇÃO DO FLUXO DE CADASTRO (TRIGGER E METADATA)
-- ===============================================================

-- 1. Atualizar a função do trigger para respeitar o metadata do Auth
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role, school_id)
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), 
    new.email, 
    COALESCE(new.raw_user_meta_data->>'role', 'parent'), -- Respeita o role vindo do Auth
    (new.raw_user_meta_data->>'school_id')::uuid -- Respeita o school_id se existir
  )
  ON CONFLICT (id) DO UPDATE SET
    role = EXCLUDED.role,
    school_id = COALESCE(profiles.school_id, EXCLUDED.school_id);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Garantir que o trigger está ativo
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Ajustar permissões para garantir que o usuário pode atualizar seu próprio perfil
-- (Necessário para o school_id ser inserido após a criação da escola)
DROP POLICY IF EXISTS "profiles_self_access" ON public.profiles;
CREATE POLICY "profiles_self_access" ON public.profiles 
  FOR ALL TO authenticated 
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());
