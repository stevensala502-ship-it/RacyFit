# RacyFit v2.0 – Produção

PWA de saúde e fitness para Angola (HTML + CSS + JS vanilla, sem frameworks).

## Arranque
Abra `index.html` ou sirva com:
```
npx serve .
python3 -m http.server 3000
```

## Funcionalidades
- Login Apple / Google / E-mail com badge "Último usado"
- Registo rápido (Nome + Email + Password)
- Fluxo Aluno: Local → Grupo muscular → Plano 4 semanas
- Treino guiado: botão "Concluir Exercício" + cronómetro de descanso
- Partilha WhatsApp após treino ou corrida GPS
- Registo nutricional angolano
- Ranking de corridas
- Mensalidade AOA com comprovativo e confirmação pelo dono
- Supabase híbrido + localStorage offline
- PWA instalável

## Configuração (config.js)
- SUPABASE_URL / SUPABASE_ANON_KEY
- PAYMENT: iban, multicaixa, entity, monthlyFee

A app arranca limpa, sem dados de demonstração.
