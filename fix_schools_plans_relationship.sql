-- ===============================================================
-- CORREÇÃO DE RELACIONAMENTO: SCHOOLS -> PLANS
-- ===============================================================

-- 1. Garantir que a tabela plans existe com a estrutura correta
CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    max_children INTEGER DEFAULT 0,
    features JSONB DEFAULT '[]',
    ai_limit TEXT DEFAULT 'none',
    price DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Garantir que a coluna plan_id existe na tabela schools
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='schools' AND column_name='plan_id') THEN
        ALTER TABLE schools ADD COLUMN plan_id TEXT;
    END IF;
END $$;

-- 3. Migrar dados da coluna antiga 'plan' para 'plan_id' se necessário
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='schools' AND column_name='plan') THEN
        UPDATE schools SET plan_id = plan WHERE plan_id IS NULL AND plan IS NOT NULL;
    END IF;
END $$;

-- 4. Adicionar a constraint de chave estrangeira explicitamente
-- Isso permite que o PostgREST (Supabase) reconheça o relacionamento para JOINS
ALTER TABLE schools DROP CONSTRAINT IF EXISTS schools_plan_id_fkey;
ALTER TABLE schools 
ADD CONSTRAINT schools_plan_id_fkey 
FOREIGN KEY (plan_id) 
REFERENCES plans(id) 
ON UPDATE CASCADE 
ON DELETE SET NULL;

-- 5. Definir um plano padrão para escolas que não possuem um
UPDATE schools SET plan_id = 'basic' WHERE plan_id IS NULL;

-- 5. Habilitar RLS e Políticas para garantir visibilidade
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Planos visíveis para todos autenticados" ON plans;
CREATE POLICY "Planos visíveis para todos autenticados" ON plans
FOR SELECT TO authenticated USING (true);

-- 6. Recarregar o cache do esquema (PostgREST)
-- Nota: No Supabase isso é automático, mas rodar este SQL garante a estrutura.
NOTIFY pgrst, 'reload schema';
