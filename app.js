/**
 * RacyFit v2.0 – Production
 * Offline localStorage + Supabase híbrido
 */
const DB_KEY = 'racyfit_db_v4';
const LAST_AUTH_KEY = 'racyfit_last_auth';

function todayStr() { return new Date().toISOString().slice(0, 10); }

const emptyDB = () => ({
  users: [],
  gyms: [],
  workouts: [],
  meals: [],
  activities: [],
  payments: []   // { id, userId, amount, status, proofDataUrl, createdAt, confirmedAt, confirmedBy }
});

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      const db = emptyDB();
      localStorage.setItem(DB_KEY, JSON.stringify(db));
      return db;
    }
    const parsed = JSON.parse(raw);
    if (!parsed.payments) parsed.payments = [];
    return parsed;
  } catch (e) {
    return emptyDB();
  }
}
function saveDB() { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

let db = loadDB();
let currentUser = null;
let alunoStep = { location: null, muscle: null, weekPlan: null };
let guided = { week: 0, day: 0, idx: 0 }; // current exercise index in guided mode
let restTimer = null;
let restSeconds = 0;

/* Exercise templates */
const EX_TEMPLATES = {
  casa: {
    peito: [['Flexões',3,'12','45'],['Flexões diamante',3,'10','45'],['Flexões inclinadas',3,'12','40'],['Prancha a braço',3,'30s','30']],
    costas: [['Superman',3,'15','30'],['Remada com toalha',3,'12','45'],['Elevação pélvica',3,'15','30'],['Prancha',3,'40s','30']],
    ombros: [['Elevação lateral com garrafas',3,'15','30'],['Desenvolvimento com garrafas',3,'12','40'],['Círculos de braço',3,'20','20']],
    biceps: [['Rosca com garrafas',3,'12','40'],['Rosca martelo',3,'12','40'],['Isometria de bíceps',3,'20s','30']],
    triceps: [['Mergulho no sofá',3,'12','45'],['Extensão com garrafa',3,'15','30'],['Flexão diamante',3,'10','45']],
    abdominais: [['Crunch',3,'20','30'],['Prancha',3,'40s','30'],['Mountain climbers',3,'30s','30'],['Leg raises',3,'15','30']],
    inferiores: [['Agachamento',4,'15','45'],['Lunges',3,'10/p','45'],['Elevação de gémeos',3,'20','30'],['Ponte de glúteos',3,'15','30']]
  },
  ginasio: {
    peito: [['Supino reto',4,'8-10','90'],['Supino inclinado',3,'10','75'],['Crucifixo',3,'12','60'],['Peck deck',3,'12','60']],
    costas: [['Puxada frontal',4,'8-10','90'],['Remada curvada',4,'8-10','90'],['Remada unilateral',3,'12','60'],['Pulldown',3,'12','60']],
    ombros: [['Desenvolvimento militar',4,'8-10','75'],['Elevação lateral',3,'15','45'],['Elevação frontal',3,'12','45'],['Face pull',3,'15','40']],
    biceps: [['Rosca directa',3,'12','60'],['Rosca martelo',3,'12','60'],['Rosca scott',3,'10','60']],
    triceps: [['Tríceps pulley',3,'12','60'],['Tríceps testa',3,'12','60'],['Mergulho paralelas',3,'10','75']],
    abdominais: [['Crunch na máquina',3,'15','30'],['Prancha',3,'45s','30'],['Ab wheel',3,'10','45'],['Leg raises',3,'15','30']],
    inferiores: [['Agachamento com barra',4,'8-10','90'],['Leg press',4,'10','90'],['Stiff',3,'10','75'],['Cadeira extensora',3,'12','60'],['Mesa flexora',3,'12','60']]
  },
  arlivre: {
    peito: [['Flexões explosivas',4,'10','40'],['Flexões declinadas',3,'12','40'],['Burpees',3,'8','50']],
    costas: [['Remada australiana',4,'10','45'],['Superman dinâmico',3,'15','30'],['Prancha lateral',3,'30s','30']],
    ombros: [['Pike push-ups',3,'10','45'],['Elevação com pedras',3,'12','40'],['Burpee + press',3,'8','50']],
    biceps: [['Remada australiana supinada',3,'12','40'],['Isometria de bíceps',3,'25s','30']],
    triceps: [['Mergulho em degrau',3,'12','45'],['Flexão diamante',3,'12','40']],
    abdominais: [['Mountain climbers',4,'40s','20'],['Prancha',3,'50s','30'],['V-ups',3,'15','30'],['Russian twist',3,'20','30']],
    inferiores: [['Agachamento jump',4,'12','40'],['Lunges caminhando',3,'12/p','40'],['Sprint 50m',4,'1','60'],['Step-ups',3,'12/p','40']]
  }
};

function buildWeekPlan(locationId, muscleId) {
  const pool = (EX_TEMPLATES[locationId] || EX_TEMPLATES.casa)[muscleId] || EX_TEMPLATES.casa.inferiores;
  const weeks = [];
  for (let w = 1; w <= 4; w++) {
    const days = [];
    for (let d = 1; d <= 5; d++) {
      const count = 6 + ((w + d) % 4); // 6-9 exercises
      const exercises = [];
      for (let i = 0; i < count; i++) {
        const src = pool[i % pool.length];
        exercises.push({ name: src[0], sets: src[1], reps: src[2], rest: parseInt(src[3], 10) || 45, done: false });
      }
      days.push({ day: d, exercises, completed: false });
    }
    weeks.push({ week: w, days });
  }
  return {
    id: 'wp' + Date.now(), userId: currentUser.id,
    location: locationId, muscle: muscleId,
    title: `Plano 4 semanas – ${muscleLabel(muscleId)} (${locLabel(locationId)})`,
    weeks, createdAt: todayStr(), source: 'plano'
  };
}
function locLabel(id) { return (RACYFIT_CONFIG.TRAINING_LOCATIONS.find(l => l.id === id) || {}).name || id; }
function muscleLabel(id) { return (RACYFIT_CONFIG.MUSCLE_GROUPS.find(m => m.id === id) || {}).name || id; }

/* ========== AUTH ========== */
const Auth = {
  showMethods() {
    document.getElementById('auth-methods').classList.remove('hide');
    document.getElementById('auth-email-form').classList.add('hide');
    document.getElementById('register-form').classList.add('hide');
    this.updateBadges();
  },
  showEmailForm() {
    document.getElementById('auth-methods').classList.add('hide');
    document.getElementById('auth-email-form').classList.remove('hide');
    document.getElementById('register-form').classList.add('hide');
    localStorage.setItem(LAST_AUTH_KEY, 'email');
  },
  showRegister() {
    document.getElementById('auth-methods').classList.add('hide');
    document.getElementById('auth-email-form').classList.add('hide');
    document.getElementById('register-form').classList.remove('hide');
  },
  updateBadges() {
    const last = localStorage.getItem(LAST_AUTH_KEY);
    ['apple', 'google', 'email'].forEach(m => {
      const el = document.getElementById('badge-' + m);
      if (el) el.classList.toggle('hide', last !== m);
    });
  },
  async loginApple() {
    localStorage.setItem(LAST_AUTH_KEY, 'apple');
    this.updateBadges();
    if (USE_SUPABASE && supabaseClient) {
      await supabaseClient.auth.signInWithOAuth({ provider: 'apple' });
    } else {
      toast('Apple disponível com Supabase. Use e-mail por agora.');
      this.showEmailForm();
    }
  },
  async loginGoogle() {
    localStorage.setItem(LAST_AUTH_KEY, 'google');
    this.updateBadges();
    if (USE_SUPABASE && supabaseClient) {
      await supabaseClient.auth.signInWithOAuth({ provider: 'google' });
    } else {
      toast('Google disponível com Supabase. Use e-mail por agora.');
      this.showEmailForm();
    }
  },
  loginEmail() {
    localStorage.setItem(LAST_AUTH_KEY, 'email');
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pass = document.getElementById('login-password').value;
    if (!email || !pass) { toast('Preencha email e palavra-passe', true); return; }
    const user = db.users.find(u => u.email.toLowerCase() === email && u.password === pass);
    if (!user) { toast('Email ou palavra-passe incorrectos', true); return; }
    currentUser = user;
    localStorage.setItem('racyfit_session', user.id);
    enterApp();
  },
  register() {
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const password = document.getElementById('reg-password').value;
    if (!name || !email || !password) { toast('Preencha nome, email e palavra-passe', true); return; }
    if (password.length < 6) { toast('Palavra-passe com pelo menos 6 caracteres', true); return; }
    if (db.users.some(u => u.email === email)) { toast('Email já registado', true); return; }
    const newUser = {
      id: 'u' + Date.now(), name, email, password,
      role: RACYFIT_CONFIG.DEFAULT_ROLE,
      phone: '', province: RACYFIT_CONFIG.DEFAULT_PROVINCE,
      goal: 'Condicionamento físico', gymId: null,
      membershipStatus: 'Pendente', lastPayment: null
    };
    db.users.push(newUser); saveDB();
    currentUser = newUser;
    localStorage.setItem('racyfit_session', newUser.id);
    localStorage.setItem(LAST_AUTH_KEY, 'email');
    toast('Conta criada! Bem-vindo à RacyFit.');
    enterApp();
  },
  logout() {
    currentUser = null;
    alunoStep = { location: null, muscle: null, weekPlan: null };
    localStorage.removeItem('racyfit_session');
    document.getElementById('app-screen').classList.add('hide');
    document.getElementById('auth-screen').classList.remove('hide');
    this.showMethods();
  }
};

function roleLabel(r) {
  return { SuperAdmin: 'Super Admin', DonoGinasio: 'Dono Ginásio', PersonalTrainer: 'Personal Trainer', Aluno: 'Aluno' }[r] || r;
}

function enterApp() {
  document.getElementById('auth-screen').classList.add('hide');
  document.getElementById('app-screen').classList.remove('hide');
  document.getElementById('user-role-badge').textContent = roleLabel(currentUser.role);
  // Inject logos
  const hl = document.getElementById('header-logo');
  if (hl) hl.innerHTML = racyfitLogoSVG(32);
  buildNav();
  if (currentUser.role === 'Aluno') {
    const existing = db.workouts.find(w => w.userId === currentUser.id && w.source === 'plano');
    if (existing) {
      alunoStep.location = existing.location;
      alunoStep.muscle = existing.muscle;
      alunoStep.weekPlan = existing;
      navigate('plano');
    } else {
      navigate('local');
    }
  } else {
    navigate('home');
  }
}

/* ========== NAV ========== */
function buildNav() {
  const nav = document.getElementById('bottom-nav');
  const role = currentUser.role;
  let items = [];
  if (role === 'Aluno') {
    items = [
      { id: 'plano', icon: 'fa-calendar-alt', label: 'Plano' },
      { id: 'exercicios', icon: 'fa-dumbbell', label: 'Exercícios' },
      { id: 'nutricao', icon: 'fa-utensils', label: 'Nutrição' },
      { id: 'corrida', icon: 'fa-running', label: 'Corrida' },
      { id: 'perfil', icon: 'fa-user', label: 'Perfil' }
    ];
  } else if (role === 'DonoGinasio' || role === 'PersonalTrainer') {
    items = [
      { id: 'home', icon: 'fa-home', label: 'Painel' },
      { id: 'alunos', icon: 'fa-users', label: 'Alunos' },
      { id: 'pagamentos', icon: 'fa-money-bill', label: 'Pagamentos' },
      { id: 'perfil', icon: 'fa-user', label: 'Perfil' }
    ];
  } else {
    items = [
      { id: 'home', icon: 'fa-home', label: 'Dashboard' },
      { id: 'ginasios', icon: 'fa-building', label: 'Ginásios' },
      { id: 'utilizadores', icon: 'fa-users', label: 'Utilizadores' },
      { id: 'perfil', icon: 'fa-user', label: 'Perfil' }
    ];
  }
  nav.innerHTML = items.map((it, i) => `
    <button class="nav-item ${i === 0 ? 'active' : ''}" data-nav="${it.id}" onclick="navigate('${it.id}')">
      <i class="fas ${it.icon}"></i><span>${it.label}</span>
    </button>
  `).join('');
}

function navigate(page) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === page));
  if (page === 'exercicios') { renderMuscleStep(); return; }
  if (page === 'plano') {
    if (alunoStep.weekPlan) renderWeekPlan();
    else if (alunoStep.location) renderMuscleStep();
    else renderLocationStep();
    return;
  }
  if (page === 'local') { renderLocationStep(); return; }
  const map = {
    home: renderDashboard, nutricao: renderNutricao, corrida: renderCorrida, perfil: renderPerfil,
    alunos: renderAlunos, pagamentos: renderPagamentosDono,
    ginasios: renderGinasios, utilizadores: renderUtilizadores
  };
  if (map[page]) map[page]();
}

/* ========== PASSO 1 ========== */
function renderLocationStep() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <h2 class="step-title">Escolha o que é melhor para si</h2>
    <div class="location-cards">
      ${RACYFIT_CONFIG.TRAINING_LOCATIONS.map(loc => `
        <div class="location-card loc-${loc.id}" onclick="selectLocation('${loc.id}')">
          <div class="loc-content">
            <div class="loc-line"></div>
            <div class="loc-name">${loc.name}</div>
            <div class="loc-sub">${loc.subtitle}</div>
          </div>
        </div>
      `).join('')}
    </div>`;
}

function selectLocation(id) {
  alunoStep.location = id; alunoStep.muscle = null; alunoStep.weekPlan = null;
  renderMuscleStep();
}

/* ========== PASSO 2 ========== */
function renderMuscleStep() {
  const c = document.getElementById('main-content');
  if (!alunoStep.location) { renderLocationStep(); return; }
  c.innerHTML = `
    <button class="btn-back" onclick="renderLocationStep()"><i class="fas fa-arrow-left"></i> Alterar local</button>
    <h2 class="font-bold mb-4" style="font-size:1.2rem">Exercícios</h2>
    <p class="text-sm text-muted mb-4">Local: <span class="text-lime">${locLabel(alunoStep.location)}</span></p>
    <div class="muscle-grid">
      ${RACYFIT_CONFIG.MUSCLE_GROUPS.map(m => `
        <div class="muscle-card" onclick="selectMuscle('${m.id}')">
          <div class="muscle-name">${m.name}</div>
          <div class="muscle-icon"><i class="fas ${m.icon}"></i></div>
        </div>
      `).join('')}
    </div>`;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === 'exercicios'));
}

function selectMuscle(id) {
  alunoStep.muscle = id;
  let plan = db.workouts.find(w => w.userId === currentUser.id && w.source === 'plano' && w.location === alunoStep.location && w.muscle === id);
  if (!plan) {
    plan = buildWeekPlan(alunoStep.location, id);
    db.workouts.push(plan); saveDB();
  }
  alunoStep.weekPlan = plan;
  renderWeekPlan();
}

/* ========== PASSO 3 ========== */
function renderWeekPlan() {
  const c = document.getElementById('main-content');
  const plan = alunoStep.weekPlan;
  if (!plan) { renderMuscleStep(); return; }
  c.innerHTML = `
    <button class="btn-back" onclick="renderMuscleStep()"><i class="fas fa-arrow-left"></i> Voltar aos exercícios</button>
    <div class="plan-header">
      <div class="plan-title">Plano de 4 semanas</div>
      <div class="plan-sub">Desafie-se</div>
      <div class="plan-meta"><span>${locLabel(plan.location)}</span> · <span>${muscleLabel(plan.muscle)}</span></div>
    </div>
    ${plan.weeks.map(w => `
      <div class="week-card">
        <div class="week-bar w${w.week}"></div>
        <div class="week-body">
          <div class="week-title">SEMANA ${w.week}</div>
          ${w.days.map(d => {
            const doneCount = d.exercises.filter(e => e.done).length;
            const allDone = doneCount === d.exercises.length && d.exercises.length > 0;
            return `
              <div class="day-row ${allDone ? 'done' : ''}" onclick="startGuided(${w.week},${d.day})">
                <div class="day-num">${d.day}</div>
                <div class="day-info">
                  <div class="day-label">Dia ${d.day}</div>
                  <div class="day-ex">${d.exercises.length} Exercícios${allDone ? ' · Concluído' : doneCount ? ` · ${doneCount}/${d.exercises.length}` : ''}</div>
                </div>
                ${allDone ? '<i class="fas fa-check-circle day-check"></i>' : '<i class="fas fa-chevron-right text-muted" style="font-size:0.8rem"></i>'}
              </div>`;
          }).join('')}
        </div>
      </div>
    `).join('')}`;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === 'plano'));
}

/* ========== GUIDED WORKOUT ========== */
function startGuided(weekNum, dayNum) {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === weekNum).days.find(d => d.day === dayNum);
  // find first not done
  let startIdx = day.exercises.findIndex(e => !e.done);
  if (startIdx < 0) startIdx = 0;
  guided = { week: weekNum, day: dayNum, idx: startIdx };
  renderGuidedExercise();
}

function renderGuidedExercise() {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === guided.week).days.find(d => d.day === guided.day);
  const total = day.exercises.length;
  const ex = day.exercises[guided.idx];
  const c = document.getElementById('main-content');

  if (guided.idx >= total) {
    // Day complete
    day.completed = true;
    savePlan();
    c.innerHTML = `
      <div class="share-card">
        <div class="share-logo">${racyfitLogoSVG(56)}</div>
        <div class="share-title">Treino concluído!</div>
        <p class="text-sm text-muted">Semana ${guided.week} · Dia ${guided.day}</p>
        <div class="share-stats">
          <div class="share-stat"><div class="val">${total}</div><div class="lbl">Exercícios</div></div>
          <div class="share-stat"><div class="val">${locLabel(plan.location)}</div><div class="lbl">Local</div></div>
        </div>
        <p class="text-sm mb-3">${muscleLabel(plan.muscle)}</p>
        <button class="btn btn-lime btn-full btn-lg mb-2" onclick="shareWorkoutDay()">
          <i class="fab fa-whatsapp"></i> Partilhar no WhatsApp
        </button>
        <button class="btn btn-ghost btn-full" onclick="renderWeekPlan()">Voltar ao plano</button>
      </div>`;
    return;
  }

  const restSec = ex.rest || 45;
  c.innerHTML = `
    <button class="btn-back" onclick="renderWeekPlan()"><i class="fas fa-arrow-left"></i> Sair do treino</button>
    <div class="exercise-focus">
      <div class="ex-progress">Exercício ${guided.idx + 1} de ${total}</div>
      <div class="progress-bar mb-4" style="max-width:200px;margin-left:auto;margin-right:auto">
        <div class="progress-fill" style="width:${Math.round((guided.idx / total) * 100)}%"></div>
      </div>
      <div class="ex-name">${ex.name}</div>
      <div class="ex-detail">${ex.sets} séries × ${ex.reps}</div>
      <div class="ex-rest-hint">Descanso: ${restSec}s</div>
      <button class="btn btn-lime btn-lg btn-full" onclick="completeExercise(${restSec})">
        Concluir Exercício →
      </button>
    </div>`;
}

function completeExercise(restSec) {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === guided.week).days.find(d => d.day === guided.day);
  day.exercises[guided.idx].done = true;
  day.completed = day.exercises.every(e => e.done);
  savePlan();
  guided.idx++;
  // Show rest timer if more exercises remain
  if (guided.idx < day.exercises.length) {
    startRestTimer(restSec || 45);
  } else {
    renderGuidedExercise(); // will show completion
  }
}

function savePlan() {
  const dbPlan = db.workouts.find(w => w.id === alunoStep.weekPlan.id);
  if (dbPlan) { dbPlan.weeks = alunoStep.weekPlan.weeks; saveDB(); }
}

function startRestTimer(seconds) {
  restSeconds = seconds;
  const overlay = document.getElementById('rest-overlay');
  overlay.classList.remove('hide');
  updateRestDisplay();
  clearInterval(restTimer);
  restTimer = setInterval(() => {
    restSeconds--;
    updateRestDisplay();
    if (restSeconds <= 0) { skipRest(); }
  }, 1000);
}

function updateRestDisplay() {
  const m = String(Math.floor(restSeconds / 60)).padStart(2, '0');
  const s = String(restSeconds % 60).padStart(2, '0');
  document.getElementById('rest-time').textContent = `${m}:${s}`;
}

function skipRest() {
  clearInterval(restTimer);
  document.getElementById('rest-overlay').classList.add('hide');
  renderGuidedExercise();
}

function shareWorkoutDay() {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === guided.week).days.find(d => d.day === guided.day);
  const text = `💪 Treino concluído na RacyFit!\n\n📍 ${locLabel(plan.location)} · ${muscleLabel(plan.muscle)}\n📅 Semana ${guided.week}, Dia ${guided.day}\n✅ ${day.exercises.length} exercícios\n\n#RacyFit #FitnessAngola`;
  doShare(text);
}

function doShare(text) {
  if (navigator.share) {
    navigator.share({ title: 'RacyFit', text }).catch(() => openWhatsApp(text));
  } else {
    openWhatsApp(text);
  }
}
function openWhatsApp(text) {
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
}

/* ========== DASHBOARD ========== */
function renderDashboard() {
  const c = document.getElementById('main-content');
  const role = currentUser.role;
  if (role === 'DonoGinasio' || role === 'PersonalTrainer') {
    const gym = db.gyms.find(g => g.id === currentUser.gymId);
    const alunos = db.users.filter(u => u.role === 'Aluno' && u.gymId === currentUser.gymId);
    const pagos = alunos.filter(a => a.membershipStatus === 'Pago').length;
    const pend = alunos.filter(a => a.membershipStatus !== 'Pago').length;
    const pendingProofs = db.payments.filter(p => p.status === 'pending').length;
    c.innerHTML = `
      <div class="mb-6">
        <h2 style="font-size:1.4rem;font-weight:800">${gym ? gym.name : 'Painel do Ginásio'}</h2>
        <p class="text-sm text-muted">${roleLabel(role)} • ${currentUser.name}</p>
      </div>
      <div class="stats-grid">
        <div class="card stat-card"><div class="label">Alunos</div><div class="value">${alunos.length}</div></div>
        <div class="card stat-card"><div class="label">Mensalidades Pagas</div><div class="value">${pagos}</div></div>
        <div class="card stat-card"><div class="label">Pendentes</div><div class="value" style="color:var(--yellow)">${pend}</div></div>
        <div class="card stat-card"><div class="label">Comprovativos</div><div class="value">${pendingProofs}</div></div>
      </div>
      <div class="card">
        <h3 class="font-bold mb-3">Ações</h3>
        <div class="space-y-2">
          <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('alunos')"><i class="fas fa-user-plus text-lime"></i> Gerir Alunos</button>
          <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('pagamentos')"><i class="fas fa-money-bill-wave text-lime"></i> Pagamentos (AOA)</button>
        </div>
      </div>`;
  } else {
    c.innerHTML = `
      <div class="mb-6">
        <h2 style="font-size:1.4rem;font-weight:800">Dashboard</h2>
        <p class="text-sm text-muted">Visão geral RacyFit</p>
      </div>
      <div class="stats-grid">
        <div class="card stat-card"><div class="label">Utilizadores</div><div class="value">${db.users.length}</div></div>
        <div class="card stat-card"><div class="label">Ginásios</div><div class="value">${db.gyms.length}</div></div>
        <div class="card stat-card"><div class="label">Treinos</div><div class="value">${db.workouts.length}</div></div>
        <div class="card stat-card"><div class="label">Actividades</div><div class="value">${db.activities.length}</div></div>
      </div>
      <div class="card">
        <button class="btn btn-ghost btn-full mb-2" style="justify-content:flex-start" onclick="navigate('ginasios')"><i class="fas fa-building text-lime"></i> Gerir Ginásios</button>
        <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('utilizadores')"><i class="fas fa-users text-lime"></i> Gerir Utilizadores</button>
      </div>`;
  }
}

/* ========== NUTRIÇÃO ========== */
const angolanFoods = {
  'funge': { cal: 180, p: 2, c: 40, f: 1 }, 'calulu': { cal: 280, p: 18, c: 12, f: 18 },
  'mufete': { cal: 320, p: 25, c: 8, f: 20 }, 'feijão de óleo de palma': { cal: 250, p: 12, c: 28, f: 12 },
  'feijao': { cal: 220, p: 12, c: 30, f: 8 }, 'arroz': { cal: 200, p: 4, c: 45, f: 0.5 },
  'peixe grelhado': { cal: 180, p: 28, c: 0, f: 7 }, 'peixe': { cal: 160, p: 25, c: 0, f: 6 },
  'mandioca': { cal: 160, p: 1, c: 38, f: 0.3 }, 'banana-pão': { cal: 120, p: 1, c: 30, f: 0.3 },
  'banana': { cal: 90, p: 1, c: 23, f: 0.3 }, 'frango grelhado': { cal: 220, p: 35, c: 0, f: 8 },
  'frango': { cal: 200, p: 30, c: 0, f: 8 }, 'muamba': { cal: 350, p: 22, c: 15, f: 22 },
  'cacusso': { cal: 190, p: 24, c: 2, f: 9 }, 'ovo': { cal: 80, p: 7, c: 1, f: 5 },
  'pão': { cal: 150, p: 5, c: 28, f: 2 }, 'café': { cal: 5, p: 0, c: 1, f: 0 },
  'batata doce': { cal: 110, p: 2, c: 26, f: 0.1 }, 'couve': { cal: 40, p: 3, c: 6, f: 0.5 }
};

function renderNutricao() {
  const c = document.getElementById('main-content');
  const todayMeals = db.meals.filter(m => m.userId === currentUser.id && m.date === todayStr());
  const totalCals = todayMeals.reduce((s, m) => s + m.calories, 0);
  const totalP = todayMeals.reduce((s, m) => s + m.protein, 0);
  const totalC = todayMeals.reduce((s, m) => s + m.carbs, 0);
  const totalF = todayMeals.reduce((s, m) => s + m.fat, 0);
  const goal = RACYFIT_CONFIG.DEFAULT_GOAL_CALORIES;
  const pct = Math.min(100, Math.round((totalCals / goal) * 100));
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem"><i class="fas fa-utensils text-lime"></i> Registo Nutricional Angolano</h2>
    <div class="card mb-4">
      <div class="flex-between text-sm mb-1"><span>Calorias hoje</span><strong>${totalCals} / ${goal} kcal</strong></div>
      <div class="progress-bar mb-3"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.5rem;text-align:center;font-size:0.75rem">
        <div><div class="text-muted">Proteínas</div><div class="font-bold text-lime">${totalP}g</div></div>
        <div><div class="text-muted">Carbos</div><div class="font-bold text-lime">${totalC}g</div></div>
        <div><div class="text-muted">Gorduras</div><div class="font-bold text-lime">${totalF}g</div></div>
      </div>
    </div>
    <div class="card mb-4 space-y-3">
      <h3 class="font-bold text-sm">Identificar refeição</h3>
      <div class="form-group">
        <label>O que comeu?</label>
        <textarea id="meal-desc" rows="2" placeholder="Ex: funge com calulu de peixe"></textarea>
      </div>
      <div class="form-group">
        <label>Tipo</label>
        <select id="meal-type">
          <option>Pequeno-almoço</option><option selected>Almoço</option>
          <option>Jantar</option><option>Lanche</option>
        </select>
      </div>
      <button class="btn btn-lime btn-full" onclick="analyzeMeal()"><i class="fas fa-search"></i> Identificar</button>
      <div id="meal-result"></div>
    </div>
    <h3 class="font-bold mb-3">Refeições de hoje</h3>
    <div class="space-y-2">
      ${todayMeals.length === 0
        ? '<div class="empty-state"><i class="fas fa-utensils"></i><p>Ainda sem refeições registadas</p></div>'
        : todayMeals.map(m => `
          <div class="card flex-between">
            <div>
              <p class="text-sm font-bold">${m.description}</p>
              <p class="text-xs text-muted">${m.type} • ${m.calories} kcal • P${m.protein} C${m.carbs} G${m.fat}</p>
            </div>
            <button onclick="deleteMeal('${m.id}')" style="color:var(--red)"><i class="fas fa-trash"></i></button>
          </div>`).join('')}
    </div>`;
}
function analyzeMeal() {
  const desc = document.getElementById('meal-desc').value.trim().toLowerCase();
  if (!desc) { toast('Descreva a refeição', true); return; }
  const type = document.getElementById('meal-type').value;
  const el = document.getElementById('meal-result');
  el.innerHTML = `<p class="text-sm text-muted pulse">A identificar...</p>`;
  setTimeout(() => {
    let cal = 0, p = 0, c = 0, f = 0, found = [];
    for (const [food, vals] of Object.entries(angolanFoods)) {
      if (desc.includes(food)) { cal += vals.cal; p += vals.p; c += vals.c; f += vals.f; found.push(food); }
    }
    if (!found.length) { cal = 450; p = 20; c = 50; f = 15; found = ['refeição']; }
    if (found.length > 2) { cal = Math.round(cal * 0.85); p = Math.round(p * 0.85); c = Math.round(c * 0.85); f = Math.round(f * 0.85); }
    el.innerHTML = `
      <div style="background:var(--bg-hover);border-radius:0.75rem;padding:0.75rem;margin-top:0.5rem">
        <p class="text-sm font-bold mb-1">Refeição identificada: ${found.join(', ')}</p>
        <p class="text-xs text-muted mb-2">${cal} kcal • P ${p}g • C ${c}g • G ${f}g</p>
        <button class="btn btn-lime btn-full btn-sm" onclick="saveMeal('${desc.replace(/'/g,"\\'")}', '${type}', ${cal}, ${p}, ${c}, ${f})">Guardar</button>
      </div>`;
  }, 700);
}
function saveMeal(desc, type, cal, p, c, f) {
  db.meals.push({ id: 'm' + Date.now(), userId: currentUser.id, date: todayStr(), type,
    description: desc.charAt(0).toUpperCase() + desc.slice(1), calories: cal, protein: p, carbs: c, fat: f });
  saveDB(); toast('Refeição guardada!'); renderNutricao();
}
function deleteMeal(id) { db.meals = db.meals.filter(m => m.id !== id); saveDB(); renderNutricao(); }

/* ========== CORRIDA ========== */
let tracking = false, watchId = null, startTime = null, path = [], totalDist = 0;

function renderCorrida() {
  const c = document.getElementById('main-content');
  const myActs = db.activities.filter(a => a.userId === currentUser.id).sort((a, b) => b.date.localeCompare(a.date));
  const ranking = computeRanking();
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem"><i class="fas fa-running text-lime"></i> Corrida & Comunidade</h2>
    <div class="card mb-4">
      <div class="map-box" id="map-placeholder">
        <i class="fas fa-map-marked-alt" style="font-size:1.75rem;margin-bottom:0.5rem"></i>GPS pronto
      </div>
      <div class="live-stats">
        <div><div class="label">Distância</div><div class="value lime" id="live-dist">0.00 km</div></div>
        <div><div class="label">Tempo</div><div class="value" id="live-time">00:00</div></div>
        <div><div class="label">Ritmo</div><div class="value" id="live-pace">--:--</div></div>
      </div>
      <button id="btn-start-run" class="btn btn-lime btn-full" onclick="toggleTracking()">
        <i class="fas fa-play"></i> Iniciar Corrida/Caminhada
      </button>
    </div>
    <div class="card mb-4">
      <h3 class="font-bold mb-3"><i class="fas fa-trophy" style="color:#fbbf24"></i> Ranking Semanal – Angola</h3>
      ${ranking.length === 0
        ? '<div class="empty-state" style="padding:1.5rem"><p>Ainda sem actividades no ranking</p></div>'
        : `<div class="space-y-2">${ranking.map((r, i) => `
          <div class="ranking-item">
            <span class="rank-badge">${i + 1}</span>
            <div style="flex:1">
              <p class="text-sm font-bold ${r.userId === currentUser.id ? 'text-lime' : ''}">${r.name}</p>
              <p class="text-xs text-muted">${r.province}</p>
            </div>
            <span class="font-bold text-sm">${r.km.toFixed(1)} km</span>
          </div>`).join('')}</div>`}
    </div>
    <h3 class="font-bold mb-3">As Minhas Actividades</h3>
    <div class="space-y-2">
      ${myActs.length === 0
        ? '<div class="empty-state"><i class="fas fa-running"></i><p>Ainda sem actividades registadas</p></div>'
        : myActs.map(a => `
          <div class="card flex-between">
            <div>
              <p class="text-sm font-bold"><i class="fas fa-${a.type === 'Corrida' ? 'running' : 'walking'} text-lime"></i> ${a.type}</p>
              <p class="text-xs text-muted">${a.date} • ${a.duration} min • ritmo ${a.pace}</p>
            </div>
            <div style="text-align:right">
              <p class="font-bold text-lime">${a.distance} km</p>
              <p class="text-xs text-muted">${a.calories} kcal</p>
            </div>
          </div>`).join('')}
    </div>`;
}
function computeRanking() {
  const map = {};
  db.activities.forEach(a => { map[a.userId] = (map[a.userId] || 0) + a.distance; });
  return Object.entries(map).map(([uid, km]) => {
    const u = db.users.find(x => x.id === uid);
    return { userId: uid, name: u?.name || 'Anónimo', province: u?.province || '-', km };
  }).sort((a, b) => b.km - a.km).slice(0, 10);
}
function toggleTracking() { tracking ? stopTracking() : startTracking(); }
function startTracking() {
  if (!navigator.geolocation) { toast('GPS não disponível', true); return; }
  tracking = true; path = []; totalDist = 0; startTime = Date.now();
  const btn = document.getElementById('btn-start-run');
  btn.innerHTML = '<i class="fas fa-stop"></i> Terminar';
  btn.classList.remove('btn-lime'); btn.style.background = 'var(--red)'; btn.style.color = '#fff';
  document.getElementById('map-placeholder').innerHTML = '<i class="fas fa-satellite-dish text-lime pulse" style="font-size:1.75rem;margin-bottom:0.5rem"></i>A seguir...';
  watchId = navigator.geolocation.watchPosition(onPosition, err => toast('Erro GPS: ' + err.message, true), { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 });
  window._runTimer = setInterval(updateLiveUI, 1000);
}
function onPosition(pos) {
  const { latitude, longitude } = pos.coords;
  if (path.length) { const prev = path[path.length - 1]; totalDist += haversine(prev.lat, prev.lng, latitude, longitude); }
  path.push({ lat: latitude, lng: longitude, t: Date.now() }); updateLiveUI();
}
function updateLiveUI() {
  if (!tracking) return;
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  document.getElementById('live-time').textContent = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  document.getElementById('live-dist').textContent = totalDist.toFixed(2) + ' km';
  if (totalDist > 0.05) {
    const paceSec = elapsed / totalDist;
    document.getElementById('live-pace').textContent = `${Math.floor(paceSec / 60)}:${String(Math.floor(paceSec % 60)).padStart(2, '0')}`;
  }
}
function stopTracking() {
  tracking = false;
  if (watchId) navigator.geolocation.clearWatch(watchId);
  clearInterval(window._runTimer);
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  const durationMin = Math.max(1, Math.round(elapsed / 60));
  const dist = Math.max(0.1, +totalDist.toFixed(2));
  const calories = Math.round(dist * 65);
  const paceSec = elapsed / dist;
  const pace = `${Math.floor(paceSec / 60)}:${String(Math.floor(paceSec % 60)).padStart(2, '0')}`;
  const type = dist > 3 && paceSec < 420 ? 'Corrida' : 'Caminhada';
  db.activities.push({ id: 'a' + Date.now(), userId: currentUser.id, type, distance: dist, duration: durationMin, calories, path: path.slice(0, 50), date: todayStr(), pace });
  saveDB();
  // Share card
  const text = `🏃 ${type} concluída na RacyFit!\n\n📏 ${dist} km\n⏱ ${durationMin} min\n🔥 ${calories} kcal\n⚡ Ritmo ${pace}/km\n\n#RacyFit #FitnessAngola`;
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <div class="share-card">
      <div class="share-logo">${racyfitLogoSVG(56)}</div>
      <div class="share-title">${type} concluída!</div>
      <div class="share-stats">
        <div class="share-stat"><div class="val">${dist}</div><div class="lbl">km</div></div>
        <div class="share-stat"><div class="val">${durationMin}</div><div class="lbl">min</div></div>
        <div class="share-stat"><div class="val">${calories}</div><div class="lbl">kcal</div></div>
      </div>
      <button class="btn btn-lime btn-full btn-lg mb-2" onclick='doShare(${JSON.stringify(text)})'>
        <i class="fab fa-whatsapp"></i> Partilhar no WhatsApp
      </button>
      <button class="btn btn-ghost btn-full" onclick="renderCorrida()">Voltar</button>
    </div>`;
  toast(`${type}: ${dist} km guardados`);
}
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* ========== PERFIL + PAGAMENTO AOA ========== */
function renderPerfil() {
  const c = document.getElementById('main-content');
  const status = currentUser.membershipStatus || 'Pendente';
  const sc = status === 'Pago' ? 'status-pago' : status === 'Atrasado' ? 'status-atrasado' : 'status-pendente';
  const fee = RACYFIT_CONFIG.PAYMENT.monthlyFee;
  const myProofs = db.payments.filter(p => p.userId === currentUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem">Meu Perfil</h2>
    <div class="card space-y-3 mb-4">
      <div class="flex gap-3" style="align-items:center">
        <div style="width:56px;height:56px;border-radius:50%;background:var(--lime-bg);display:flex;align-items:center;justify-content:center;font-size:1.4rem;color:var(--lime)"><i class="fas fa-user"></i></div>
        <div>
          <p class="font-bold" style="font-size:1.1rem">${currentUser.name}</p>
          <p class="text-sm text-muted">${roleLabel(currentUser.role)}</p>
        </div>
      </div>
      <div style="border-top:1px solid var(--border);padding-top:0.75rem" class="space-y-2 text-sm">
        <p><span class="text-muted">Email:</span> ${currentUser.email}</p>
        <p><span class="text-muted">Província:</span> ${currentUser.province}</p>
      </div>
    </div>

    ${currentUser.role === 'Aluno' ? `
    <h3 class="font-bold mb-3">Assinatura / Mensalidade</h3>
    <div class="card mb-4">
      <div class="flex-between mb-3">
        <span class="text-sm">Estado</span>
        <span class="status-badge ${sc}">${status}</span>
      </div>
      <div class="payment-box">
        <div class="pay-row"><span class="pay-label">Valor</span><span class="pay-val text-lime">${fee.toLocaleString('pt-AO')} AOA</span></div>
        <div class="pay-row"><span class="pay-label">Entidade</span><span class="pay-val">${RACYFIT_CONFIG.PAYMENT.entity}</span></div>
        <div class="pay-row"><span class="pay-label">IBAN</span><span class="pay-val">${RACYFIT_CONFIG.PAYMENT.iban}</span></div>
        <div class="pay-row"><span class="pay-label">Multicaixa</span><span class="pay-val">${RACYFIT_CONFIG.PAYMENT.multicaixa}</span></div>
      </div>
      <div class="form-group mt-3">
        <label>Enviar comprovativo (foto ou PDF)</label>
        <input type="file" id="proof-file" accept="image/*,application/pdf" />
      </div>
      <button class="btn btn-lime btn-full" onclick="submitProof()"><i class="fas fa-upload"></i> Enviar Comprovativo</button>
      ${myProofs.length ? `
        <div class="mt-3 space-y-2">
          <p class="text-xs text-muted">Comprovativos enviados:</p>
          ${myProofs.map(p => `
            <div class="flex-between text-sm">
              <span>${p.createdAt.slice(0, 10)}</span>
              <span class="status-badge ${p.status === 'confirmed' ? 'status-pago' : 'status-pendente'}">${p.status === 'confirmed' ? 'Confirmado' : 'Em análise'}</span>
            </div>`).join('')}
        </div>` : ''}
    </div>` : ''}

    <button class="btn btn-danger btn-full" onclick="Auth.logout()">Terminar Sessão</button>`;
}

function submitProof() {
  const input = document.getElementById('proof-file');
  if (!input.files || !input.files[0]) { toast('Seleccione um ficheiro', true); return; }
  const file = input.files[0];
  const reader = new FileReader();
  reader.onload = () => {
    db.payments.push({
      id: 'pay' + Date.now(),
      userId: currentUser.id,
      userName: currentUser.name,
      amount: RACYFIT_CONFIG.PAYMENT.monthlyFee,
      status: 'pending',
      proofDataUrl: reader.result,
      proofName: file.name,
      createdAt: new Date().toISOString(),
      confirmedAt: null,
      confirmedBy: null
    });
    saveDB();
    toast('Comprovativo enviado! Aguarda confirmação.');
    renderPerfil();
  };
  reader.readAsDataURL(file);
}

/* ========== DONO: PAGAMENTOS ========== */
function renderPagamentosDono() {
  const c = document.getElementById('main-content');
  const pending = db.payments.filter(p => p.status === 'pending');
  const confirmed = db.payments.filter(p => p.status === 'confirmed');
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem">Pagamentos (AOA)</h2>
    <h3 class="font-bold text-sm mb-2">A confirmar (${pending.length})</h3>
    <div class="space-y-2 mb-6">
      ${pending.length === 0
        ? '<div class="empty-state" style="padding:1.5rem"><p>Nenhum comprovativo pendente</p></div>'
        : pending.map(p => `
          <div class="card">
            <div class="flex-between mb-2">
              <div>
                <p class="font-bold">${p.userName || 'Aluno'}</p>
                <p class="text-xs text-muted">${p.createdAt.slice(0, 16).replace('T', ' ')} · ${p.amount.toLocaleString('pt-AO')} AOA</p>
              </div>
              ${p.proofDataUrl && p.proofDataUrl.startsWith('data:image')
                ? `<img class="proof-thumb" src="${p.proofDataUrl}" alt="comprovativo" />`
                : `<span class="text-xs text-muted">${p.proofName || 'PDF'}</span>`}
            </div>
            <button class="btn btn-lime btn-full btn-sm" onclick="confirmPayment('${p.id}')">
              <i class="fas fa-check"></i> Confirmar Pagamento (AOA)
            </button>
          </div>`).join('')}
    </div>
    <h3 class="font-bold text-sm mb-2">Confirmados</h3>
    <div class="space-y-2">
      ${confirmed.length === 0
        ? '<p class="text-sm text-muted">Ainda sem pagamentos confirmados.</p>'
        : confirmed.slice(0, 10).map(p => `
          <div class="card flex-between">
            <div>
              <p class="font-bold text-sm">${p.userName}</p>
              <p class="text-xs text-muted">${p.confirmedAt ? p.confirmedAt.slice(0, 10) : ''} · ${p.amount.toLocaleString('pt-AO')} AOA</p>
            </div>
            <span class="status-badge status-pago">Pago</span>
          </div>`).join('')}
    </div>`;
}

function confirmPayment(payId) {
  const pay = db.payments.find(p => p.id === payId);
  if (!pay) return;
  pay.status = 'confirmed';
  pay.confirmedAt = new Date().toISOString();
  pay.confirmedBy = currentUser.id;
  const user = db.users.find(u => u.id === pay.userId);
  if (user) {
    user.membershipStatus = 'Pago';
    user.lastPayment = todayStr();
  }
  saveDB();
  toast('Pagamento confirmado!');
  renderPagamentosDono();
}

/* ========== ALUNOS (Dono) ========== */
function renderAlunos() {
  const c = document.getElementById('main-content');
  const alunos = db.users.filter(u => u.role === 'Aluno' && (currentUser.role === 'SuperAdmin' || u.gymId === currentUser.gymId || !u.gymId));
  c.innerHTML = `
    <div class="flex-between mb-4">
      <h2 class="font-bold" style="font-size:1.2rem">Alunos</h2>
      <button class="btn btn-lime btn-sm" onclick="document.getElementById('add-aluno-form').classList.toggle('hide')"><i class="fas fa-plus"></i> Novo</button>
    </div>
    <div id="add-aluno-form" class="card mb-4 hide space-y-3">
      <input id="new-aluno-name" placeholder="Nome" />
      <input id="new-aluno-email" placeholder="Email" type="email" />
      <button class="btn btn-lime btn-full" onclick="addAluno()">Cadastrar</button>
    </div>
    <div class="space-y-2">
      ${alunos.length === 0
        ? '<div class="empty-state"><i class="fas fa-users"></i><p>Ainda sem alunos registados</p></div>'
        : alunos.map(a => {
          const sc = a.membershipStatus === 'Pago' ? 'status-pago' : a.membershipStatus === 'Atrasado' ? 'status-atrasado' : 'status-pendente';
          return `<div class="card flex-between">
            <div>
              <p class="font-bold">${a.name}</p>
              <p class="text-xs text-muted">${a.email} · ${a.province}</p>
            </div>
            <span class="status-badge ${sc}">${a.membershipStatus || 'Pendente'}</span>
          </div>`;
        }).join('')}
    </div>`;
}
function addAluno() {
  const name = document.getElementById('new-aluno-name').value.trim();
  const email = document.getElementById('new-aluno-email').value.trim().toLowerCase();
  if (!name || !email) { toast('Nome e email obrigatórios', true); return; }
  if (db.users.some(u => u.email === email)) { toast('Email já existe', true); return; }
  db.users.push({
    id: 'u' + Date.now(), name, email, password: '123456', role: 'Aluno',
    phone: '', province: RACYFIT_CONFIG.DEFAULT_PROVINCE, goal: 'Condicionamento físico',
    gymId: currentUser.gymId || null, membershipStatus: 'Pendente', lastPayment: null
  });
  saveDB(); toast('Aluno cadastrado!'); renderAlunos();
}

function renderGinasios() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <div class="flex-between mb-4">
      <h2 class="font-bold" style="font-size:1.2rem">Ginásios</h2>
      <button class="btn btn-lime btn-sm" onclick="document.getElementById('add-gym-form').classList.toggle('hide')"><i class="fas fa-plus"></i></button>
    </div>
    <div id="add-gym-form" class="card mb-4 hide space-y-2">
      <input id="gym-name" placeholder="Nome do ginásio" />
      <input id="gym-loc" placeholder="Localização" />
      <input id="gym-nif" placeholder="NIF" />
      <button class="btn btn-lime btn-full" onclick="addGym()">Adicionar</button>
    </div>
    <div class="space-y-2">
      ${db.gyms.length === 0
        ? '<div class="empty-state"><i class="fas fa-building"></i><p>Ainda sem ginásios</p></div>'
        : db.gyms.map(g => `
          <div class="card">
            <p class="font-bold text-lime">${g.name}</p>
            <p class="text-xs text-muted">${g.location || ''} · NIF: ${g.nif || '-'}</p>
          </div>`).join('')}
    </div>`;
}
function addGym() {
  const name = document.getElementById('gym-name').value.trim();
  if (!name) return;
  db.gyms.push({
    id: 'g' + Date.now(), name,
    location: document.getElementById('gym-loc').value.trim(),
    nif: document.getElementById('gym-nif').value.trim(),
    plan: 'Básico', ownerId: currentUser.id, monthlyFee: RACYFIT_CONFIG.PAYMENT.monthlyFee
  });
  if (!currentUser.gymId) { currentUser.gymId = db.gyms[db.gyms.length - 1].id; }
  saveDB(); toast('Ginásio adicionado'); renderGinasios();
}
function renderUtilizadores() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem">Utilizadores</h2>
    <div class="space-y-2">
      ${db.users.length === 0
        ? '<div class="empty-state"><i class="fas fa-users"></i><p>Ainda sem utilizadores</p></div>'
        : db.users.map(u => `
          <div class="card flex-between">
            <div><p class="font-bold">${u.name}</p><p class="text-xs text-muted">${u.email}</p></div>
            <span class="text-xs" style="background:var(--bg-hover);padding:0.2rem 0.5rem;border-radius:0.5rem">${roleLabel(u.role)}</span>
          </div>`).join('')}
    </div>`;
}

/* ========== UTILS ========== */
function toast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show ' + (isError ? 'error' : 'success');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { t.className = 'toast hide'; }, 2800);
}

/* ========== INIT ========== */
(function init() {
  initSupabase();
  // Inject auth logo
  const al = document.getElementById('auth-logo');
  if (al) al.innerHTML = racyfitLogoSVG(72);
  Auth.updateBadges();
  const sid = localStorage.getItem('racyfit_session');
  if (sid) {
    currentUser = db.users.find(u => u.id === sid);
    if (currentUser) { enterApp(); return; }
  }
  document.getElementById('auth-screen').classList.remove('hide');
  Auth.showMethods();
})();
