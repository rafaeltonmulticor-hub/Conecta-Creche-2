import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function inspect() {
  // We try to fetch children. If RLS blocks, we might get empty.
  // But maybe we can fetch by ID if we knew it.
  // Since we don't, let's try to fetch all and see.
  const { data: children, error: cError } = await supabase.from('children').select('*');
  console.log("Children found:", children?.length || 0);
  if (children && children.length > 0) {
    console.log(JSON.stringify(children, null, 2));
  } else if (cError) {
    console.error("Error fetching children:", cError.message);
  }

  const { data: profiles, error: pError } = await supabase.from('profiles').select('id, name, role');
  console.log("Profiles found:", profiles?.length || 0);
  if (profiles) {
    console.log(JSON.stringify(profiles, null, 2));
  }
}

inspect();
