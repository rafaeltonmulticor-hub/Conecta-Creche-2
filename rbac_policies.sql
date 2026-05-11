-- ===============================================================
-- POLÍTICAS DE SEGURANÇA POR PERFIL (RBAC + MULTI-TENANT)
-- ===============================================================

-- 1. Funções Auxiliares de Perfil
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
  SELECT role = 'admin' FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION is_staff() RETURNS BOOLEAN AS $$
  SELECT role IN ('admin', 'monitor') FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 2. Atualização de Restrições
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('parent', 'monitor', 'admin'));

-- 2. Atualização de Políticas (Exemplos principais)

-- PROFILES
DROP POLICY IF EXISTS "Profiles isolados por creche" ON profiles;
CREATE POLICY "Profiles: Admin vê tudo da creche, outros veem a si mesmos" ON profiles
FOR ALL TO authenticated
USING (
  (school_id = get_user_school_id() AND is_admin()) OR 
  (id = auth.uid())
);

-- CHILDREN
DROP POLICY IF EXISTS "Crianças isoladas por creche" ON children;
CREATE POLICY "Children: Staff vê tudo da creche, Pais veem seus filhos" ON children
FOR ALL TO authenticated
USING (
  (school_id = get_user_school_id() AND is_staff()) OR
  (id IN (SELECT child_id FROM parent_child_relationships WHERE parent_id = auth.uid()))
);

-- DIARY ENTRIES
DROP POLICY IF EXISTS "Diário isolado por creche" ON diary_entries;
CREATE POLICY "Diary: Staff gerencia, Pais veem de seus filhos" ON diary_entries
FOR ALL TO authenticated
USING (
  (school_id = get_user_school_id() AND is_staff()) OR
  (child_id IN (SELECT child_id FROM parent_child_relationships WHERE parent_id = auth.uid()))
);

-- CLASSES
DROP POLICY IF EXISTS "Classes isoladas por creche" ON classes;
CREATE POLICY "Classes: Staff vê tudo, Admin gerencia" ON classes
FOR ALL TO authenticated
USING (school_id = get_user_school_id())
WITH CHECK (is_admin());

-- NOTIFICATIONS
DROP POLICY IF EXISTS "Notificações isoladas por creche" ON notifications;
CREATE POLICY "Notifications: Staff cria, Todos da creche veem" ON notifications
FOR ALL TO authenticated
USING (school_id = get_user_school_id());

-- COMUNIDADE
DROP POLICY IF EXISTS "Comunidade isolada por creche" ON community_messages;
CREATE POLICY "Community: Todos da creche participam" ON community_messages
FOR ALL TO authenticated
USING (school_id = get_user_school_id());
