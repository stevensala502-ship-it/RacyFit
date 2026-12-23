/**
 * RacyFit – Configuração
 * Troca estas chaves pelas do teu projecto Supabase quando fores a produção.
 * Enquanto estiverem vazias, a app usa localStorage (modo demo offline).
 */
const RACYFIT_CONFIG = {
  // Supabase (deixar vazio = modo localStorage)
  SUPABASE_URL: '',          // ex: 'https://xxxxx.supabase.co'
  SUPABASE_ANON_KEY: '',     // ex: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'

  // App
  APP_NAME: 'RacyFit',
  APP_VERSION: '1.0.0',
  CURRENCY: 'AOA',
  DEFAULT_GOAL_CALORIES: 2200,

  // Províncias de Angola
  PROVINCES: [
    'Luanda', 'Benguela', 'Huíla', 'Huambo', 'Cabinda', 'Malanje',
    'Uíge', 'Cuanza Sul', 'Cuanza Norte', 'Lunda Norte', 'Lunda Sul',
    'Moxico', 'Cuando Cubango', 'Namibe', 'Cunene', 'Bengo', 'Zaire', 'Bié'
  ],

  // Roles
  ROLES: {
    SUPERADMIN: 'SuperAdmin',
    DONO: 'DonoGinasio',
    PT: 'PersonalTrainer',
    ALUNO: 'Aluno'
  }
};

// Detecta se Supabase está configurado
const USE_SUPABASE = !!(RACYFIT_CONFIG.SUPABASE_URL && RACYFIT_CONFIG.SUPABASE_ANON_KEY);
