/**
 * RacyFit – App Logic (Vanilla JS)
 * Offline: localStorage | Online: Supabase (quando configurado)
 */

const DB_KEY = 'racyfit_db_v3';
const LAST_AUTH_KEY = 'racyfit_last_auth';

function todayStr() { return new Date().toISOString().slice(0, 10); }

const defaultDB = {
  users: [
    { id: 'u1', name: 'Admin RacyFit', email: 'superadmin@racyfit.ao', password: '123456', role: 'SuperAdmin', phone: '+244 900 000 001', province: 'Luanda', goal: 'Gestão', gymId: null },
    { id: 'u2', name: 'Carlos Mendes', email: 'dono@ginasio.ao', password: '123456', role: 'DonoGinasio', phone: '+244 923 456 789', province: 'Luanda', goal: 'Crescimento do negócio', gymId: 'g1' },
    { id: 'u3', name: 'Ana Ferreira', email: 'pt@racyfit.ao', password: '123456', role: 'PersonalTrainer', phone: '+244 912 345 678', province: 'Luanda', goal: 'Treinar alunos', gymId: 'g1' },
    { id: 'u4', name: 'João Silva', email: 'aluno@racyfit.ao', password: '123456', role: 'Aluno', phone: '+244 934 567 890', province: 'Luanda', goal: 'Ganhar massa muscular', gymId: 'g1', membershipStatus: 'Pago', lastPayment: '2026-12-01' },
    { id: 'u5', name: 'Maria Costa', email: 'maria@email.ao', password: '123456', role: 'Aluno', phone: '+244 945 678 901', province: 'Benguela', goal: 'Perder peso', gymId: 'g1', membershipStatus: 'Pendente', lastPayment: null },
    { id: 'u6', name: 'Pedro Santos', email: 'pedro@email.ao', password: '123456', role: 'Aluno', phone: '+244 956 789 012', province: 'Huíla', goal: 'Condicionamento físico', gymId: null, membershipStatus: null, lastPayment: null }
  ],
  gyms: [
    { id: 'g1', name: 'PowerHouse Gym Luanda', location: 'Talatona, Luanda', nif: '5001234567', plan: 'Premium', ownerId: 'u2', monthlyFee: 15000 }
  ],
  workouts: [],
  meals: [
    { id: 'm1', userId: 'u4', date: todayStr(), type: 'Almoço', description: 'Funge com calulu de peixe', calories: 620, protein: 28, carbs: 75, fat: 18 },
    { id: 'm2', userId: 'u4', date: todayStr(), type: 'Pequeno-almoço', description: 'Pão com ovo e café', calories: 320, protein: 12, carbs: 40, fat: 10 }
  ],
  activities: [
    { id: 'a1', userId: 'u4', type: 'Corrida', distance: 5.2, duration: 28, calories: 410, path: [], date: '2026-12-22', pace: '5:23' },
    { id: 'a2', userId: 'u5', type: 'Caminhada', distance: 3.1, duration: 35, calories: 180, path: [], date: '2026-12-21', pace: '11:17' },
    { id: 'a3', userId: 'u6', type: 'Corrida', distance: 8.0, duration: 42, calories: 620, path: [], date: '2026-12-22', pace: '5:15' }
  ]
};

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) { localStorage.setItem(DB_KEY, JSON.stringify(defaultDB)); return JSON.parse(JSON.stringify(defaultDB)); }
    return JSON.parse(raw);
  } catch (e) { return JSON.parse(JSON.stringify(defaultDB)); }
}
function saveDB() { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

let db = loadDB();
let currentUser = null;
let alunoStep = { location: null, muscle: null, weekPlan: null };

/* ========== EXERCISE TEMPLATES (por local + grupo) ========== */
const EX_TEMPLATES = {
  casa: {
    peito: [['Flexões',3,'12','45s'],['Flexões diamante',3,'10','45s'],['Flexões inclinadas',3,'12','40s'],['Prancha a braço',3,'30s','30s']],
    costas: [['Superman',3,'15','30s'],['Remada com toalha',3,'12','45s'],['Elevação pélvica',3,'15','30s'],['Prancha',3,'40s','30s']],
    ombros: [['Elevação lateral com garrafas',3,'15','30s'],['Desenvolvimento com garrafas',3,'12','40s'],['Circulos de braço',3,'20','20s']],
    biceps: [['Rosca com garrafas',3,'12','40s'],['Rosca martelo',3,'12','40s'],['Isometria de bíceps',3,'20s','30s']],
    triceps: [['Mergulho no sofá',3,'12','45s'],['Extensão com garrafa',3,'15','30s'],['Flexão diamante',3,'10','45s']],
    abdominais: [['Crunch',3,'20','30s'],['Prancha',3,'40s','30s'],['Mountain climbers',3,'30s','30s'],['Leg raises',3,'15','30s']],
    inferiores: [['Agachamento',4,'15','45s'],['Lunges',3,'10/p','45s'],['Elevação de gémeos',3,'20','30s'],['Ponte de glúteos',3,'15','30s']]
  },
  ginasio: {
    peito: [['Supino reto',4,'8-10','90s'],['Supino inclinado',3,'10','75s'],['Crucifixo',3,'12','60s'],['Peck deck',3,'12','60s']],
    costas: [['Puxada frontal',4,'8-10','90s'],['Remada curvada',4,'8-10','90s'],['Remada unilateral',3,'12','60s'],['Pulldown',3,'12','60s']],
    ombros: [['Desenvolvimento militar',4,'8-10','75s'],['Elevação lateral',3,'15','45s'],['Elevação frontal',3,'12','45s'],['Face pull',3,'15','40s']],
    biceps: [['Rosca directa',3,'12','60s'],['Rosca martelo',3,'12','60s'],['Rosca scott',3,'10','60s']],
    triceps: [['Tríceps pulley',3,'12','60s'],['Tríceps testa',3,'12','60s'],['Mergulho paralelas',3,'10','75s']],
    abdominais: [['Crunch na máquina',3,'15','30s'],['Prancha',3,'45s','30s'],['Ab wheel',3,'10','45s'],['Leg raises',3,'15','30s']],
    inferiores: [['Agachamento com barra',4,'8-10','90s'],['Leg press',4,'10','90s'],['Stiff',3,'10','75s'],['Cadeira extensora',3,'12','60s'],['Mesa flexora',3,'12','60s']]
  },
  arlivre: {
    peito: [['Flexões explosivas',4,'10','40s'],['Flexões declinadas',3,'12','40s'],['Burpees',3,'8','50s']],
    costas: [['Remada australiana',4,'10','45s'],['Superman dinâmico',3,'15','30s'],['Prancha lateral',3,'30s','30s']],
    ombros: [['Pike push-ups',3,'10','45s'],['Elevação com pedras',3,'12','40s'],['Burpee + press',3,'8','50s']],
    biceps: [['Remada australiana supinada',3,'12','40s'],['Isometria de bíceps',3,'25s','30s']],
    triceps: [['Mergulho em banco/degrau',3,'12','45s'],['Flexão diamante',3,'12','40s']],
    abdominais: [['Mountain climbers',4,'40s','20s'],['Prancha',3,'50s','30s'],['V-ups',3,'15','30s'],['Russian twist',3,'20','30s']],
    inferiores: [['Agachamento jump',4,'12','40s'],['Lunges caminhando',3,'12/p','40s'],['Sprint 50m',4,'1','60s'],['Step-ups',3,'12/p','40s']]
  }
};

function buildWeekPlan(locationId, muscleId) {
  const pool = (EX_TEMPLATES[locationId] || EX_TEMPLATES.casa)[muscleId] || EX_TEMPLATES.casa.inferiores;
  const weeks = [];
  for (let w = 1; w <= 4; w++) {
    const days = [];
    for (let d = 1; d <= 5; d++) {
      const count = 8 + ((w + d) % 5) + Math.floor(Math.random() * 4); // 8-16
      const exercises = [];
      for (let i = 0; i < Math.min(count, pool.length * 2); i++) {
        const src = pool[i % pool.length];
        exercises.push({ name: src[0], sets: src[1], reps: src[2], rest: src[3], done: false });
      }
      // pad with variations if needed
      while (exercises.length < count) {
        const src = pool[exercises.length % pool.length];
        exercises.push({ name: src[0] + (exercises.length >= pool.length ? ' (série extra)' : ''), sets: src[1], reps: src[2], rest: src[3], done: false });
      }
      days.push({ day: d, exercises, completed: false });
    }
    weeks.push({ week: w, days });
  }
  return {
    id: 'wp' + Date.now(),
    userId: currentUser.id,
    location: locationId,
    muscle: muscleId,
    title: `Plano 4 semanas – ${muscleLabel(muscleId)} (${locLabel(locationId)})`,
    weeks,
    createdAt: todayStr(),
    source: 'plano'
  };
}

function locLabel(id) {
  return (RACYFIT_CONFIG.TRAINING_LOCATIONS.find(l => l.id === id) || {}).name || id;
}
function muscleLabel(id) {
  return (RACYFIT_CONFIG.MUSCLE_GROUPS.find(m => m.id === id) || {}).name || id;
}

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
    const sel = document.getElementById('reg-province');
    if (sel && !sel.options.length) {
      RACYFIT_CONFIG.PROVINCES.forEach(p => { const o = document.createElement('option'); o.value = p; o.textContent = p; sel.appendChild(o); });
    }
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
      toast('Apple Sign-In disponível com Supabase configurado. Use e-mail por agora.');
      this.showEmailForm();
    }
  },
  async loginGoogle() {
    localStorage.setItem(LAST_AUTH_KEY, 'google');
    this.updateBadges();
    if (USE_SUPABASE && supabaseClient) {
      await supabaseClient.auth.signInWithOAuth({ provider: 'google' });
    } else {
      toast('Google Sign-In disponível com Supabase configurado. Use e-mail por agora.');
      this.showEmailForm();
    }
  },
  loginEmail() {
    localStorage.setItem(LAST_AUTH_KEY, 'email');
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pass = document.getElementById('login-password').value;
    const user = db.users.find(u => u.email.toLowerCase() === email && u.password === pass);
    if (!user) { toast('Email ou palavra-passe incorrectos', true); return; }
    currentUser = user;
    localStorage.setItem('racyfit_session', user.id);
    enterApp();
  },
  quickLogin(email) {
    document.getElementById('login-email').value = email;
    document.getElementById('login-password').value = '123456';
    this.loginEmail();
  },
  register() {
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const phone = document.getElementById('reg-phone').value.trim();
    const province = document.getElementById('reg-province').value;
    const goal = document.getElementById('reg-goal').value;
    const password = document.getElementById('reg-password').value;
    if (!name || !email || !password) { toast('Preencha os campos obrigatórios', true); return; }
    if (db.users.some(u => u.email === email)) { toast('Email já registado', true); return; }
    const newUser = {
      id: 'u' + Date.now(), name, email, password, role: 'Aluno',
      phone, province, goal, gymId: null, membershipStatus: null, lastPayment: null
    };
    db.users.push(newUser); saveDB();
    currentUser = newUser;
    localStorage.setItem('racyfit_session', newUser.id);
    localStorage.setItem(LAST_AUTH_KEY, 'email');
    toast('Conta criada com sucesso!');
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
  buildNav();
  if (currentUser.role === 'Aluno') {
    // Restaurar plano activo se existir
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
      { id: 'treinos', icon: 'fa-clipboard-list', label: 'Treinos' },
      { id: 'mensalidades', icon: 'fa-money-bill', label: 'Mensalidades' },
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
  // Map aluno shortcuts
  if (page === 'exercicios') { renderMuscleStep(); return; }
  if (page === 'plano') {
    if (alunoStep.weekPlan) renderWeekPlan();
    else if (alunoStep.muscle) renderWeekPlan();
    else if (alunoStep.location) renderMuscleStep();
    else renderLocationStep();
    return;
  }
  if (page === 'local') { renderLocationStep(); return; }
  const map = {
    home: renderDashboard, nutricao: renderNutricao, corrida: renderCorrida, perfil: renderPerfil,
    alunos: renderAlunos, treinos: renderTreinosPT, mensalidades: renderMensalidades,
    ginasios: renderGinasios, utilizadores: renderUtilizadores
  };
  if (map[page]) map[page]();
}

/* ========== PASSO 1: LOCAL ========== */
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
    </div>
  `;
  // highlight exercicios nav conceptually
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === 'exercicios' || b.dataset.nav === 'plano'));
}

function selectLocation(id) {
  alunoStep.location = id;
  alunoStep.muscle = null;
  alunoStep.weekPlan = null;
  renderMuscleStep();
}

/* ========== PASSO 2: GRUPO MUSCULAR ========== */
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
    </div>
  `;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === 'exercicios'));
}

function selectMuscle(id) {
  alunoStep.muscle = id;
  // Create or reuse week plan
  let plan = db.workouts.find(w => w.userId === currentUser.id && w.source === 'plano' && w.location === alunoStep.location && w.muscle === id);
  if (!plan) {
    plan = buildWeekPlan(alunoStep.location, id);
    db.workouts.push(plan);
    saveDB();
  }
  alunoStep.weekPlan = plan;
  renderWeekPlan();
}

/* ========== PASSO 3: PLANO 4 SEMANAS ========== */
function renderWeekPlan() {
  const c = document.getElementById('main-content');
  const plan = alunoStep.weekPlan;
  if (!plan) { renderMuscleStep(); return; }
  c.innerHTML = `
    <button class="btn-back" onclick="renderMuscleStep()"><i class="fas fa-arrow-left"></i> Voltar aos exercícios</button>
    <div class="plan-header">
      <div class="plan-title">Plano de 4 semanas</div>
      <div class="plan-sub">Desafie-se</div>
      <div class="plan-meta">
        <span>${locLabel(plan.location)}</span> · <span>${muscleLabel(plan.muscle)}</span>
      </div>
    </div>
    ${plan.weeks.map(w => `
      <div class="week-card">
        <div class="week-bar w${w.week}"></div>
        <div class="week-body">
          <div class="week-title">SEMANA ${w.week}</div>
          ${w.days.map(d => {
            const doneCount = d.exercises.filter(e => e.done).length;
            const allDone = doneCount === d.exercises.length;
            return `
              <div class="day-row ${allDone ? 'done' : ''}" onclick="openDay(${w.week},${d.day})">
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
    `).join('')}
  `;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === 'plano'));
}

function openDay(weekNum, dayNum) {
  const plan = alunoStep.weekPlan;
  const week = plan.weeks.find(w => w.week === weekNum);
  const day = week.days.find(d => d.day === dayNum);
  const c = document.getElementById('main-content');
  const doneCount = day.exercises.filter(e => e.done).length;
  const pct = Math.round((doneCount / day.exercises.length) * 100);
  c.innerHTML = `
    <button class="btn-back" onclick="renderWeekPlan()"><i class="fas fa-arrow-left"></i> Voltar ao plano</button>
    <h2 class="font-bold mb-1" style="font-size:1.15rem">Semana ${weekNum} · Dia ${dayNum}</h2>
    <p class="text-sm text-muted mb-3">${muscleLabel(plan.muscle)} · ${locLabel(plan.location)}</p>
    <div class="progress-bar mb-4"><div class="progress-fill" style="width:${pct}%"></div></div>
    <div class="card">
      ${day.exercises.map((ex, i) => `
        <label class="exercise-item ${ex.done ? 'done' : ''}">
          <input type="checkbox" ${ex.done ? 'checked' : ''} onchange="toggleDayEx(${weekNum},${dayNum},${i})" />
          <span><strong>${ex.name}</strong> — ${ex.sets}×${ex.reps} (${ex.rest})</span>
        </label>
      `).join('')}
    </div>
  `;
}

function toggleDayEx(weekNum, dayNum, idx) {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === weekNum).days.find(d => d.day === dayNum);
  day.exercises[idx].done = !day.exercises[idx].done;
  day.completed = day.exercises.every(e => e.done);
  // sync to db
  const dbPlan = db.workouts.find(w => w.id === plan.id);
  if (dbPlan) {
    dbPlan.weeks = plan.weeks;
    saveDB();
  }
  openDay(weekNum, dayNum);
}

/* ========== DASHBOARD (não-aluno) ========== */
function renderDashboard() {
  const c = document.getElementById('main-content');
  const role = currentUser.role;
  if (role === 'DonoGinasio' || role === 'PersonalTrainer') {
    const gym = db.gyms.find(g => g.id === currentUser.gymId);
    const alunos = db.users.filter(u => u.role === 'Aluno' && u.gymId === currentUser.gymId);
    const pagos = alunos.filter(a => a.membershipStatus === 'Pago').length;
    const pend = alunos.filter(a => a.membershipStatus === 'Pendente' || a.membershipStatus === 'Atrasado').length;
    c.innerHTML = `
      <div class="mb-6">
        <h2 style="font-size:1.4rem;font-weight:800">${gym ? gym.name : 'Painel do Ginásio'}</h2>
        <p class="text-sm text-muted">${roleLabel(role)} • ${currentUser.name}</p>
      </div>
      <div class="stats-grid">
        <div class="card stat-card"><div class="label">Alunos</div><div class="value">${alunos.length}</div></div>
        <div class="card stat-card"><div class="label">Mensalidades Pagas</div><div class="value">${pagos}</div></div>
        <div class="card stat-card"><div class="label">Pendentes/Atrasados</div><div class="value" style="color:var(--yellow)">${pend}</div></div>
        <div class="card stat-card"><div class="label">Plano</div><div class="value" style="font-size:0.95rem">${gym?.plan || '-'}</div></div>
      </div>
      <div class="card">
        <h3 class="font-bold mb-3">Ações Rápidas</h3>
        <div class="space-y-2">
          <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('alunos')"><i class="fas fa-user-plus text-lime"></i> Gerir Alunos</button>
          <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('treinos')"><i class="fas fa-dumbbell text-lime"></i> Atribuir Treinos</button>
          <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('mensalidades')"><i class="fas fa-money-bill-wave text-lime"></i> Mensalidades (AOA)</button>
        </div>
      </div>`;
  } else {
    c.innerHTML = `
      <div class="mb-6">
        <h2 style="font-size:1.4rem;font-weight:800">Dashboard SuperAdmin</h2>
        <p class="text-sm text-muted">Visão geral da plataforma RacyFit</p>
      </div>
      <div class="stats-grid">
        <div class="card stat-card"><div class="label">Utilizadores</div><div class="value">${db.users.length}</div></div>
        <div class="card stat-card"><div class="label">Ginásios</div><div class="value">${db.gyms.length}</div></div>
        <div class="card stat-card"><div class="label">Treinos</div><div class="value">${db.workouts.length}</div></div>
        <div class="card stat-card"><div class="label">Actividades</div><div class="value">${db.activities.length}</div></div>
      </div>
      <div class="card">
        <h3 class="font-bold mb-3">Ações</h3>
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
  'cacusso': { cal: 190, p: 24, c: 2, f: 9 }, 'kitaba': { cal: 280, p: 8, c: 12, f: 22 },
  'ovo': { cal: 80, p: 7, c: 1, f: 5 }, 'pão': { cal: 150, p: 5, c: 28, f: 2 },
  'café': { cal: 5, p: 0, c: 1, f: 0 }, 'batata doce': { cal: 110, p: 2, c: 26, f: 0.1 },
  'couve': { cal: 40, p: 3, c: 6, f: 0.5 }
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
        <label>Escreva o que comeu</label>
        <textarea id="meal-desc" rows="2" placeholder="Ex: funge com calulu de peixe e feijão de óleo de palma"></textarea>
      </div>
      <div class="form-group">
        <label>Tipo de refeição</label>
        <select id="meal-type">
          <option>Pequeno-almoço</option><option selected>Almoço</option>
          <option>Jantar</option><option>Lanche</option>
        </select>
      </div>
      <div class="flex gap-2">
        <button class="btn btn-lime" style="flex:1" onclick="analyzeMeal()"><i class="fas fa-search"></i> Identificar</button>
        <label class="btn btn-ghost" style="flex:1;cursor:pointer">
          <i class="fas fa-camera"></i> Foto
          <input type="file" accept="image/*" capture="environment" class="hide" onchange="handleMealPhoto(this)" />
        </label>
      </div>
      <div id="meal-result"></div>
    </div>
    <h3 class="font-bold mb-3">Refeições de hoje</h3>
    <div class="space-y-2">
      ${todayMeals.length === 0 ? '<p class="text-sm text-muted">Nenhuma refeição registada hoje.</p>' :
        todayMeals.map(m => `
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
  el.innerHTML = `<p class="text-sm text-muted pulse"><i class="fas fa-spinner fa-spin"></i> A identificar alimentos...</p>`;
  setTimeout(() => {
    let cal = 0, p = 0, c = 0, f = 0, found = [];
    for (const [food, vals] of Object.entries(angolanFoods)) {
      if (desc.includes(food)) { cal += vals.cal; p += vals.p; c += vals.c; f += vals.f; found.push(food); }
    }
    if (!found.length) { cal = 450; p = 20; c = 50; f = 15; found = ['refeição genérica']; }
    if (found.length > 2) { cal = Math.round(cal * 0.85); p = Math.round(p * 0.85); c = Math.round(c * 0.85); f = Math.round(f * 0.85); }
    el.innerHTML = `
      <div style="background:var(--bg-hover);border-radius:0.75rem;padding:0.75rem;margin-top:0.5rem">
        <p class="text-sm font-bold mb-1">Refeição identificada: ${found.join(', ')}</p>
        <p class="text-xs text-muted mb-2">${cal} kcal • P ${p}g • C ${c}g • G ${f}g</p>
        <button class="btn btn-lime btn-full btn-sm" onclick="saveMeal('${desc.replace(/'/g,"\\'")}', '${type}', ${cal}, ${p}, ${c}, ${f})">Guardar no Diário</button>
      </div>`;
  }, 900);
}
function handleMealPhoto(input) {
  if (!input.files?.[0]) return;
  document.getElementById('meal-desc').value = 'Prato típico angolano (foto)';
  toast('Foto recebida. A estimar com base em pratos comuns.');
  analyzeMeal();
}
function saveMeal(desc, type, cal, p, c, f) {
  db.meals.push({ id: 'm' + Date.now(), userId: currentUser.id, date: todayStr(), type,
    description: desc.charAt(0).toUpperCase() + desc.slice(1), calories: cal, protein: p, carbs: c, fat: f });
  saveDB(); toast('Refeição guardada!'); renderNutricao();
}
function deleteMeal(id) { db.meals = db.meals.filter(m => m.id !== id); saveDB(); renderNutricao(); }

/* ========== CORRIDA GPS ========== */
let tracking = false, watchId = null, startTime = null, path = [], totalDist = 0;

function renderCorrida() {
  const c = document.getElementById('main-content');
  const myActs = db.activities.filter(a => a.userId === currentUser.id).sort((a, b) => b.date.localeCompare(a.date));
  const ranking = computeRanking();
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem"><i class="fas fa-running text-lime"></i> Corrida & Comunidade</h2>
    <div class="card mb-4">
      <div class="map-box" id="map-placeholder">
        <i class="fas fa-map-marked-alt" style="font-size:1.75rem;margin-bottom:0.5rem"></i>GPS pronto para iniciar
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
      <div class="space-y-2">
        ${ranking.map((r, i) => `
          <div class="ranking-item">
            <span class="rank-badge">${i + 1}</span>
            <div style="flex:1">
              <p class="text-sm font-bold ${r.userId === currentUser.id ? 'text-lime' : ''}">${r.name}</p>
              <p class="text-xs text-muted">${r.province}</p>
            </div>
            <span class="font-bold text-sm">${r.km.toFixed(1)} km</span>
          </div>`).join('')}
      </div>
    </div>
    <h3 class="font-bold mb-3">As Minhas Actividades</h3>
    <div class="space-y-2">
      ${myActs.length === 0 ? '<p class="text-sm text-muted">Nenhuma actividade ainda.</p>' :
        myActs.map(a => `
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
  btn.innerHTML = '<i class="fas fa-stop"></i> Terminar Actividade';
  btn.classList.remove('btn-lime'); btn.style.background = 'var(--red)'; btn.style.color = '#fff';
  document.getElementById('map-placeholder').innerHTML = '<i class="fas fa-satellite-dish text-lime pulse" style="font-size:1.75rem;margin-bottom:0.5rem"></i>A seguir percurso...';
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
  saveDB(); toast(`Actividade guardada: ${dist} km em ${durationMin} min`); renderCorrida();
}
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* ========== B2B ========== */
function renderAlunos() {
  const c = document.getElementById('main-content');
  const alunos = db.users.filter(u => u.role === 'Aluno' && (currentUser.role === 'SuperAdmin' || u.gymId === currentUser.gymId));
  c.innerHTML = `
    <div class="flex-between mb-4">
      <h2 class="font-bold" style="font-size:1.2rem">Alunos</h2>
      <button class="btn btn-lime btn-sm" onclick="document.getElementById('add-aluno-form').classList.toggle('hide')"><i class="fas fa-plus"></i> Novo</button>
    </div>
    <div id="add-aluno-form" class="card mb-4 hide space-y-3">
      <input id="new-aluno-name" placeholder="Nome completo" />
      <input id="new-aluno-email" placeholder="Email" type="email" />
      <input id="new-aluno-phone" placeholder="Telefone" />
      <select id="new-aluno-province">${RACYFIT_CONFIG.PROVINCES.slice(0, 6).map(p => `<option>${p}</option>`).join('')}</select>
      <button class="btn btn-lime btn-full" onclick="addAluno()">Cadastrar Aluno</button>
    </div>
    <div class="space-y-2">
      ${alunos.map(a => {
        const acts = db.activities.filter(x => x.userId === a.id).length;
        const works = db.workouts.filter(x => x.userId === a.id).length;
        const sc = a.membershipStatus === 'Pago' ? 'status-pago' : a.membershipStatus === 'Atrasado' ? 'status-atrasado' : 'status-pendente';
        return `<div class="card"><div class="flex-between"><div>
          <p class="font-bold">${a.name}</p>
          <p class="text-xs text-muted">${a.phone || '-'} • ${a.province}</p>
          <p class="text-xs mt-1">Treinos: ${works} • Actividades: ${acts}</p>
        </div><div style="text-align:right">
          <span class="status-badge ${sc}">${a.membershipStatus || 'Sem plano'}</span>
          <div class="mt-2"><button class="btn btn-ghost btn-sm" onclick="assignWorkout('${a.id}')">Atribuir Treino</button></div>
        </div></div></div>`;
      }).join('') || '<p class="text-muted">Nenhum aluno cadastrado.</p>'}
    </div>`;
}
function addAluno() {
  const name = document.getElementById('new-aluno-name').value.trim();
  const email = document.getElementById('new-aluno-email').value.trim().toLowerCase();
  const phone = document.getElementById('new-aluno-phone').value.trim();
  const province = document.getElementById('new-aluno-province').value;
  if (!name || !email) { toast('Nome e email obrigatórios', true); return; }
  db.users.push({ id: 'u' + Date.now(), name, email, password: '123456', role: 'Aluno', phone, province, goal: 'Condicionamento físico', gymId: currentUser.gymId, membershipStatus: 'Pendente', lastPayment: null });
  saveDB(); toast('Aluno cadastrado!'); renderAlunos();
}
function assignWorkout(alunoId) {
  db.workouts.push({
    id: 'w' + Date.now(), userId: alunoId, title: 'Orientação de Treino – ' + currentUser.name,
    level: 'Intermédio', location: 'Ginásio',
    exercises: [
      { name: 'Agachamento', sets: 3, reps: '12', rest: '60s', done: false },
      { name: 'Supino', sets: 3, reps: '10', rest: '90s', done: false },
      { name: 'Remada', sets: 3, reps: '12', rest: '60s', done: false },
      { name: 'Prancha', sets: 3, reps: '40s', rest: '30s', done: false }
    ], createdAt: todayStr(), source: 'pt'
  });
  saveDB(); toast('Orientação de treino atribuída!');
}
function renderTreinosPT() {
  const c = document.getElementById('main-content');
  const alunos = db.users.filter(u => u.role === 'Aluno' && u.gymId === currentUser.gymId);
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem">Atribuir Planos de Treino</h2>
    <p class="text-sm text-muted mb-4">Seleccione um aluno e atribua uma orientação de treino.</p>
    <div class="space-y-2">
      ${alunos.map(a => {
        const ws = db.workouts.filter(w => w.userId === a.id).length;
        return `<div class="card flex-between"><div><p class="font-bold">${a.name}</p><p class="text-xs text-muted">${ws} treino(s)</p></div>
          <button class="btn btn-lime btn-sm" onclick="assignWorkout('${a.id}'); renderTreinosPT();">Atribuir</button></div>`;
      }).join('') || '<p class="text-muted">Sem alunos.</p>'}
    </div>`;
}
function renderMensalidades() {
  const c = document.getElementById('main-content');
  const gym = db.gyms.find(g => g.id === currentUser.gymId);
  const alunos = db.users.filter(u => u.role === 'Aluno' && u.gymId === currentUser.gymId);
  const fee = gym?.monthlyFee || 15000;
  c.innerHTML = `
    <h2 class="font-bold mb-2" style="font-size:1.2rem">Mensalidades</h2>
    <p class="text-sm text-muted mb-4">Valor mensal: <strong class="text-lime">${fee.toLocaleString('pt-AO')} AOA</strong></p>
    <div class="space-y-2">
      ${alunos.map(a => {
        const status = a.membershipStatus || 'Pendente';
        const sc = status === 'Pago' ? 'status-pago' : status === 'Atrasado' ? 'status-atrasado' : 'status-pendente';
        return `<div class="card flex-between"><div>
          <p class="font-bold">${a.name}</p>
          <p class="text-xs text-muted">Último pagamento: ${a.lastPayment || 'Nunca'}</p>
        </div><div class="flex gap-2" style="align-items:center">
          <span class="status-badge ${sc}">${status}</span>
          <select onchange="updateMembership('${a.id}', this.value)" style="width:auto;padding:0.3rem 0.5rem;font-size:0.75rem">
            <option value="Pago" ${status === 'Pago' ? 'selected' : ''}>Pago</option>
            <option value="Pendente" ${status === 'Pendente' ? 'selected' : ''}>Pendente</option>
            <option value="Atrasado" ${status === 'Atrasado' ? 'selected' : ''}>Atrasado</option>
          </select>
        </div></div>`;
      }).join('') || '<p class="text-muted">Sem alunos.</p>'}
    </div>`;
}
function updateMembership(uid, status) {
  const u = db.users.find(x => x.id === uid);
  if (u) { u.membershipStatus = status; if (status === 'Pago') u.lastPayment = todayStr(); saveDB(); toast('Estado actualizado'); renderMensalidades(); }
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
      ${db.gyms.map(g => {
        const owner = db.users.find(u => u.id === g.ownerId);
        const alunos = db.users.filter(u => u.gymId === g.id && u.role === 'Aluno').length;
        return `<div class="card"><p class="font-bold text-lime">${g.name}</p>
          <p class="text-xs text-muted">${g.location} • NIF: ${g.nif}</p>
          <p class="text-xs mt-1">Plano: ${g.plan} • Dono: ${owner?.name || '-'} • Alunos: ${alunos}</p></div>`;
      }).join('')}
    </div>`;
}
function addGym() {
  const name = document.getElementById('gym-name').value.trim();
  const loc = document.getElementById('gym-loc').value.trim();
  const nif = document.getElementById('gym-nif').value.trim();
  if (!name) return;
  db.gyms.push({ id: 'g' + Date.now(), name, location: loc, nif, plan: 'Básico', ownerId: null, monthlyFee: 10000 });
  saveDB(); toast('Ginásio adicionado'); renderGinasios();
}
function renderUtilizadores() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem">Utilizadores</h2>
    <div class="space-y-2">
      ${db.users.map(u => `
        <div class="card flex-between"><div>
          <p class="font-bold">${u.name}</p>
          <p class="text-xs text-muted">${u.email} • ${u.province}</p>
        </div>
        <span class="text-xs" style="background:var(--bg-hover);padding:0.2rem 0.5rem;border-radius:0.5rem">${roleLabel(u.role)}</span></div>`).join('')}
    </div>`;
}
function renderPerfil() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.2rem">Meu Perfil</h2>
    <div class="card space-y-3">
      <div class="flex gap-3" style="align-items:center">
        <div style="width:64px;height:64px;border-radius:50%;background:var(--lime-bg);display:flex;align-items:center;justify-content:center;font-size:1.5rem;color:var(--lime)"><i class="fas fa-user"></i></div>
        <div><p class="font-bold" style="font-size:1.1rem">${currentUser.name}</p><p class="text-sm text-muted">${roleLabel(currentUser.role)}</p></div>
      </div>
      <div style="border-top:1px solid var(--border);padding-top:0.75rem" class="space-y-2 text-sm">
        <p><span class="text-muted">Email:</span> ${currentUser.email}</p>
        <p><span class="text-muted">Telefone:</span> ${currentUser.phone || '-'}</p>
        <p><span class="text-muted">Província:</span> ${currentUser.province}</p>
        <p><span class="text-muted">Objectivo:</span> ${currentUser.goal}</p>
        ${currentUser.membershipStatus ? `<p><span class="text-muted">Mensalidade:</span> <span class="text-lime">${currentUser.membershipStatus}</span></p>` : ''}
      </div>
    </div>
    <button class="btn btn-danger btn-full mt-4" onclick="Auth.logout()">Terminar Sessão</button>`;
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
  Auth.updateBadges();
  const sid = localStorage.getItem('racyfit_session');
  if (sid) {
    currentUser = db.users.find(u => u.id === sid);
    if (currentUser) { enterApp(); return; }
  }
  document.getElementById('auth-screen').classList.remove('hide');
  Auth.showMethods();
})();
