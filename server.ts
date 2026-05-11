import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabaseAdmin = (supabaseUrl && supabaseServiceKey) 
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API rotas
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Rota administrativa para criar usuário (Auth + Profile)
  app.post("/api/admin/users", async (req, res) => {
    if (!supabaseAdmin) {
      return res.status(500).json({ error: "Servidor não configurado com SUPABASE_SERVICE_ROLE_KEY" });
    }

    const { email, password, name, role, school_id } = req.body;

    try {
      // 1. Criar no Auth
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name, role, school_id }
      });

      if (authError) throw authError;

      const userId = authData.user.id;

      // 2. Criar ou atualizar no Profiles (usando upsert para evitar erro se gatilho já tiver criado)
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: userId,
          name,
          email,
          role,
          school_id,
          active: true,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });

      if (profileError) {
        // Rollback Auth se falhar no Profile
        await supabaseAdmin.auth.admin.deleteUser(userId);
        throw profileError;
      }

      res.status(201).json({ user: authData.user });
    } catch (error: any) {
      console.error("Erro ao criar usuário:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Rota administrativa para deletar usuário (Auth + Profile)
  app.delete("/api/admin/users/:uid", async (req, res) => {
    if (!supabaseAdmin) {
      return res.status(500).json({ error: "Servidor não configurado com SUPABASE_SERVICE_ROLE_KEY" });
    }

    const { uid } = req.params;

    try {
      // 1. Deletar do Auth
      const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(uid);
      if (authError) {
        console.warn("Aviso ao deletar do Auth (pode já não existir):", authError.message);
      }

      // 2. Deletar do Profiles (o restante da lógica de limpeza de arquivos/vínculos continua no frontend por enquanto ou nas policies)
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .delete()
        .eq('id', uid);

      if (profileError) throw profileError;

      res.status(200).json({ success: true });
    } catch (error: any) {
      console.error("Erro ao deletar usuário:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Rota administrativa para sincronizar Auth -> Profiles
  app.post("/api/admin/sync", async (req, res) => {
    if (!supabaseAdmin) {
      return res.status(500).json({ error: "Servidor não configurado com SUPABASE_SERVICE_ROLE_KEY" });
    }

    const { school_id } = req.body;

    try {
      const { data: { users: authUsers }, error: authError } = await supabaseAdmin.auth.admin.listUsers();
      if (authError) throw authError;

      let fixedCount = 0;
      for (const authUser of authUsers) {
        const metadata = authUser.user_metadata;
        const authSchoolId = metadata?.school_id;

        if (authSchoolId === school_id) {
          const { data: profile } = await supabaseAdmin
            .from('profiles')
            .select('id')
            .eq('id', authUser.id)
            .maybeSingle();

          if (!profile) {
            await supabaseAdmin.from('profiles').insert({
              id: authUser.id,
              name: metadata?.name || authUser.email?.split('@')[0] || 'Usuário',
              email: authUser.email,
              role: metadata?.role || 'parent',
              school_id: school_id,
              active: true,
              updated_at: new Date().toISOString()
            });
            fixedCount++;
          }
        }
      }
      res.json({ fixedCount });
    } catch (error: any) {
      console.error("Erro na sincronização:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
