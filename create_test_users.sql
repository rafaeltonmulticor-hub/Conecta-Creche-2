-- ===============================================================
-- CRIAÇÃO DE USUÁRIOS DE TESTE (CEO, CRECHE, MONITOR, PAI)
-- ===============================================================

-- 1. Garantir que a extensão pgcrypto está habilitada para hashing de senhas
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Atualizar restrição de cargos para incluir 'super_admin'
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('parent', 'monitor', 'admin', 'super_admin'));

-- 3. Criar tabela de relacionamentos se não existir (necessária para o sistema)
CREATE TABLE IF NOT EXISTS parent_child_relationships (
    parent_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    child_id UUID REFERENCES children(id) ON DELETE CASCADE,
    PRIMARY KEY (parent_id, child_id)
);

-- 4. Garantir que Super Admin (CEO) tenha acesso total via RLS
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN 
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        AND table_name IN ('profiles', 'schools', 'children', 'classes', 'diary_entries', 'medications', 'notifications', 'events', 'community_messages', 'private_messages', 'invoices', 'plans', 'parent_child_relationships')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Super Admin Full Access" ON %I', t);
        EXECUTE format('CREATE POLICY "Super Admin Full Access" ON %I FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = ''super_admin''))', t);
    END LOOP;
END $$;

DO $$
DECLARE
    v_school_id UUID := '1cefec63-98c6-4df6-a32d-4192869f27c7';
    v_ceo_email TEXT := 'ceo@teste.com';
    v_creche_email TEXT := 'creche@teste.com';
    v_monitor_email TEXT := 'monitor@teste.com';
    v_pai_email TEXT := 'pai@teste.com';
    v_password TEXT := '123456';
    v_hashed_password TEXT;
    
    v_ceo_uid UUID;
    v_creche_uid UUID;
    v_monitor_uid UUID;
    v_pai_uid UUID;
    v_child_id UUID;
BEGIN
    -- Gerar hash da senha
    v_hashed_password := crypt(v_password, gen_salt('bf'));

    -- 1. Criar a Creche Exemplo
    INSERT INTO schools (id, name, address, status, plan_id)
    VALUES (v_school_id, 'Creche Exemplo', 'Rua dos Testes, 123', 'active', 'intermediate')
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;

    -- 2. Criar Usuários no Auth (auth.users)
    
    -- CEO
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = v_ceo_email) THEN
        INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
        VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', v_ceo_email, v_hashed_password, now(), '{"provider":"email","providers":["email"]}', '{"name":"CEO Teste"}', now(), now(), '', '', '', '');
    END IF;
    SELECT id INTO v_ceo_uid FROM auth.users WHERE email = v_ceo_email;

    -- Creche Admin
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = v_creche_email) THEN
        INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
        VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', v_creche_email, v_hashed_password, now(), '{"provider":"email","providers":["email"]}', '{"name":"Creche Exemplo"}', now(), now(), '', '', '', '');
    END IF;
    SELECT id INTO v_creche_uid FROM auth.users WHERE email = v_creche_email;

    -- Monitor
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = v_monitor_email) THEN
        INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
        VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', v_monitor_email, v_hashed_password, now(), '{"provider":"email","providers":["email"]}', '{"name":"Monitor Teste"}', now(), now(), '', '', '', '');
    END IF;
    SELECT id INTO v_monitor_uid FROM auth.users WHERE email = v_monitor_email;

    -- Pai
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = v_pai_email) THEN
        INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
        VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', v_pai_email, v_hashed_password, now(), '{"provider":"email","providers":["email"]}', '{"name":"Pai Teste"}', now(), now(), '', '', '', '');
    END IF;
    SELECT id INTO v_pai_uid FROM auth.users WHERE email = v_pai_email;

    -- 3. Criar Perfis (Profiles)
    
    -- CEO
    INSERT INTO profiles (id, name, email, role)
    VALUES (v_ceo_uid, 'CEO Teste', v_ceo_email, 'super_admin')
    ON CONFLICT (id) DO UPDATE SET role = 'super_admin';

    -- Creche Admin
    INSERT INTO profiles (id, name, email, role, school_id)
    VALUES (v_creche_uid, 'Creche Exemplo Admin', v_creche_email, 'admin', v_school_id)
    ON CONFLICT (id) DO UPDATE SET school_id = v_school_id, role = 'admin';

    -- Monitor
    INSERT INTO profiles (id, name, email, role, school_id)
    VALUES (v_monitor_uid, 'Monitor Teste', v_monitor_email, 'monitor', v_school_id)
    ON CONFLICT (id) DO UPDATE SET school_id = v_school_id, role = 'monitor';

    -- Pai
    INSERT INTO profiles (id, name, email, role, school_id, child_name)
    VALUES (v_pai_uid, 'Pai Teste', v_pai_email, 'parent', v_school_id, 'Criança Teste')
    ON CONFLICT (id) DO UPDATE SET school_id = v_school_id, role = 'parent', child_name = 'Criança Teste';

    -- 4. Criar Criança (Sem ON CONFLICT para evitar erro de constraint ausente)
    SELECT id INTO v_child_id FROM children WHERE name = 'Criança Teste' AND school_id = v_school_id LIMIT 1;
    
    IF v_child_id IS NULL THEN
        v_child_id := gen_random_uuid();
        INSERT INTO children (id, name, school_id, parent_uids)
        VALUES (v_child_id, 'Criança Teste', v_school_id, ARRAY[v_pai_uid]);
    ELSE
        -- Garantir que o pai está no array de parent_uids
        UPDATE children 
        SET parent_uids = array_append(array_remove(parent_uids, v_pai_uid), v_pai_uid)
        WHERE id = v_child_id;
    END IF;

    -- 5. Criar Vínculo Pai -> Criança na tabela de relacionamentos
    INSERT INTO parent_child_relationships (parent_id, child_id)
    VALUES (v_pai_uid, v_child_id)
    ON CONFLICT (parent_id, child_id) DO NOTHING;

END $$;
