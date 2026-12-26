# RacyFit – PWA Fitness Angola

Deploy Vercel: ficheiros na raiz, preset Other.

- App: `/` ou `/index.html`
- Admin: `/admin.html` (apenas SuperAdmin, DonoGinasio, PersonalTrainer)
- Suporte: mundomixa502@gmail.com
- Cache PWA: racyfit-cache-v4

Configure em `config.js`: SUPABASE_URL, SUPABASE_ANON_KEY, SUPERADMIN_EMAIL, SUPPORT_EMAIL, dados de pagamento AOA.

O SuperAdmin deve existir na tabela `users` (Supabase) ou ser criado no registo profissional com o e-mail definido em SUPERADMIN_EMAIL. Não há palavra-passe no código-fonte.
