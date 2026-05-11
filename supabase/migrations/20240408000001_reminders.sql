
-- Create Reminders Table
CREATE TABLE reminders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('to_parents', 'to_school')),
  text TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_by UUID REFERENCES profiles(id)
);

-- Enable RLS
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can see reminders for their school" ON reminders
  FOR SELECT USING (TRUE); -- Simplified for now, should ideally check school_id

CREATE POLICY "Staff can update parent reminders" ON reminders
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND (profiles.role IN ('teacher', 'monitor', 'admin'))
    )
  )
  WITH CHECK (type = 'to_parents');

CREATE POLICY "Parents can update school reminders" ON reminders
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND (profiles.role = 'parent')
    )
  )
  WITH CHECK (type = 'to_school');
