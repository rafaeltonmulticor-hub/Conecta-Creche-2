-- ===============================================================
-- ESTRUTURA DE PLANOS POR CRECHE (SUBSCRIPTION SYSTEM)
-- ===============================================================

-- 1. Criar tabela de planos
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  max_children INTEGER NOT NULL,
  features JSONB NOT NULL DEFAULT '[]',
  ai_limit TEXT NOT NULL CHECK (ai_limit IN ('none', 'standard', 'advanced')),
  price DECIMAL(10,2) DEFAULT 0
);

-- 2. Inserir os planos padrão
INSERT INTO plans (id, name, max_children, features, ai_limit, price) VALUES
('basic', 'Plano Básico', 20, '["diary", "chat"]', 'none', 99.90),
('intermediate', 'Plano Intermediário', 50, '["diary", "chat", "community", "calendar"]', 'standard', 199.90),
('premium', 'Plano Premium', 200, '["diary", "chat", "community", "calendar", "ai", "gallery"]', 'advanced', 399.90)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  max_children = EXCLUDED.max_children,
  features = EXCLUDED.features,
  ai_limit = EXCLUDED.ai_limit,
  price = EXCLUDED.price;

-- 3. Atualizar a tabela de escolas para usar plan_id
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='schools' AND column_name='plan_id') THEN
        ALTER TABLE schools ADD COLUMN plan_id TEXT REFERENCES plans(id) DEFAULT 'basic';
    END IF;
END $$;

-- Migrar dados da coluna antiga 'plan' para 'plan_id' (se existir)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='schools' AND column_name='plan') THEN
        UPDATE schools SET plan_id = 'premium' WHERE plan = 'premium' AND plan_id = 'basic';
        UPDATE schools SET plan_id = 'basic' WHERE (plan = 'free' OR plan IS NULL) AND plan_id = 'basic';
    END IF;
END $$;

-- 4. Função para verificar limite de crianças
CREATE OR REPLACE FUNCTION check_child_limit()
RETURNS TRIGGER AS $$
DECLARE
    current_count INTEGER;
    max_allowed INTEGER;
BEGIN
    -- Contar crianças atuais da escola
    SELECT COUNT(*) INTO current_count FROM children WHERE school_id = NEW.school_id;
    
    -- Obter limite do plano da escola
    SELECT p.max_children INTO max_allowed 
    FROM plans p 
    JOIN schools s ON s.plan_id = p.id 
    WHERE s.id = NEW.school_id;

    IF current_count >= max_allowed THEN
        RAISE EXCEPTION 'Limite de crianças atingido para o plano atual (% de %).', current_count, max_allowed;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Gatilho para impedir inserção acima do limite
DROP TRIGGER IF EXISTS tr_check_child_limit ON children;
CREATE TRIGGER tr_check_child_limit
BEFORE INSERT ON children
FOR EACH ROW EXECUTE FUNCTION check_child_limit();

-- 5. Habilitar RLS para planos (Leitura pública para autenticados)
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Planos visíveis para todos autenticados" ON plans;
CREATE POLICY "Planos visíveis para todos autenticados" ON plans
FOR SELECT TO authenticated USING (true);
