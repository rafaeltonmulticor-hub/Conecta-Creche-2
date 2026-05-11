-- 1. Habilitar RLS em todas as tabelas
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE children ENABLE ROW LEVEL SECURITY;
ALTER TABLE diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE medications ENABLE ROW LEVEL SECURITY;

-- 2. Função auxiliar para obter o school_id do usuário logado
CREATE OR REPLACE FUNCTION get_user_school_id()
RETURNS UUID AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 3. Políticas de Isolamento por Creche (Multi-Tenant)

-- PROFILES
DROP POLICY IF EXISTS "Profiles isolados por creche" ON profiles;
CREATE POLICY "Profiles isolados por creche" ON profiles
FOR ALL TO authenticated
USING (school_id = get_user_school_id() OR id = auth.uid());

-- CLASSES
DROP POLICY IF EXISTS "Classes isoladas por creche" ON classes;
CREATE POLICY "Classes isoladas por creche" ON classes
FOR ALL TO authenticated
USING (school_id = get_user_school_id());

-- CHILDREN
DROP POLICY IF EXISTS "Crianças isoladas por creche" ON children;
CREATE POLICY "Crianças isoladas por creche" ON children
FOR ALL TO authenticated
USING (school_id = get_user_school_id());

-- DIARY ENTRIES
DROP POLICY IF EXISTS "Diário isolado por creche" ON diary_entries;
CREATE POLICY "Diário isolado por creche" ON diary_entries
FOR ALL TO authenticated
USING (school_id = get_user_school_id());

-- NOTIFICATIONS
DROP POLICY IF EXISTS "Notificações isoladas por creche" ON notifications;
CREATE POLICY "Notificações isoladas por creche" ON notifications
FOR ALL TO authenticated
USING (school_id = get_user_school_id());

-- MENSAGENS COMUNITÁRIAS
DROP POLICY IF EXISTS "Comunidade isolada por creche" ON community_messages;
CREATE POLICY "Comunidade isolada por creche" ON community_messages
FOR ALL TO authenticated
USING (school_id = get_user_school_id());

-- EVENTOS
DROP POLICY IF EXISTS "Eventos isolados por creche" ON events;
CREATE POLICY "Eventos isolados por creche" ON events
FOR ALL TO authenticated
USING (school_id = get_user_school_id());
