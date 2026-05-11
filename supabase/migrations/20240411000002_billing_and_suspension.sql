-- 1. Adicionar campos de status e faturamento na tabela schools
ALTER TABLE schools ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'trial'));
ALTER TABLE schools ADD COLUMN IF NOT EXISTS billing_cycle TEXT DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly'));
ALTER TABLE schools ADD COLUMN IF NOT EXISTS next_billing_date TIMESTAMP WITH TIME ZONE DEFAULT (now() + interval '30 days');
ALTER TABLE schools ADD COLUMN IF NOT EXISTS payment_method TEXT CHECK (payment_method IN ('pix', 'credit_card', 'boleto'));

-- 2. Criar tabela de faturas (invoices) para histórico e integração com gateway
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue', 'cancelled')),
    payment_method TEXT CHECK (payment_method IN ('pix', 'credit_card', 'boleto')),
    pix_qr_code TEXT,
    pix_copy_paste TEXT,
    boleto_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    paid_at TIMESTAMP WITH TIME ZONE,
    due_date TIMESTAMP WITH TIME ZONE NOT NULL
);

-- 3. Habilitar RLS para invoices
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- 4. Políticas para faturas
CREATE POLICY "Admins podem ver faturas da sua creche" ON invoices
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.school_id = invoices.school_id 
            AND profiles.role = 'admin'
        )
    );

-- 5. Função para verificar inadimplência (pode ser usada em triggers ou RPC)
CREATE OR REPLACE FUNCTION check_school_status()
RETURNS TRIGGER AS $$
BEGIN
    -- Se a creche estiver suspensa, impedir inserções/atualizações de dados operacionais
    IF EXISTS (
        SELECT 1 FROM schools 
        WHERE id = NEW.school_id AND status = 'suspended'
    ) THEN
        RAISE EXCEPTION 'Acesso suspenso por inadimplência. Por favor, regularize sua assinatura.';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 6. Aplicar gatilhos de bloqueio em tabelas operacionais
-- Exemplo para diary_entries
DROP TRIGGER IF EXISTS tr_check_status_diary ON diary_entries;
CREATE TRIGGER tr_check_status_diary
    BEFORE INSERT OR UPDATE ON diary_entries
    FOR EACH ROW EXECUTE FUNCTION check_school_status();

-- Exemplo para children
DROP TRIGGER IF EXISTS tr_check_status_children ON children;
CREATE TRIGGER tr_check_status_children
    BEFORE INSERT OR UPDATE ON children
    FOR EACH ROW EXECUTE FUNCTION check_school_status();
