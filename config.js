/**
 * RacyFit – Configuração de Produção
 */
const RACYFIT_CONFIG = {
  SUPABASE_URL: 'https://uftuwxbprwfsmmuvlqgi.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable__3CVXf4pimHJVmYUvBxpDA_u5mhd0_D',
  APP_NAME: 'RacyFit',
  APP_VERSION: '2.1.0',
  CURRENCY: 'AOA',
  DEFAULT_GOAL_CALORIES: 2200,
  DEFAULT_PROVINCE: 'Luanda',
  /* Palavra-passe mestra do SuperAdmin (alterar em produção) */
  ADMIN_MASTER_PASSWORD: '1990Racy1%',

  PAYMENT: {
    iban: 'AO06 0055 0000 1275 4414 1019 4',
    multicaixa: '*954253426# ou App Multicaixa Express',
    entity: 'RacyFit Lda',
    monthlyFee: 15000,
    currency: 'AOA'
  },

  PROVINCES: [
    'Luanda', 'Benguela', 'Huíla', 'Huambo', 'Cabinda', 'Malanje',
    'Uíge', 'Cuanza Sul', 'Cuanza Norte', 'Lunda Norte', 'Lunda Sul',
    'Moxico', 'Moxico Leste', 'Cuando', 'Cubango', 'Namibe', 'Cunene', 'Bengo', 'Zaire', 'Icolo e Bengo', 'Bié'
  ],

  TRAINING_LOCATIONS: [
    { id: 'casa', name: 'Casa', subtitle: 'Treino doméstico', icon: 'fa-home' },
    { id: 'ginasio', name: 'Ginásio', subtitle: 'Equipamentos de musculação', icon: 'fa-dumbbell' },
    { id: 'arlivre', name: 'Ar Livre / HIIT', subtitle: 'Treino funcional e alta intensidade', icon: 'fa-person-running' }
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
    console.warn('Supabase init failed:', e);
    return null;
  }
}

function racyfitLogoSVG(size) {
  const s = size || 48;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${s}" height="${s}" aria-label="RacyFit">
  <rect width="120" height="120" rx="24" fill="#0A0A0A"/>
  <path d="M12 62 H28 L34 42 L42 78 L50 52 L56 62 H72" fill="none" stroke="url(#pulseGrad)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <defs>
    <linearGradient id="pulseGrad" x1="12" y1="62" x2="72" y2="62" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FF2A3C"/>
      <stop offset="100%" stop-color="#32D74B"/>
    </linearGradient>
  </defs>
  <text x="78" y="78" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-weight="900" font-size="52" fill="#FFFFFF" text-anchor="middle">R</text>
  <circle cx="78" cy="38" r="5" fill="#32D74B"/>
</svg>`;
}
