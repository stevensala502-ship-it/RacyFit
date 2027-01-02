/**
 * RacyFit v2.1 – Production
 */
const DB_KEY = 'racyfit_db_v5';
const LAST_AUTH_KEY = 'racyfit_last_auth';
const THEME_KEY = 'racyfit_theme';

function todayStr() { return new Date().toISOString().slice(0, 10); }
const emptyDB = () => ({ users: [], gyms: [], workouts: [], meals: [], activities: [], payments: [] });

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) { const d = emptyDB(); localStorage.setItem(DB_KEY, JSON.stringify(d)); return d; }
    const p = JSON.parse(raw);
    if (!p.payments) p.payments = [];
    return p;
  } catch { return emptyDB(); }
}
function saveDB() { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

let db = loadDB();
let currentUser = null;
let regRole = 'Aluno';
let alunoStep = { location: null, weekPlan: null };
let guided = { week: 0, day: 0, idx: 0 };
let restTimer = null, restSeconds = 0;
let logoTaps = 0, logoTapTimer = null;

/* Exercise pools by location */
const EX_POOL = {
  casa: [
    ['Agachamento', 4, '15', 45], ['Flexões', 3, '12', 45], ['Lunges', 3, '10/p', 40],
    ['Prancha', 3, '40s', 30], ['Burpees', 3, '8', 50], ['Elevação de gémeos', 3, '20', 30],
    ['Superman', 3, '15', 30], ['Crunch', 3, '20', 30], ['Mountain climbers', 3, '30s', 30],
    ['Ponte de glúteos', 3, '15', 30], ['Rosca com garrafas', 3, '12', 40], ['Mergulho no sofá', 3, '12', 45]
  ],
  ginasio: [
    ['Agachamento com barra', 4, '8-10', 90], ['Supino reto', 4, '8-10', 90], ['Remada curvada', 4, '8-10', 90],
    ['Desenvolvimento militar', 3, '10', 75], ['Leg press', 4, '10', 90], ['Puxada frontal', 4, '8-10', 90],
    ['Rosca directa', 3, '12', 60], ['Tríceps pulley', 3, '12', 60], ['Elevação lateral', 3, '15', 45],
    ['Stiff', 3, '10', 75], ['Crunch na máquina', 3, '15', 30], ['Face pull', 3, '15', 40]
  ],
  arlivre: [
    ['Agachamento jump', 4, '12', 40], ['Flexões explosivas', 4, '10', 40], ['Burpees', 3, '10', 50],
    ['Lunges caminhando', 3, '12/p', 40], ['Sprint 50m', 4, '1', 60], ['Mountain climbers', 4, '40s', 20],
    ['Prancha', 3, '50s', 30], ['Remada australiana', 4, '10', 45], ['Step-ups', 3, '12/p', 40],
    ['V-ups', 3, '15', 30], ['Pike push-ups', 3, '10', 45], ['Russian twist', 3, '20', 30]
  ]
};

function buildWeekPlan(locationId) {
  const pool = EX_POOL[locationId] || EX_POOL.casa;
  const weeks = [];
  for (let w = 1; w <= 4; w++) {
    const days = [];
    for (let d = 1; d <= 5; d++) {
      const count = 6 + ((w + d) % 4);
      const exercises = [];
      for (let i = 0; i < count; i++) {
        const src = pool[(i + w + d) % pool.length];
        exercises.push({ name: src[0], sets: src[1], reps: src[2], rest: src[3], done: false });
      }
      days.push({ day: d, exercises, completed: false });
    }
    weeks.push({ week: w, days });
  }
  return {
    id: 'wp' + Date.now(), userId: currentUser.id, location: locationId,
    title: `Plano 4 semanas – ${locLabel(locationId)}`,
    weeks, createdAt: todayStr(), source: 'plano'
  };
}
function locLabel(id) {
  return (RACYFIT_CONFIG.TRAINING_LOCATIONS.find(l => l.id === id) || {}).name || id;
}

/* ========== THEME ========== */
const Theme = {
  init() {
    const t = localStorage.getItem(THEME_KEY) || 'dark';
    this.apply(t);
  },
  apply(t) {
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem(THEME_KEY, t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === 'light' ? '#F8FAFC' : '#0A0A0A';
    const icon = document.querySelector('#theme-toggle i');
    if (icon) icon.className = t === 'light' ? 'fas fa-sun' : 'fas fa-moon';
  },
  toggle() {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    this.apply(cur === 'dark' ? 'light' : 'dark');
  }
};

/* ========== MODALS ========== */
const LEGAL = {
  privacy: {
    title: 'Política de Privacidade',
    body: `
      <p>A RacyFit Lda, com sede em Luanda, Angola, respeita a privacidade dos seus utilizadores e trata dados pessoais de acordo com a legislação angolana aplicável e boas práticas internacionais.</p>
      <h3>1. Dados que recolhemos</h3>
      <p>Nome, e-mail, telefone, província, fotografia de perfil, objectivo de fitness, peso/altura, dados de treino, refeições, percurso GPS de actividades e comprovativos de pagamento em Kwanzas (AOA).</p>
      <h3>2. Finalidade</h3>
      <p>Prestação do serviço de fitness e gestão de ginásios, personalização de planos de treino, ranking de actividades, gestão de mensalidades e suporte ao cliente.</p>
      <h3>3. Localização e GPS</h3>
      <p>A localização só é utilizada quando inicia uma corrida/caminhada, com o seu consentimento explícito via permissões do dispositivo. Os percursos ficam associados à sua conta.</p>
      <h3>4. Pagamentos</h3>
      <p>Comprovativos de transferência ou Multicaixa Express são guardados apenas para validação da mensalidade pelo ginásio ou administração. Não armazenamos dados de cartões bancários.</p>
      <h3>5. Partilha</h3>
      <p>Não vendemos dados pessoais. Podemos partilhar informações com o ginásio a que está vinculado e com prestadores técnicos (ex.: alojamento) sob contrato de confidencialidade.</p>
      <h3>6. Os seus direitos</h3>
      <p>Pode solicitar acesso, correcção ou eliminação dos seus dados através do e-mail de suporte da RacyFit. Pode eliminar a conta a qualquer momento.</p>
      <h3>7. Contacto</h3>
      <p>Para questões de privacidade: mundomixa502@gmail.com</p>`
  },
  terms: {
    title: 'Termos de Uso',
    body: `
      <p>Ao utilizar a RacyFit, aceita estes Termos de Uso. O serviço destina-se a utilizadores em Angola e mercados lusófonos.</p>
      <h3>1. Conta</h3>
      <p>É responsável pela veracidade dos dados e pela confidencialidade da palavra-passe. Deve ter pelo menos 16 anos ou consentimento do responsável legal.</p>
      <h3>2. Planos de treino e saúde</h3>
      <p>Os planos e orientações de treino são sugestões genéricas. Consulte um profissional de saúde antes de iniciar actividade física intensa, especialmente se tiver lesões ou condições médicas. A RacyFit não se responsabiliza por lesões resultantes da prática de exercício.</p>
      <h3>3. Ginásios e Personal Trainers</h3>
      <p>Donos de ginásio e personal trainers são responsáveis pelos alunos que gerem, pelas mensalidades cobradas em AOA e pelo cumprimento da legislação laboral e fiscal angolana.</p>
      <h3>4. Pagamentos</h3>
      <p>Mensalidades são acordadas entre aluno e ginásio. A RacyFit facilita o registo de comprovativos; a confirmação é feita pelo gestor do ginásio ou administrador.</p>
      <h3>5. Conduta</h3>
      <p>É proibido uso abusivo, conteúdo ofensivo, fraude em comprovativos ou tentativa de acesso não autorizado a contas de terceiros.</p>
      <h3>6. Propriedade</h3>
      <p>A marca RacyFit, logótipo e software são propriedade da RacyFit Lda. O conteúdo que cria (treinos, refeições) permanece seu.</p>
      <h3>7. Alterações</h3>
      <p>Podemos actualizar estes termos. O uso continuado após publicação constitui aceitação.</p>
      <h3>8. Lei aplicável</h3>
      <p>Estes termos regem-se pelas leis da República de Angola. Foro de Luanda.</p>`
  }
};

function openModal(type) {
  const m = LEGAL[type];
  if (!m) return;
  document.getElementById('modal-title').textContent = m.title;
  document.getElementById('modal-body').innerHTML = m.body;
  document.getElementById('modal-overlay').classList.remove('hide');
}
function closeModal() { document.getElementById('modal-overlay').classList.add('hide'); }
function closeAdminGate() { document.getElementById('admin-gate').classList.add('hide'); }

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
    regRole = 'Aluno';
    document.querySelectorAll('.role-btn').forEach(b => b.classList.toggle('selected', b.dataset.role === 'Aluno'));
    document.getElementById('gym-fields').classList.add('hide');
    const sel = document.getElementById('reg-gym-province');
    if (sel && !sel.options.length) {
      RACYFIT_CONFIG.PROVINCES.forEach(p => { const o = document.createElement('option'); o.value = p; o.textContent = p; sel.appendChild(o); });
    }
  },
  selectRole(btn) {
    document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    regRole = btn.dataset.role;
    document.getElementById('gym-fields').classList.toggle('hide', regRole !== 'DonoGinasio');
  },
  updateBadges() {
    const last = localStorage.getItem(LAST_AUTH_KEY);
    ['apple', 'google', 'email'].forEach(m => {
      const el = document.getElementById('badge-' + m);
      if (el) el.classList.toggle('hide', last !== m);
    });
  },
  async loginApple() {
    localStorage.setItem(LAST_AUTH_KEY, 'apple'); this.updateBadges();
    if (USE_SUPABASE && supabaseClient) await supabaseClient.auth.signInWithOAuth({ provider: 'apple' });
    else { toast('Apple disponível com Supabase. Use e-mail.'); this.showEmailForm(); }
  },
  async loginGoogle() {
    localStorage.setItem(LAST_AUTH_KEY, 'google'); this.updateBadges();
    if (USE_SUPABASE && supabaseClient) await supabaseClient.auth.signInWithOAuth({ provider: 'google' });
    else { toast('Google disponível com Supabase. Use e-mail.'); this.showEmailForm(); }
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

    let gymId = null;
    if (regRole === 'DonoGinasio') {
      const gymName = document.getElementById('reg-gym-name').value.trim();
      const gymProv = document.getElementById('reg-gym-province').value || RACYFIT_CONFIG.DEFAULT_PROVINCE;
      if (!gymName) { toast('Indique o nome do ginásio', true); return; }
      gymId = 'g' + Date.now();
      db.gyms.push({
        id: gymId, name: gymName, location: gymProv, nif: '', plan: 'Básico',
        ownerId: null, monthlyFee: RACYFIT_CONFIG.PAYMENT.monthlyFee, approved: false
      });
    }

    let finalRole = regRole;
    if (email === (RACYFIT_CONFIG.SUPERADMIN_EMAIL || '').toLowerCase()) finalRole = 'SuperAdmin';
    const newUser = {
      id: 'u' + Date.now(), name, email, password, role: finalRole,
      phone: '', province: RACYFIT_CONFIG.DEFAULT_PROVINCE,
      goal: 'Condicionamento físico', weight: '', height: '', photo: null,
      gymId, membershipStatus: finalRole === 'Aluno' ? 'Pendente' : null, lastPayment: null
    };
    if (gymId) {
      const g = db.gyms.find(x => x.id === gymId);
      if (g) g.ownerId = newUser.id;
    }
    db.users.push(newUser); saveDB();
    currentUser = newUser;
    localStorage.setItem('racyfit_session', newUser.id);
    localStorage.setItem(LAST_AUTH_KEY, 'email');
    toast(regRole === 'DonoGinasio' ? 'Ginásio criado! Aguarda aprovação do admin.' : 'Conta criada! Bem-vindo.');
    enterApp();
  },
  adminLogin() {
    closeAdminGate();
    window.location.href = 'admin.html';
  },
  logout() {
    currentUser = null;
    alunoStep = { location: null, weekPlan: null };
    localStorage.removeItem('racyfit_session');
    document.getElementById('app-screen').classList.add('hide');
    document.getElementById('auth-screen').classList.remove('hide');
    this.showMethods();
  }
};

function roleLabel(r) {
  return { SuperAdmin: 'Admin', DonoGinasio: 'Dono Ginásio', PersonalTrainer: 'Personal Trainer', Aluno: 'Aluno' }[r] || r;
}

function onLogoTap() {
  logoTaps++;
  clearTimeout(logoTapTimer);
  logoTapTimer = setTimeout(() => { logoTaps = 0; }, 2000);
  if (logoTaps >= 5) {
    logoTaps = 0;
    window.location.href = 'admin.html';
  }
}

function enterApp() {
  document.getElementById('auth-screen').classList.add('hide');
  document.getElementById('app-screen').classList.remove('hide');
  document.getElementById('user-role-badge').textContent = roleLabel(currentUser.role);
  const hl = document.getElementById('header-logo');
  if (hl) hl.innerHTML = racyfitLogoSVG(32);
  Theme.init();
  buildNav();

  const hash = (location.hash || '').replace('#', '').toLowerCase();
  const staff = ['SuperAdmin', 'DonoGinasio', 'PersonalTrainer'].includes(currentUser.role)
    || (currentUser.email || '').toLowerCase() === (RACYFIT_CONFIG.SUPERADMIN_EMAIL || '').toLowerCase();

  // From admin.html login → open management panel immediately
  if (hash === 'admin' && staff) {
    if (currentUser.role === 'SuperAdmin' || (currentUser.email || '').toLowerCase() === (RACYFIT_CONFIG.SUPERADMIN_EMAIL || '').toLowerCase()) {
      if (currentUser.role !== 'SuperAdmin') {
        currentUser.role = 'SuperAdmin';
        const u = db.users.find(x => x.id === currentUser.id);
        if (u) { u.role = 'SuperAdmin'; saveDB(); }
      }
      navigate('admin');
    } else {
      navigate('home');
    }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
    return;
  }

  if (currentUser.role === 'Aluno') {
    const existing = db.workouts.find(w => w.userId === currentUser.id && w.source === 'plano');
    if (existing) { alunoStep.location = existing.location; alunoStep.weekPlan = existing; renderWeekPlan(); }
    else renderLocationStep();
  } else if (currentUser.role === 'SuperAdmin') {
    navigate('admin');
  } else {
    navigate('home');
  }
}

/* ========== NAV – 3 tabs for Aluno ========== */
function buildNav() {
  const nav = document.getElementById('bottom-nav');
  const role = currentUser.role;
  let items = [];
  if (role === 'Aluno') {
    items = [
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
      { id: 'admin', icon: 'fa-chart-line', label: 'Métricas' },
      { id: 'ginasios', icon: 'fa-building', label: 'Ginásios' },
      { id: 'utilizadores', icon: 'fa-users', label: 'Users' },
      { id: 'pagamentos', icon: 'fa-money-bill', label: 'AOA' }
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
  const map = {
    nutricao: renderNutricao, corrida: renderCorrida, perfil: renderPerfil,
    home: renderDashboard, alunos: renderAlunos, pagamentos: renderPagamentos,
    ginasios: renderGinasios, utilizadores: renderUtilizadores, admin: renderAdmin,
    treinos: renderLocationStep
  };
  if (map[page]) map[page]();
}

/* ========== TREINO FLOW: Local → Plano → Dia ========== */
function renderLocationStep() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <h2 class="step-title">Escolha o melhor local para si</h2>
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
  alunoStep.location = id;
  let plan = db.workouts.find(w => w.userId === currentUser.id && w.source === 'plano' && w.location === id);
  if (!plan) {
    plan = buildWeekPlan(id);
    db.workouts.push(plan); saveDB();
  }
  alunoStep.weekPlan = plan;
  renderWeekPlan();
}

function renderWeekPlan() {
  const c = document.getElementById('main-content');
  const plan = alunoStep.weekPlan;
  if (!plan) { renderLocationStep(); return; }
  c.innerHTML = `
    <button class="btn-back" onclick="renderLocationStep()"><i class="fas fa-arrow-left"></i> Alterar local</button>
    <div class="plan-header">
      <div class="plan-title">Plano de 4 semanas</div>
      <div class="plan-sub">Desafie-se · <span class="text-lime">${locLabel(plan.location)}</span></div>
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
                ${allDone ? '<i class="fas fa-check-circle" style="color:var(--lime)"></i>' : '<i class="fas fa-chevron-right text-muted" style="font-size:0.75rem"></i>'}
              </div>`;
          }).join('')}
        </div>
      </div>
    `).join('')}`;
}

function startGuided(weekNum, dayNum) {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === weekNum).days.find(d => d.day === dayNum);
  let startIdx = day.exercises.findIndex(e => !e.done);
  if (startIdx < 0) startIdx = 0;
  guided = { week: weekNum, day: dayNum, idx: startIdx };
  renderGuidedExercise();
}

function renderGuidedExercise() {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === guided.week).days.find(d => d.day === guided.day);
  const total = day.exercises.length;
  const c = document.getElementById('main-content');

  if (guided.idx >= total) {
    day.completed = true; savePlan();
    c.innerHTML = `
      <div class="share-card">
        <div>${racyfitLogoSVG(56)}</div>
        <div class="share-title">Treino concluído!</div>
        <p class="text-sm text-muted">Semana ${guided.week} · Dia ${guided.day} · ${locLabel(plan.location)}</p>
        <div class="share-stats">
          <div class="share-stat"><div class="val">${total}</div><div class="lbl">Exercícios</div></div>
        </div>
        <button class="btn btn-lime btn-full btn-lg mb-2" onclick="shareWorkoutDay()"><i class="fab fa-whatsapp"></i> Partilhar no WhatsApp</button>
        <button class="btn btn-ghost btn-full" onclick="renderWeekPlan()">Voltar ao plano</button>
      </div>`;
    return;
  }

  const ex = day.exercises[guided.idx];
  c.innerHTML = `
    <button class="btn-back" onclick="renderWeekPlan()"><i class="fas fa-arrow-left"></i> Sair do treino</button>
    <div class="exercise-focus">
      <div class="ex-progress">Exercício ${guided.idx + 1} de ${total}</div>
      <div class="progress-bar mb-4" style="max-width:200px;margin:0 auto 1rem">
        <div class="progress-fill" style="width:${Math.round((guided.idx / total) * 100)}%"></div>
      </div>
      <div class="ex-name">${ex.name}</div>
      <div class="ex-detail">${ex.sets} séries × ${ex.reps}</div>
      <div class="ex-rest-hint">Descanso: ${ex.rest}s</div>
      <button class="btn btn-lime btn-lg btn-full" onclick="completeExercise(${ex.rest})">Concluir Exercício →</button>
    </div>`;
}

function completeExercise(restSec) {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === guided.week).days.find(d => d.day === guided.day);
  day.exercises[guided.idx].done = true;
  day.completed = day.exercises.every(e => e.done);
  savePlan();
  guided.idx++;
  if (guided.idx < day.exercises.length) startRestTimer(restSec || 45);
  else renderGuidedExercise();
}
function savePlan() {
  const dbPlan = db.workouts.find(w => w.id === alunoStep.weekPlan.id);
  if (dbPlan) { dbPlan.weeks = alunoStep.weekPlan.weeks; saveDB(); }
}
function startRestTimer(seconds) {
  restSeconds = seconds;
  document.getElementById('rest-overlay').classList.remove('hide');
  updateRestDisplay();
  clearInterval(restTimer);
  restTimer = setInterval(() => {
    restSeconds--; updateRestDisplay();
    if (restSeconds <= 0) skipRest();
  }, 1000);
}
function updateRestDisplay() {
  document.getElementById('rest-time').textContent =
    `${String(Math.floor(restSeconds / 60)).padStart(2, '0')}:${String(restSeconds % 60).padStart(2, '0')}`;
}
function skipRest() {
  clearInterval(restTimer);
  document.getElementById('rest-overlay').classList.add('hide');
  renderGuidedExercise();
}
function shareWorkoutDay() {
  const plan = alunoStep.weekPlan;
  const day = plan.weeks.find(w => w.week === guided.week).days.find(d => d.day === guided.day);
  doShare(`💪 Treino concluído na RacyFit!\n\n📍 ${locLabel(plan.location)}\n📅 Semana ${guided.week}, Dia ${guided.day}\n✅ ${day.exercises.length} exercícios\n\n#RacyFit #FitnessAngola`);
}
function doShare(text) {
  if (navigator.share) navigator.share({ title: 'RacyFit', text }).catch(() => openWA(text));
  else openWA(text);
}
function openWA(text) { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank'); }

/* ========== DASHBOARD B2B ========== */
function renderDashboard() {
  const c = document.getElementById('main-content');
  const role = currentUser.role;
  const gym = db.gyms.find(g => g.id === currentUser.gymId);
  const alunos = db.users.filter(u => u.role === 'Aluno' && (u.gymId === currentUser.gymId || role === 'PersonalTrainer'));
  const pagos = alunos.filter(a => a.membershipStatus === 'Pago').length;
  const pendingProofs = db.payments.filter(p => p.status === 'pending').length;
  c.innerHTML = `
    <div class="mb-4">
      <h2 style="font-size:1.3rem;font-weight:800">${gym ? gym.name : roleLabel(role)}</h2>
      <p class="text-sm text-muted">${currentUser.name}</p>
    </div>
    <div class="stats-grid">
      <div class="card stat-card"><div class="label">Alunos</div><div class="value">${alunos.length}</div></div>
      <div class="card stat-card"><div class="label">Pagas</div><div class="value">${pagos}</div></div>
      <div class="card stat-card"><div class="label">Comprovativos</div><div class="value">${pendingProofs}</div></div>
      <div class="card stat-card"><div class="label">Plano</div><div class="value" style="font-size:0.9rem">${gym?.plan || '-'}</div></div>
    </div>
    <div class="card space-y-2">
      <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('alunos')"><i class="fas fa-users text-lime"></i> Gerir Alunos</button>
      <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('pagamentos')"><i class="fas fa-money-bill-wave text-lime"></i> Pagamentos AOA</button>
    </div>`;
}

/* ========== NUTRIÇÃO ========== */
const angolanFoods = {
  'funge': { cal: 180, p: 2, c: 40, f: 1 }, 'calulu': { cal: 280, p: 18, c: 12, f: 18 },
  'mufete': { cal: 320, p: 25, c: 8, f: 20 }, 'feijão de óleo de palma': { cal: 250, p: 12, c: 28, f: 12 },
  'feijao': { cal: 220, p: 12, c: 30, f: 8 }, 'arroz': { cal: 200, p: 4, c: 45, f: 0.5 },
  'peixe grelhado': { cal: 180, p: 28, c: 0, f: 7 }, 'peixe': { cal: 160, p: 25, c: 0, f: 6 },
  'mandioca': { cal: 160, p: 1, c: 38, f: 0.3 }, 'banana-pão': { cal: 120, p: 1, c: 30, f: 0.3 },
  'frango grelhado': { cal: 220, p: 35, c: 0, f: 8 }, 'frango': { cal: 200, p: 30, c: 0, f: 8 },
  'muamba': { cal: 350, p: 22, c: 15, f: 22 }, 'ovo': { cal: 80, p: 7, c: 1, f: 5 },
  'pão': { cal: 150, p: 5, c: 28, f: 2 }, 'café': { cal: 5, p: 0, c: 1, f: 0 }
};

function renderNutricao() {
  const c = document.getElementById('main-content');
  if (currentUser.role === 'Aluno') {
    c.innerHTML = `<button class="treino-chip" onclick="renderLocationStep()"><i class="fas fa-dumbbell"></i> Treinos</button>` + nutricaoHTML();
  } else {
    c.innerHTML = nutricaoHTML();
  }
}
function nutricaoHTML() {
  const todayMeals = db.meals.filter(m => m.userId === currentUser.id && m.date === todayStr());
  const totalCals = todayMeals.reduce((s, m) => s + m.calories, 0);
  const totalP = todayMeals.reduce((s, m) => s + m.protein, 0);
  const totalC = todayMeals.reduce((s, m) => s + m.carbs, 0);
  const totalF = todayMeals.reduce((s, m) => s + m.fat, 0);
  const goal = RACYFIT_CONFIG.DEFAULT_GOAL_CALORIES;
  const pct = Math.min(100, Math.round((totalCals / goal) * 100));
  return `
    <h2 class="font-bold mb-4" style="font-size:1.15rem"><i class="fas fa-utensils text-lime"></i> Registo Nutricional Angolano</h2>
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
      <div class="form-group"><label>O que comeu?</label>
        <textarea id="meal-desc" rows="2" placeholder="Ex: funge com calulu de peixe"></textarea>
      </div>
      <div class="form-group"><label>Tipo</label>
        <select id="meal-type"><option>Pequeno-almoço</option><option selected>Almoço</option><option>Jantar</option><option>Lanche</option></select>
      </div>
      <button class="btn btn-lime btn-full" onclick="analyzeMeal()"><i class="fas fa-search"></i> Identificar</button>
      <div id="meal-result"></div>
    </div>
    <h3 class="font-bold mb-3">Refeições de hoje</h3>
    <div class="space-y-2">
      ${todayMeals.length === 0
        ? '<div class="empty-state"><i class="fas fa-utensils"></i><p>Ainda sem refeições registadas</p></div>'
        : todayMeals.map(m => `
          <div class="card flex-between"><div>
            <p class="text-sm font-bold">${m.description}</p>
            <p class="text-xs text-muted">${m.type} • ${m.calories} kcal</p>
          </div>
          <button onclick="deleteMeal('${m.id}')" style="color:var(--red)"><i class="fas fa-trash"></i></button></div>`).join('')}
    </div>`;
}
function analyzeMeal() {
  const desc = document.getElementById('meal-desc').value.trim().toLowerCase();
  if (!desc) { toast('Descreva a refeição', true); return; }
  const type = document.getElementById('meal-type').value;
  const el = document.getElementById('meal-result');
  el.innerHTML = '<p class="text-sm text-muted pulse">A identificar...</p>';
  setTimeout(() => {
    let cal = 0, p = 0, c = 0, f = 0, found = [];
    for (const [food, vals] of Object.entries(angolanFoods)) {
      if (desc.includes(food)) { cal += vals.cal; p += vals.p; c += vals.c; f += vals.f; found.push(food); }
    }
    if (!found.length) { cal = 450; p = 20; c = 50; f = 15; found = ['refeição']; }
    el.innerHTML = `<div style="background:var(--hover-bg);border-radius:0.75rem;padding:0.75rem;margin-top:0.5rem">
      <p class="text-sm font-bold mb-1">Refeição identificada: ${found.join(', ')}</p>
      <p class="text-xs text-muted mb-2">${cal} kcal • P ${p}g • C ${c}g • G ${f}g</p>
      <button class="btn btn-lime btn-full btn-sm" onclick="saveMeal('${desc.replace(/'/g,"\\'")}', '${type}', ${cal}, ${p}, ${c}, ${f})">Guardar</button>
    </div>`;
  }, 600);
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
  const chip = currentUser.role === 'Aluno' ? `<button class="treino-chip" onclick="renderLocationStep()"><i class="fas fa-dumbbell"></i> Treinos</button>` : '';
  c.innerHTML = chip + `
    <h2 class="font-bold mb-4" style="font-size:1.15rem"><i class="fas fa-running text-lime"></i> Corrida & Comunidade</h2>
    <div class="card mb-4">
      <div class="map-box" id="map-placeholder"><i class="fas fa-map-marked-alt" style="font-size:1.5rem;margin-bottom:0.4rem"></i>GPS pronto</div>
      <div class="live-stats">
        <div><div class="label">Distância</div><div class="value lime" id="live-dist">0.00 km</div></div>
        <div><div class="label">Tempo</div><div class="value" id="live-time">00:00</div></div>
        <div><div class="label">Ritmo</div><div class="value" id="live-pace">--:--</div></div>
      </div>
      <button id="btn-start-run" class="btn btn-lime btn-full" onclick="toggleTracking()"><i class="fas fa-play"></i> Iniciar Corrida/Caminhada</button>
    </div>
    <div class="card mb-4">
      <h3 class="font-bold mb-3"><i class="fas fa-trophy" style="color:#fbbf24"></i> Ranking Semanal – Angola</h3>
      ${ranking.length === 0 ? '<div class="empty-state" style="padding:1rem"><p>Ainda sem actividades</p></div>' :
        ranking.map((r, i) => `<div class="ranking-item">
          <span class="rank-badge">${i + 1}</span>
          <div style="flex:1"><p class="text-sm font-bold ${r.userId === currentUser.id ? 'text-lime' : ''}">${r.name}</p>
          <p class="text-xs text-muted">${r.province}</p></div>
          <span class="font-bold text-sm">${r.km.toFixed(1)} km</span>
        </div>`).join('')}
    </div>
    <h3 class="font-bold mb-3">As Minhas Actividades</h3>
    <div class="space-y-2">
      ${myActs.length === 0 ? '<div class="empty-state"><i class="fas fa-running"></i><p>Ainda sem actividades registadas</p></div>' :
        myActs.map(a => `<div class="card flex-between"><div>
          <p class="text-sm font-bold">${a.type}</p>
          <p class="text-xs text-muted">${a.date} • ${a.duration} min</p></div>
          <div style="text-align:right"><p class="font-bold text-lime">${a.distance} km</p>
          <p class="text-xs text-muted">${a.calories} kcal</p></div></div>`).join('')}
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
  document.getElementById('map-placeholder').innerHTML = '<i class="fas fa-satellite-dish text-lime pulse" style="font-size:1.5rem;margin-bottom:0.4rem"></i>A seguir...';
  watchId = navigator.geolocation.watchPosition(onPosition, err => toast('Erro GPS: ' + err.message, true), { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 });
  window._runTimer = setInterval(updateLiveUI, 1000);
}
function onPosition(pos) {
  const { latitude, longitude } = pos.coords;
  if (path.length) { const prev = path[path.length - 1]; totalDist += haversine(prev.lat, prev.lng, latitude, longitude); }
  path.push({ lat: latitude, lng: longitude }); updateLiveUI();
}
function updateLiveUI() {
  if (!tracking) return;
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  document.getElementById('live-time').textContent = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  document.getElementById('live-dist').textContent = totalDist.toFixed(2) + ' km';
  if (totalDist > 0.05) {
    const ps = elapsed / totalDist;
    document.getElementById('live-pace').textContent = `${Math.floor(ps / 60)}:${String(Math.floor(ps % 60)).padStart(2, '0')}`;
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
  const text = `🏃 ${type} na RacyFit!\n📏 ${dist} km · ⏱ ${durationMin} min · 🔥 ${calories} kcal\n#RacyFit`;
  document.getElementById('main-content').innerHTML = `
    <div class="share-card">
      <div>${racyfitLogoSVG(56)}</div>
      <div class="share-title">${type} concluída!</div>
      <div class="share-stats">
        <div class="share-stat"><div class="val">${dist}</div><div class="lbl">km</div></div>
        <div class="share-stat"><div class="val">${durationMin}</div><div class="lbl">min</div></div>
        <div class="share-stat"><div class="val">${calories}</div><div class="lbl">kcal</div></div>
      </div>
      <button class="btn btn-lime btn-full btn-lg mb-2" onclick='doShare(${JSON.stringify(text)})'><i class="fab fa-whatsapp"></i> Partilhar no WhatsApp</button>
      <button class="btn btn-ghost btn-full" onclick="renderCorrida()">Voltar</button>
    </div>`;
}
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* ========== PERFIL ========== */
function renderPerfil() {
  const c = document.getElementById('main-content');
  const u = currentUser;
  const status = u.membershipStatus || 'Pendente';
  const sc = status === 'Pago' ? 'status-pago' : status === 'Atrasado' ? 'status-atrasado' : 'status-pendente';
  const fee = RACYFIT_CONFIG.PAYMENT.monthlyFee;
  const treinoBtn = u.role === 'Aluno' ? `<button class="treino-chip" onclick="renderLocationStep()"><i class="fas fa-dumbbell"></i> Treinos</button>` : '';

  c.innerHTML = treinoBtn + `
    <h2 class="font-bold mb-4" style="font-size:1.15rem">Perfil</h2>
    <div class="card text-center mb-4">
      <div class="avatar-wrap">
        ${u.photo
          ? `<img class="avatar-img" src="${u.photo}" alt="foto" id="avatar-preview" />`
          : `<div class="avatar-placeholder" id="avatar-preview"><i class="fas fa-user"></i></div>`}
        <label class="avatar-edit"><i class="fas fa-camera"></i>
          <input type="file" accept="image/*" capture="user" class="hide" onchange="onPhotoChange(this)" />
        </label>
      </div>
      <p class="font-bold">${u.name}</p>
      <p class="text-sm text-muted">${roleLabel(u.role)}</p>
    </div>

    <div class="card mb-4 space-y-3">
      <h3 class="font-bold text-sm">Os meus dados</h3>
      <div class="form-group"><label>Nome completo</label><input id="pf-name" value="${esc(u.name)}" /></div>
      <div class="form-group"><label>Telefone (+244)</label><input id="pf-phone" type="tel" placeholder="+244 9XX XXX XXX" value="${esc(u.phone || '')}" /></div>
      <div class="form-group"><label>Província</label>
        <select id="pf-province">${RACYFIT_CONFIG.PROVINCES.map(p => `<option ${p === u.province ? 'selected' : ''}>${p}</option>`).join('')}</select>
      </div>
      <div class="form-group"><label>Objectivo Fitness</label>
        <select id="pf-goal">
          ${['Perder peso', 'Ganhar massa muscular', 'Condicionamento físico', 'Manter forma'].map(g =>
            `<option ${g === u.goal ? 'selected' : ''}>${g}</option>`).join('')}
        </select>
      </div>
      <div class="flex gap-2">
        <div class="form-group" style="flex:1"><label>Peso (kg)</label><input id="pf-weight" type="number" placeholder="70" value="${esc(u.weight || '')}" /></div>
        <div class="form-group" style="flex:1"><label>Altura (cm)</label><input id="pf-height" type="number" placeholder="170" value="${esc(u.height || '')}" /></div>
      </div>
      <button class="btn btn-lime btn-full" onclick="saveProfile()">Guardar alterações</button>
    </div>

    ${u.role === 'Aluno' ? `
    <h3 class="font-bold mb-3">Assinatura / Mensalidade</h3>
    <div class="card mb-4">
      <div class="flex-between mb-3"><span class="text-sm">Estado</span><span class="status-badge ${sc}">${status}</span></div>
      <div class="payment-box">
        <div class="pay-row"><span class="pay-label">Valor</span><span class="pay-val text-lime">${fee.toLocaleString('pt-AO')} AOA</span></div>
        <div class="pay-row"><span class="pay-label">Entidade</span><span class="pay-val">${RACYFIT_CONFIG.PAYMENT.entity}</span></div>
        <div class="pay-row"><span class="pay-label">IBAN</span><span class="pay-val">${RACYFIT_CONFIG.PAYMENT.iban}</span></div>
        <div class="pay-row"><span class="pay-label">Multicaixa</span><span class="pay-val">${RACYFIT_CONFIG.PAYMENT.multicaixa}</span></div>
      </div>
      <div class="form-group mt-3"><label>Enviar comprovativo</label>
        <input type="file" id="proof-file" accept="image/*,application/pdf" />
      </div>
      <button class="btn btn-lime btn-full" onclick="submitProof()"><i class="fas fa-upload"></i> Enviar Comprovativo</button>
    </div>` : ''}

    <div class="card mb-4 space-y-2">
      <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="Theme.toggle()">
        <i class="fas fa-${document.documentElement.getAttribute('data-theme') === 'light' ? 'moon' : 'sun'}"></i> Alternar tema claro/escuro
      </button>
      <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="openModal('privacy')">Política de privacidade</button>
      <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="openModal('terms')">Termos de uso</button>
    </div>
    <button class="btn btn-danger btn-full" onclick="Auth.logout()">Terminar Sessão</button>`;
}
function esc(s) { return String(s).replace(/"/g, '&quot;'); }
function onPhotoChange(input) {
  if (!input.files?.[0]) return;
  const reader = new FileReader();
  reader.onload = () => {
    currentUser.photo = reader.result;
    const u = db.users.find(x => x.id === currentUser.id);
    if (u) u.photo = reader.result;
    saveDB();
    renderPerfil();
    toast('Foto actualizada');
  };
  reader.readAsDataURL(input.files[0]);
}
function saveProfile() {
  currentUser.name = document.getElementById('pf-name').value.trim() || currentUser.name;
  currentUser.phone = document.getElementById('pf-phone').value.trim();
  currentUser.province = document.getElementById('pf-province').value;
  currentUser.goal = document.getElementById('pf-goal').value;
  currentUser.weight = document.getElementById('pf-weight').value;
  currentUser.height = document.getElementById('pf-height').value;
  const u = db.users.find(x => x.id === currentUser.id);
  if (u) Object.assign(u, currentUser);
  saveDB();
  toast('Perfil actualizado');
  renderPerfil();
}
function submitProof() {
  const input = document.getElementById('proof-file');
  if (!input.files?.[0]) { toast('Seleccione um ficheiro', true); return; }
  const file = input.files[0];
  const reader = new FileReader();
  reader.onload = () => {
    db.payments.push({
      id: 'pay' + Date.now(), userId: currentUser.id, userName: currentUser.name,
      amount: RACYFIT_CONFIG.PAYMENT.monthlyFee, status: 'pending',
      proofDataUrl: reader.result, proofName: file.name,
      createdAt: new Date().toISOString(), confirmedAt: null, confirmedBy: null
    });
    saveDB(); toast('Comprovativo enviado!'); renderPerfil();
  };
  reader.readAsDataURL(file);
}

/* ========== PAGAMENTOS / ALUNOS / ADMIN ========== */
function renderPagamentos() {
  const c = document.getElementById('main-content');
  const pending = db.payments.filter(p => p.status === 'pending');
  const confirmed = db.payments.filter(p => p.status === 'confirmed');
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.15rem">Pagamentos (AOA)</h2>
    <h3 class="font-bold text-sm mb-2">A confirmar (${pending.length})</h3>
    <div class="space-y-2 mb-4">
      ${pending.length === 0 ? '<div class="empty-state" style="padding:1rem"><p>Nenhum comprovativo pendente</p></div>' :
        pending.map(p => `<div class="card">
          <div class="flex-between mb-2">
            <div><p class="font-bold">${p.userName}</p>
            <p class="text-xs text-muted">${p.createdAt.slice(0, 16).replace('T', ' ')} · ${p.amount.toLocaleString('pt-AO')} AOA</p></div>
            ${p.proofDataUrl?.startsWith('data:image') ? `<img class="proof-thumb" src="${p.proofDataUrl}" />` : `<span class="text-xs">${p.proofName || 'PDF'}</span>`}
          </div>
          <button class="btn btn-lime btn-full btn-sm" onclick="confirmPayment('${p.id}')"><i class="fas fa-check"></i> Confirmar Pagamento (AOA)</button>
        </div>`).join('')}
    </div>
    <h3 class="font-bold text-sm mb-2">Confirmados</h3>
    <div class="space-y-2">
      ${confirmed.length === 0 ? '<p class="text-sm text-muted">Ainda sem pagamentos confirmados.</p>' :
        confirmed.slice(0, 15).map(p => `<div class="card flex-between">
          <div><p class="font-bold text-sm">${p.userName}</p>
          <p class="text-xs text-muted">${(p.confirmedAt || '').slice(0, 10)} · ${p.amount.toLocaleString('pt-AO')} AOA</p></div>
          <span class="status-badge status-pago">Pago</span>
        </div>`).join('')}
    </div>`;
}
function confirmPayment(payId) {
  const pay = db.payments.find(p => p.id === payId);
  if (!pay) return;
  pay.status = 'confirmed'; pay.confirmedAt = new Date().toISOString(); pay.confirmedBy = currentUser.id;
  const user = db.users.find(u => u.id === pay.userId);
  if (user) { user.membershipStatus = 'Pago'; user.lastPayment = todayStr(); }
  saveDB(); toast('Pagamento confirmado!'); renderPagamentos();
}
function renderAlunos() {
  const c = document.getElementById('main-content');
  const alunos = db.users.filter(u => u.role === 'Aluno');
  c.innerHTML = `
    <div class="flex-between mb-4">
      <h2 class="font-bold" style="font-size:1.15rem">Alunos</h2>
      <button class="btn btn-lime btn-sm" onclick="document.getElementById('add-aluno-form').classList.toggle('hide')"><i class="fas fa-plus"></i></button>
    </div>
    <div id="add-aluno-form" class="card mb-4 hide space-y-3">
      <input id="new-aluno-name" placeholder="Nome" />
      <input id="new-aluno-email" placeholder="Email" type="email" />
      <button class="btn btn-lime btn-full" onclick="addAluno()">Cadastrar</button>
    </div>
    <div class="space-y-2">
      ${alunos.length === 0 ? '<div class="empty-state"><i class="fas fa-users"></i><p>Ainda sem alunos</p></div>' :
        alunos.map(a => {
          const sc = a.membershipStatus === 'Pago' ? 'status-pago' : 'status-pendente';
          return `<div class="card flex-between"><div>
            <p class="font-bold">${a.name}</p>
            <p class="text-xs text-muted">${a.email} · ${a.province}</p></div>
            <span class="status-badge ${sc}">${a.membershipStatus || 'Pendente'}</span></div>`;
        }).join('')}
    </div>`;
}
function addAluno() {
  const name = document.getElementById('new-aluno-name').value.trim();
  const email = document.getElementById('new-aluno-email').value.trim().toLowerCase();
  if (!name || !email) { toast('Nome e email obrigatórios', true); return; }
  if (db.users.some(u => u.email === email)) { toast('Email já existe', true); return; }
  db.users.push({
    id: 'u' + Date.now(), name, email, password: 'temp123', role: 'Aluno',
    phone: '', province: RACYFIT_CONFIG.DEFAULT_PROVINCE, goal: 'Condicionamento físico',
    weight: '', height: '', photo: null, gymId: currentUser.gymId || null,
    membershipStatus: 'Pendente', lastPayment: null
  });
  saveDB(); toast('Aluno cadastrado!'); renderAlunos();
}
function renderGinasios() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.15rem">Ginásios</h2>
    <div class="space-y-2">
      ${db.gyms.length === 0 ? '<div class="empty-state"><i class="fas fa-building"></i><p>Ainda sem ginásios</p></div>' :
        db.gyms.map(g => {
          const owner = db.users.find(u => u.id === g.ownerId);
          return `<div class="card">
            <div class="flex-between">
              <div>
                <p class="font-bold text-lime">${g.name}</p>
                <p class="text-xs text-muted">${g.location || ''} · Dono: ${owner?.name || '-'}</p>
                <p class="text-xs mt-1">${g.approved ? '✓ Aprovado' : '⏳ Aguarda aprovação'}</p>
              </div>
              ${!g.approved && currentUser.role === 'SuperAdmin' ? `
                <button class="btn btn-lime btn-sm" onclick="approveGym('${g.id}')">Aprovar</button>` : ''}
            </div>
          </div>`;
        }).join('')}
    </div>`;
}
function approveGym(id) {
  const g = db.gyms.find(x => x.id === id);
  if (g) { g.approved = true; saveDB(); toast('Ginásio aprovado!'); renderGinasios(); }
}
function renderUtilizadores() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.15rem">Utilizadores</h2>
    <div class="space-y-2">
      ${db.users.length === 0 ? '<div class="empty-state"><p>Ainda sem utilizadores</p></div>' :
        db.users.map(u => `<div class="card flex-between">
          <div><p class="font-bold">${u.name}</p><p class="text-xs text-muted">${u.email}</p></div>
          <span class="text-xs" style="background:var(--hover-bg);padding:0.2rem 0.5rem;border-radius:0.5rem">${roleLabel(u.role)}</span>
        </div>`).join('')}
    </div>`;
}
function renderAdmin() {
  const c = document.getElementById('main-content');
  c.innerHTML = `
    <h2 class="font-bold mb-4" style="font-size:1.15rem">Painel Administrador</h2>
    <div class="stats-grid">
      <div class="card stat-card"><div class="label">Utilizadores</div><div class="value">${db.users.length}</div></div>
      <div class="card stat-card"><div class="label">Ginásios</div><div class="value">${db.gyms.length}</div></div>
      <div class="card stat-card"><div class="label">Treinos</div><div class="value">${db.workouts.length}</div></div>
      <div class="card stat-card"><div class="label">Pagamentos</div><div class="value">${db.payments.length}</div></div>
    </div>
    <div class="card space-y-2">
      <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('ginasios')"><i class="fas fa-building text-lime"></i> Aprovar Ginásios</button>
      <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('utilizadores')"><i class="fas fa-users text-lime"></i> Gerir Utilizadores</button>
      <button class="btn btn-ghost btn-full" style="justify-content:flex-start" onclick="navigate('pagamentos')"><i class="fas fa-money-bill text-lime"></i> Validar Pagamentos AOA</button>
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
  Theme.init();
  initSupabase();
  const al = document.getElementById('auth-logo');
  if (al) {
    al.innerHTML = racyfitLogoSVG(72);
    al.addEventListener('click', onLogoTap);
  }
  Auth.updateBadges();
  const sid = localStorage.getItem('racyfit_session');
  if (sid) {
    currentUser = db.users.find(u => u.id === sid);
    if (currentUser) { enterApp(); return; }
  }
  document.getElementById('auth-screen').classList.remove('hide');
  Auth.showMethods();
})();
