/**
 * RacyFit – Configuração de Produção
 * Preenche SUPABASE_URL e SUPABASE_ANON_KEY para activar o backend.
 * Enquanto vazios (ou sem internet), usa localStorage offline.
 */
const RACYFIT_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  APP_NAME: 'RacyFit',
  APP_VERSION: '2.0.0',
  CURRENCY: 'AOA',
  DEFAULT_GOAL_CALORIES: 2200,
  DEFAULT_PROVINCE: 'Luanda',
  DEFAULT_ROLE: 'Aluno',

  /* Dados de pagamento (editar para o teu ginásio / conta) */
  PAYMENT: {
    iban: 'AO06 0000 0000 0000 0000 0000 0',
    multicaixa: '*144# ou App Multicaixa Express',
    entity: 'RacyFit Lda',
    monthlyFee: 15000,
    currency: 'AOA'
  },

  PROVINCES: [
    'Luanda', 'Benguela', 'Huíla', 'Huambo', 'Cabinda', 'Malanje',
    'Uíge', 'Cuanza Sul', 'Cuanza Norte', 'Lunda Norte', 'Lunda Sul',
    'Moxico', 'Cuando Cubango', 'Namibe', 'Cunene', 'Bengo', 'Zaire', 'Bié'
  ],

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

/** Logótipo SVG oficial RacyFit */
function racyfitLogoSVG(size) {
  const s = size || 48;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${s}" height="${s}" aria-label="RacyFit">
  <rect width="120" height="120" rx="24" fill="#0A0A0A"/>
  <!-- Linha de pulso: vermelho → verde -->
  <path d="M12 62 H28 L34 42 L42 78 L50 52 L56 62 H72" fill="none" stroke="url(#pulseGrad)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <defs>
    <linearGradient id="pulseGrad" x1="12" y1="62" x2="72" y2="62" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FF2A3C"/>
      <stop offset="100%" stop-color="#32D74B"/>
    </linearGradient>
  </defs>
  <!-- Letra R estilizada -->
  <text x="78" y="78" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-weight="900" font-size="52" fill="#FFFFFF" text-anchor="middle">R</text>
  <circle cx="78" cy="38" r="5" fill="#32D74B"/>
</svg>`;
}
