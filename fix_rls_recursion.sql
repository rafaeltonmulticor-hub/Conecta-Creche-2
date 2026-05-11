-- ===============================================================
-- FIX: INFINITE RECURSION IN PROFILES RLS
-- ===============================================================

-- 1. Redefinir funções com SECURITY DEFINER e search_path explícito para evitar recursão
-- O search_path = public garante que as tabelas sejam encontradas, 
-- e SECURITY DEFINER faz a função rodar com privilégios do criador (postgres), ignorando RLS.

CREATE OR REPLACE FUNCTION get_my_role() 
RETURNS TEXT AS $$
BEGIN
  RETURN (SELECT role FROM profiles WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION get_my_school_id() 
RETURNS UUID AS $$
BEGIN
  RETURN (SELECT school_id FROM profiles WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

-- 2. Funções de verificação simplificadas
CREATE OR REPLACE FUNCTION is_super_admin() RETURNS BOOLEAN AS $$
BEGIN
  RETURN get_my_role() = 'super_admin';
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
BEGIN
  RETURN get_my_role() IN ('admin', 'super_admin');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_staff() RETURNS BOOLEAN AS $$
BEGIN
  RETURN get_my_role() IN ('admin', 'monitor', 'super_admin');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

-- 3. Aplicar novas políticas para PROFILES (A mais crítica para recursão)
DROP POLICY IF EXISTS "Profiles: Admin vê tudo da creche, outros veem a si mesmos" ON profiles;
DROP POLICY IF EXISTS "Profiles isolados por creche" ON profiles;
DROP POLICY IF EXISTS "Super Admin Full Access" ON profiles;

CREATE POLICY "Profiles: Self access" ON profiles
FOR ALL TO authenticated
USING (id = auth.uid());

CREATE POLICY "Profiles: Admin access" ON profiles
FOR SELECT TO authenticated
USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin') OR 
  (get_my_role() = 'super_admin')
);

-- 4. Atualizar políticas para outras tabelas para usar as novas funções seguras
-- CHILDREN
DROP POLICY IF EXISTS "Children: Staff vê tudo da creche, Pais veem seus filhos" ON children;
DROP POLICY IF EXISTS "Crianças isoladas por creche" ON children;
DROP POLICY IF EXISTS "Super Admin Full Access" ON children;

CREATE POLICY "Children: Access" ON children
FOR ALL TO authenticated
USING (
  is_super_admin() OR
  (school_id = get_my_school_id() AND is_staff()) OR
  (id IN (SELECT child_id FROM parent_child_relationships WHERE parent_id = auth.uid()))
);

-- DIARY ENTRIES
DROP POLICY IF EXISTS "Diary: Staff gerencia, Pais veem de seus filhos" ON diary_entries;
DROP POLICY IF EXISTS "Diário isolado por creche" ON diary_entries;
DROP POLICY IF EXISTS "Super Admin Full Access" ON diary_entries;

CREATE POLICY "Diary: Access" ON diary_entries
FOR ALL TO authenticated
USING (
  is_super_admin() OR
  (school_id = get_my_school_id() AND is_staff()) OR
  (child_id IN (SELECT child_id FROM parent_child_relationships WHERE parent_id = auth.uid()))
);

-- SCHOOLS
DROP POLICY IF EXISTS "Super Admin Full Access" ON schools;
CREATE POLICY "Schools: Access" ON schools
FOR ALL TO authenticated
USING (
  is_super_admin() OR
  (id = get_my_school_id() AND is_admin())
);

-- CLASSES
DROP POLICY IF EXISTS "Classes: Staff vê tudo, Admin gerencia" ON classes;
DROP POLICY IF EXISTS "Classes isoladas por creche" ON classes;
DROP POLICY IF EXISTS "Super Admin Full Access" ON classes;

CREATE POLICY "Classes: Access" ON classes
FOR ALL TO authenticated
USING (
  is_super_admin() OR
  (school_id = get_my_school_id() AND is_staff())
);

-- NOTIFICATIONS
DROP POLICY IF EXISTS "Notifications: Staff cria, Todos da creche veem" ON notifications;
DROP POLICY IF EXISTS "Notificações isoladas por creche" ON notifications;
DROP POLICY IF EXISTS "Super Admin Full Access" ON notifications;

CREATE POLICY "Notifications: Access" ON notifications
FOR ALL TO authenticated
USING (
  is_super_admin() OR
  (school_id = get_my_school_id())
);

-- COMMUNITY MESSAGES
DROP POLICY IF EXISTS "Community: Todos da creche participam" ON community_messages;
DROP POLICY IF EXISTS "Comunidade isolada por creche" ON community_messages;
DROP POLICY IF EXISTS "Super Admin Full Access" ON community_messages;

CREATE POLICY "Community: Access" ON community_messages
FOR ALL TO authenticated
USING (
  is_super_admin() OR
  (school_id = get_my_school_id())
);

-- PRIVATE MESSAGES
DROP POLICY IF EXISTS "Super Admin Full Access" ON private_messages;
CREATE POLICY "Private Messages: Access" ON private_messages
FOR ALL TO authenticated
USING (
  is_super_admin() OR
  (sender_id = auth.uid() OR receiver_id = auth.uid())
);

-- PARENT CHILD RELATIONSHIPS
DROP POLICY IF EXISTS "Super Admin Full Access" ON parent_child_relationships;
CREATE POLICY "Parent Child Relationships: Access" ON parent_child_relationships
FOR ALL TO authenticated
USING (
  is_super_admin() OR
  (parent_id = auth.uid()) OR
  (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'monitor') AND school_id = (SELECT school_id FROM children WHERE id = child_id)))
);

-- Garantir que RLS está habilitado em tudo
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE children ENABLE ROW LEVEL SECURITY;
ALTER TABLE diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_child_relationships ENABLE ROW LEVEL SECURITY;
