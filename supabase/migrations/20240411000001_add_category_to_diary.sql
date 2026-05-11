
-- Add category column to diary_entries table
ALTER TABLE diary_entries ADD COLUMN IF NOT EXISTS category TEXT;

-- Update existing entries to have a category based on which JSONB field is populated
UPDATE diary_entries SET category = 'feeding' WHERE feeding IS NOT NULL AND feeding != '{}' AND category IS NULL;
UPDATE diary_entries SET category = 'hygiene' WHERE hygiene IS NOT NULL AND hygiene != '{}' AND category IS NULL;
UPDATE diary_entries SET category = 'sleep' WHERE sleep IS NOT NULL AND sleep != '{}' AND category IS NULL;
UPDATE diary_entries SET category = 'mood' WHERE mood IS NOT NULL AND mood != '{}' AND category IS NULL;
UPDATE diary_entries SET category = 'water' WHERE water IS NOT NULL AND water != '{}' AND category IS NULL;
UPDATE diary_entries SET category = 'absence' WHERE absence IS NOT NULL AND absence != '{}' AND category IS NULL;
