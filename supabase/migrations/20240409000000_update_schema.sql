
-- 1. Update Profiles Table with new fields
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pediatrician_name TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pediatrician_phone TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS emergency_numbers TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS class_id TEXT DEFAULT 'Maternal I';

-- 2. Update Diary Entries to reference profiles instead of children
-- First, drop the old constraint if it exists
ALTER TABLE diary_entries DROP CONSTRAINT IF EXISTS diary_entries_child_id_fkey;
-- Change the reference to profiles
ALTER TABLE diary_entries 
  ALTER COLUMN child_id TYPE UUID,
  ADD CONSTRAINT diary_entries_child_id_fkey FOREIGN KEY (child_id) REFERENCES profiles(id) ON DELETE CASCADE;

-- 3. Update Community Chat with comments
ALTER TABLE community_chat ADD COLUMN IF NOT EXISTS comments JSONB DEFAULT '[]';

-- 4. Create Private Messages Table
CREATE TABLE IF NOT EXISTS private_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  participants UUID[] NOT NULL,
  sender_id UUID REFERENCES profiles(id),
  text TEXT,
  photo_url TEXT,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Enable Row Level Security (RLS)
ALTER TABLE private_messages ENABLE ROW LEVEL SECURITY;

-- 6. Policies for Private Messages
DROP POLICY IF EXISTS "Users can see their own private messages" ON private_messages;
CREATE POLICY "Users can see their own private messages" ON private_messages
  FOR SELECT USING (auth.uid() = ANY(participants));

DROP POLICY IF EXISTS "Users can insert their own private messages" ON private_messages;
CREATE POLICY "Users can insert their own private messages" ON private_messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- 7. Update Community Chat Policies for real-time and comments
DROP POLICY IF EXISTS "Anyone can see community chat" ON community_chat;
CREATE POLICY "Anyone can see community chat" ON community_chat
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Authenticated users can insert community chat" ON community_chat;
CREATE POLICY "Authenticated users can insert community chat" ON community_chat
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users can update community chat for comments" ON community_chat;
CREATE POLICY "Users can update community chat for comments" ON community_chat
  FOR UPDATE USING (TRUE);
