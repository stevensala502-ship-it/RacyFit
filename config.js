/**
 * RacyFit – Configuração
 * Preenche SUPABASE_URL e SUPABASE_ANON_KEY para activar o backend.
 * Enquanto estiverem vazios (ou sem internet), a app usa localStorage offline.
 */
const RACYFIT_CONFIG = {
  SUPABASE_URL: '',          // ex: 'https://xxxxx.supabase.co'
  SUPABASE_ANON_KEY: '',     // ex: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'

  APP_NAME: 'RacyFit',
  APP_VERSION: '1.1.0',
  CURRENCY: 'AOA',
  DEFAULT_GOAL_CALORIES: 2200,

  PROVINCES: [
    'Luanda', 'Benguela', 'Huíla', 'Huambo', 'Cabinda', 'Malanje',
    'Uíge', 'Cuanza Sul', 'Cuanza Norte', 'Lunda Norte', 'Lunda Sul',
    'Moxico', 'Cuando Cubango', 'Namibe', 'Cunene', 'Bengo', 'Zaire', 'Bié'
  ],

  ROLES: {
    SUPERADMIN: 'SuperAdmin',
    DONO: 'DonoGinasio',
    PT: 'PersonalTrainer',
    ALUNO: 'Aluno'
  },

  TRAINING_LOCATIONS: [
    { id: 'casa', name: 'Casa', subtitle: 'Treino doméstico', icon: 'fa-home' },
    { id: 'ginasio', name: 'Ginásio', subtitle: 'Equipamentos de musculação', icon: 'fa-dumbbell' },
    { id: 'arlivre', name: 'Ar Livre / HIIT', subtitle: 'Treino funcional e alta intensidade', icon: 'fa-person-running' }
  ],

  MUSCLE_GROUPS: [
    { id: 'peito', name: 'Peito', icon: 'fa-heart' },
    { id: 'costas', name: 'Costas', icon: 'fa-child' },
    { id: 'ombros', name: 'Ombros', icon: 'fa-user' },
    { id: 'biceps', name: 'Bíceps', icon: 'fa-hand-fist' },
    { id: 'triceps', name: 'Tríceps', icon: 'fa-hand' },
    { id: 'abdominais', name: 'Abdominais', icon: 'fa-fire' },
    { id: 'inferiores', name: 'Membros Inferiores', icon: 'fa-person-walking' }
  ]
};

const USE_SUPABASE = !!(RACYFIT_CONFIG.SUPABASE_URL && RACYFIT_CONFIG.SUPABASE_ANON_KEY);
let supabaseClient = null;

function initSupabase() {
  if (!USE_SUPABASE || typeof supabase === 'undefined') return null;
  try {
    supabaseClient = supabase.createClient(RACYFIT_CONFIG.SUPABASE_URL, RACYFIT_CONFIG.SUPABASE_ANON_KEY);
    return supabaseClient;
  } catch (e) {
    console.warn('Supabase init failed, using localStorage:', e);
    return null;
  }
}
