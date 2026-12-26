# RacyFit v2.1 – Produção (Vercel-ready)

PWA HTML/CSS/JS vanilla para fitness em Angola.

## Deploy Vercel
1. Descompacte e faça upload da pasta `racyfit` (ou ligue o repositório).
2. Framework preset: Other. Output: raiz do projecto.
3. Abra o URL e instale como PWA no telemóvel.

## Funcionalidades
- Tema claro/escuro (botão sol/lua)
- Login Apple/Google/E-mail + registo por perfil (Aluno / PT / Dono)
- Fluxo: Local → Plano 4 semanas → Treino guiado + cronómetro
- Nav: Nutrição | Corrida | Perfil (+ chip Treinos)
- Perfil com foto, dados reais, mensalidade AOA
- Admin: 5 toques no logótipo ou admin.html (password em config.js)
- Modais Política de Privacidade e Termos de Uso
- Supabase híbrido + localStorage

## Config
Edite `config.js`: SUPABASE_*, PAYMENT.*, ADMIN_MASTER_PASSWORD.
