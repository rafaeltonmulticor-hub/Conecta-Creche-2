-- 1. ATUALIZAÇÃO DA TABELA DE DIÁRIO (DIARY_ENTRIES)
-- Garante que todos os campos necessários existam para os diferentes tipos de lançamentos
ALTER TABLE public.diary_entries 
DROP COLUMN IF EXISTS mood;

ALTER TABLE public.diary_entries 
ADD COLUMN IF NOT EXISTS mood JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS sleep JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS water JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS absence JSONB DEFAULT '{}';

-- 2. LIMPEZA DE DADOS ANTIGOS (OPCIONAL MAS RECOMENDADO)
-- Garante que não existam valores nulos que possam quebrar a interface
UPDATE public.diary_entries SET feeding = '{}' WHERE feeding IS NULL;
UPDATE public.diary_entries SET hygiene = '{}' WHERE hygiene IS NULL;
UPDATE public.diary_entries SET mood = '{}' WHERE mood IS NULL;
UPDATE public.diary_entries SET sleep = '{}' WHERE sleep IS NULL;
UPDATE public.diary_entries SET water = '{}' WHERE water IS NULL;
UPDATE public.diary_entries SET absence = '{}' WHERE absence IS NULL;
