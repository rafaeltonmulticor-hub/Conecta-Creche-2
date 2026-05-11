-- 1. ADICIONAR PAPEL SUPER_ADMIN AO TIPO ENUM (se existir) OU ATUALIZAR CHECK CONSTRAINT
-- Como o Supabase usa texto simples para roles em muitos casos, vamos garantir que a constraint aceite 'super_admin'

-- 2. ATUALIZAR TABELA DE ESCOLAS COM CAMPOS DE FATURAMENTO
ALTER TABLE schools ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'trial';
ALTER TABLE schools ADD COLUMN IF NOT EXISTS base_price DECIMAL(10,2) DEFAULT 0;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10,2) DEFAULT 0;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS final_price DECIMAL(10,2) DEFAULT 0;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS next_billing_date TIMESTAMP WITH TIME ZONE;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS billing_status TEXT DEFAULT 'active';

-- 3. CRIAR TABELA DE PLANOS (se não existir)
CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    max_children INTEGER DEFAULT 0,
    features TEXT[] DEFAULT '{}',
    ai_limit TEXT DEFAULT 'none',
    price DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. INSERIR PLANOS PADRÃO
INSERT INTO plans (id, name, max_children, features, ai_limit, price)
VALUES 
('basic', 'Plano Básico', 20, '{"diary", "chat"}', 'none', 99.90),
('intermediate', 'Plano Intermediário', 50, '{"diary", "chat", "community", "calendar"}', 'standard', 199.90),
('premium', 'Plano Premium', 150, '{"diary", "chat", "community", "calendar", "ai"}', 'advanced', 399.90)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    max_children = EXCLUDED.max_children,
    features = EXCLUDED.features,
    ai_limit = EXCLUDED.ai_limit,
    price = EXCLUDED.price;

-- 5. CRIAR TABELA DE FATURAS/PAGAMENTOS
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL,
    status TEXT DEFAULT 'pending', -- 'paid', 'pending', 'failed', 'refunded'
    payment_method TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    paid_at TIMESTAMP WITH TIME ZONE
);

-- 6. ATUALIZAR O SEU USUÁRIO PARA SUPER_ADMIN
-- Substitua pelo seu ID de usuário se souber, ou use o e-mail
UPDATE profiles SET role = 'super_admin' WHERE email = 'rafaeltonmulticor@gmail.com';

-- 7. POLÍTICAS DE SEGURANÇA (RLS) PARA SUPER ADMIN
-- Permitir que super_admin veja e edite TUDO

-- Escolas
CREATE POLICY "Super admins can do everything on schools" 
ON schools FOR ALL 
USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin'));

-- Planos
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view plans" ON plans FOR SELECT USING (true);
CREATE POLICY "Super admins can manage plans" ON plans FOR ALL 
USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin'));

-- Faturas
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Schools can view their own invoices" ON invoices FOR SELECT 
USING (school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid()));
CREATE POLICY "Super admins can manage invoices" ON invoices FOR ALL 
USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin'));

-- 8. ÍNDICES PARA PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_schools_status ON schools(status);
CREATE INDEX IF NOT EXISTS idx_invoices_school_id ON invoices(school_id);
