
-- Add active column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;

-- Update existing profiles to be active by default
UPDATE profiles SET active = true WHERE active IS NULL;
