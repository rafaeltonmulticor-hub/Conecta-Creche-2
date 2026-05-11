-- 1. Controle de IA nos Planos
ALTER TABLE plans ADD COLUMN IF NOT EXISTS has_ai BOOLEAN DEFAULT FALSE;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS ai_daily_limit INTEGER DEFAULT 0;

-- Atualizar limites dos planos padrão
UPDATE plans SET has_ai = FALSE, ai_daily_limit = 0 WHERE id = 'basic';
UPDATE plans SET has_ai = TRUE, ai_daily_limit = 10 WHERE id = 'intermediate';
UPDATE plans SET has_ai = TRUE, ai_daily_limit = 50 WHERE id = 'premium';

-- 2. Tabela de Uso de IA
CREATE TABLE IF NOT EXISTS ai_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    usage_date DATE DEFAULT CURRENT_DATE,
    count INTEGER DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE(school_id, user_id, usage_date)
);

-- RLS para ai_usage
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários veem seu próprio uso" ON ai_usage
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Usuários inserem/atualizam seu próprio uso" ON ai_usage
    FOR ALL USING (auth.uid() = user_id);

-- 3. Estrutura de Cobrança Recorrente (Complemento)
ALTER TABLE schools ADD COLUMN IF NOT EXISTS subscription_id TEXT; -- ID do Gateway (Stripe/Asaas)
ALTER TABLE schools ADD COLUMN IF NOT EXISTS customer_id TEXT;     -- ID do Cliente no Gateway
ALTER TABLE schools ADD COLUMN IF NOT EXISTS billing_status TEXT DEFAULT 'active'; -- active, past_due, canceled

-- 4. Função para incrementar uso de IA de forma atômica
CREATE OR REPLACE FUNCTION increment_ai_usage(p_school_id UUID, p_user_id UUID)
RETURNS VOID AS $$
BEGIN
    INSERT INTO ai_usage (school_id, user_id, usage_date, count)
    VALUES (p_school_id, p_user_id, CURRENT_DATE, 1)
    ON CONFLICT (school_id, user_id, usage_date)
    DO UPDATE SET count = ai_usage.count + 1;
END;
$$ LANGUAGE plpgsql;
