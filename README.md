# RacyFit – PWA Saúde & Fitness (Angola)

Aplicação **Progressive Web App** em HTML + CSS + JavaScript vanilla (sem React, Vue ou Angular).  
Leve, offline-first, pensada para telemóveis em Angola.

## Estrutura de ficheiros

```
racyfit/
├── index.html      → App principal (login + painéis)
├── admin.html      → Entrada rápida para gestão
├── styles.css      → Estilos (dark mode, mobile-first)
├── app.js          → Lógica completa da aplicação
├── config.js       → Configuração (Supabase, províncias, etc.)
├── sw.js           → Service Worker (cache offline)
├── manifest.json   → Manifesto PWA
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
└── README.md
```

## Como usar

1. Abra `index.html` no browser **ou** sirva com um servidor local:
   ```bash
   npx serve .
   # ou
   python3 -m http.server 3000
   ```
2. No telemóvel: abra o URL → “Adicionar ao ecrã inicial” (PWA instalável).

## Contas de demonstração (password: `123456`)

| Role              | Email                  |
|-------------------|------------------------|
| SuperAdmin        | superadmin@racyfit.ao  |
| Dono de Ginásio   | dono@ginasio.ao        |
| Personal Trainer  | pt@racyfit.ao          |
| Aluno             | aluno@racyfit.ao       |

## Funcionalidades

### Entidades
- **Users** – role, telefone, província (Angola), objectivo fitness
- **Gyms** – nome, localização, NIF, plano, dono
- **Workouts** – exercícios com séries/reps/descanso + conclusão
- **Meals** – diário alimentar com macros
- **Activities** – GPS (corrida/caminhada), ranking semanal

### Painel Aluno
1. **Gerador de Treino com IA** – objectivo, local, dias, lesões → plano guardado
2. **Scanner Nutricional Angolano** – funge, calulu, mufete, feijão de óleo de palma, etc.
3. **Corrida estilo Strava** – GPS real + ranking de km em Angola

### Painel Dono / PT
- Cadastrar alunos, atribuir treinos, controlar mensalidades em **AOA**

### SuperAdmin
- Dashboard + gestão de ginásios e utilizadores

## Supabase (opcional)

Edite `config.js` e preencha:

```js
SUPABASE_URL: 'https://xxxxx.supabase.co',
SUPABASE_ANON_KEY: 'eyJhbGciOi...',
```

Enquanto estiverem vazios, a app usa **localStorage** (modo demo offline).

## Design
- Preto profundo (`#0a0a0a`)
- Verde lima/esmeralda (`#84cc16`)
- Branco
- Totalmente responsivo (mobile-first)
- Navegação inferior estilo app nativa
- Instalável como PWA

## Requisitos técnicos
- Navegador moderno com suporte a Service Workers e Geolocation
- Sem build step – funciona directamente
