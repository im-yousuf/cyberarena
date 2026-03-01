
/* ═══════════════════════════════════════════════════
   CYBERARENA DASHBOARD — Full SPA Controller
═══════════════════════════════════════════════════ */

// ── AUTH GUARD ──────────────────────────────────────
const token = localStorage.getItem('ca_token');
let currentUser = JSON.parse(localStorage.getItem('ca_user') || 'null');

if (!currentUser) { window.location.href = 'login.html'; }
document.getElementById('nav-name').textContent = (currentUser?.name || 'GUEST').toUpperCase();

// ── STATE ───────────────────────────────────────────
let currentTab = 'overview';
let scoreHistory = [];      // [{gameName, score, date}]
let leaderboard  = [];
let threatData   = null;
let chartInstance = null;

// ── API HELPERS ─────────────────────────────────────
const apiFetch = async (url, opts = {}) => {
  if (token) {
    opts.headers = { ...opts.headers, 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
  }
  const res  = await fetch(url, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
};

async function saveScore(gameName, score) {
  if (currentUser?.isGuest) { notify('Guest mode — scores not saved to DB', 'info'); return; }
  try {
    await apiFetch('/api/games/score', {
      method: 'POST',
      body: JSON.stringify({ gameName, score }),
    });
    // Refresh user data
    const me = await apiFetch('/api/users/me');
    currentUser = { ...currentUser, ...me.user };
    localStorage.setItem('ca_user', JSON.stringify(currentUser));
    notify(`+${score} points saved to your profile!`, 'success');
    // Refresh history
    loadHistory();
  } catch (err) {
    notify('Failed to save score: ' + err.message, 'error');
  }
}

async function loadHistory() {
  if (currentUser?.isGuest) return;
  try {
    const data = await apiFetch('/api/games/history');
    scoreHistory = data.results || [];
  } catch (_) {}
}

async function loadLeaderboard() {
  try {
    const data = await apiFetch('/api/users/leaderboard');
    leaderboard = data.leaderboard || [];
  } catch (_) {}
}

async function loadThreats() {
  try {
    const data = await apiFetch('/api/threats');
    threatData = data;
  } catch (_) { threatData = null; }
}

// ── NOTIFICATIONS ───────────────────────────────────
function notify(msg, type = 'info', dur = 3500) {
  const stack = document.getElementById('notifStack');
  const el = document.createElement('div');
  el.className = `notif notif-${type}`;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.4s'; setTimeout(() => el.remove(), 400); }, dur);
}

function scoreFlash(x, y, pts) {
  const el = document.createElement('div');
  el.className = 'score-flash';
  el.style.cssText = `left:${x}px;top:${y}px`;
  el.textContent = '+' + pts;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

// ── TABS ────────────────────────────────────────────
function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.nav-btn[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  renderTab();
}

function renderTab() {
  const c = document.getElementById('main-content');
  c.innerHTML = '';
  window.scrollTo(0, 0);
  if (currentTab === 'overview')  renderOverview();
  else if (currentTab === 'learn')    renderLearn();
  else if (currentTab === 'games')    renderGames();
  else if (currentTab === 'threats')  renderThreats();
  else if (currentTab === 'profile')  renderProfile();
}

// ── OVERVIEW ────────────────────────────────────────
async function renderOverview() {
  await Promise.all([loadHistory(), loadLeaderboard()]);
  const xp = currentUser?.totalScore || 0;
  const gp = currentUser?.gamesPlayed || 0;
  const name = currentUser?.name || 'Agent';
  const next = xp < 500 ? 500 : xp < 1000 ? 1000 : xp < 2000 ? 2000 : 3500;
  const pct = Math.min(100, Math.round((xp / next) * 100));

  document.getElementById('main-content').innerHTML = `
    <div class="page-header" style="padding-top:36px">
      <div class="page-title">OVERVIEW <span>DASHBOARD</span></div>
      <div class="page-sub">Welcome back, ${name.toUpperCase()} // System Online</div>
    </div>

    <!-- STATS -->
    <div class="grid-4" style="margin-bottom:28px">
      <div class="card stat-tile">
        <div class="stat-tile-icon">⚡</div>
        <div class="stat-tile-num" style="color:var(--cyan)">${xp.toLocaleString()}</div>
        <div class="stat-tile-lbl">Total XP</div>
      </div>
      <div class="card stat-tile">
        <div class="stat-tile-icon">🎮</div>
        <div class="stat-tile-num" style="color:var(--green)">${gp}</div>
        <div class="stat-tile-lbl">Games Played</div>
      </div>
      <div class="card stat-tile">
        <div class="stat-tile-icon">🏅</div>
        <div class="stat-tile-num" style="color:var(--amber)">${scoreHistory.length}</div>
        <div class="stat-tile-lbl">Completed Runs</div>
      </div>
      <div class="card stat-tile">
        <div class="stat-tile-icon">📈</div>
        <div class="stat-tile-num" style="color:var(--purple)">${pct}%</div>
        <div class="stat-tile-lbl">Level Progress</div>
      </div>
    </div>

    <!-- PROGRESS BAR -->
    <div class="card card-pad" style="margin-bottom:24px">
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:8px">
        <span class="mono">LEVEL PROGRESS — ${getLevel(xp)}</span>
        <span class="mono" style="color:var(--cyan)">${xp} / ${next} XP</span>
      </div>
      <div class="prog-track" style="height:10px"><div class="prog-fill" style="width:${pct}%"></div></div>
    </div>

    <div class="grid-2">
      <!-- SCORE HISTORY CHART -->
      <div class="card card-pad">
        <div class="section-label">SCORE HISTORY</div>
        <div class="chart-container">
          <canvas id="score-chart"></canvas>
        </div>
        ${scoreHistory.length === 0 ? '<p style="text-align:center;color:var(--muted);font-size:13px;padding:20px 0">Play games to see your score history here</p>' : ''}
      </div>

      <!-- TOP LEADERBOARD -->
      <div class="card">
        <div style="padding:20px 20px 0"><div class="section-label">TOP AGENTS</div></div>
        ${leaderboard.length === 0 ? '<p style="padding:20px;color:var(--muted);font-size:13px">No data yet</p>' :
          leaderboard.slice(0,5).map((l, i) => `
            <div class="lb-row ${l._id === currentUser?.id ? 'lb-me' : ''}">
              <div class="lb-rank" style="color:${i < 3 ? 'var(--amber)' : 'var(--muted)'}">
                ${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '#' + (i + 1)}
              </div>
              <div class="lb-name">${l.name}</div>
              <div class="lb-score">${l.totalScore} XP</div>
              <div class="lb-games" style="margin-left:8px">${l.gamesPlayed}g</div>
            </div>
          `).join('')}
        <div class="lb-row lb-me">
          <div class="lb-rank" style="color:var(--cyan)">YOU</div>
          <div class="lb-name">${name}</div>
          <div class="lb-score">${xp} XP</div>
          <div class="lb-games" style="margin-left:8px">${gp}g</div>
        </div>
      </div>
    </div>
  `;

  // Render Chart.js if we have history
  if (scoreHistory.length > 0) {
    const ctx = document.getElementById('score-chart').getContext('2d');
    const labels = scoreHistory.slice(0, 12).reverse().map((r, i) =>
      r.gameName.charAt(0).toUpperCase() + r.gameName.slice(1) + ' #' + (i + 1)
    );
    const scores = scoreHistory.slice(0, 12).reverse().map(r => r.score);
    if (chartInstance) chartInstance.destroy();
    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Score',
          data: scores,
          borderColor: '#00c8ff',
          backgroundColor: 'rgba(0,200,255,0.08)',
          pointBackgroundColor: '#00c8ff',
          pointRadius: 5,
          tension: 0.4,
          fill: true,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: '#3a6a88', font: { size: 10 } }, grid: { color: 'rgba(0,195,255,0.06)' } },
          y: { ticks: { color: '#3a6a88', font: { size: 10 } }, grid: { color: 'rgba(0,195,255,0.06)' } },
        },
      },
    });
  }
}

function getLevel(xp) {
  if (xp >= 3500) return 'ELITE';
  if (xp >= 2000) return 'SENTINEL';
  if (xp >= 1000) return 'DEFENDER';
  if (xp >= 500)  return 'ANALYST';
  return 'RECRUIT';
}

// ── LEARN PAGE ──────────────────────────────────────
const MODULES = [
  { id:'phishing',      icon:'🎣', name:'Phishing Attacks',    color:'#ff2952', tagline:'Social deception via email, SMS & fake sites',      tips:['Verify sender email domains carefully','Hover links before clicking','Enable 2FA on all accounts','Never enter credentials via email links','Report suspicious emails to IT'] },
  { id:'ransomware',    icon:'🔒', name:'Ransomware',           color:'#ffb700', tagline:'Digital hostage-taking for financial extortion',    tips:['Follow 3-2-1 backup rule (3 copies, 2 media, 1 offsite)','Keep all software patched','Deploy EDR beyond basic antivirus','Apply principle of least privilege','Network segmentation limits lateral movement'] },
  { id:'ddos',          icon:'🌊', name:'DDoS Attacks',         color:'#00c8ff', tagline:'Overwhelming services with coordinated traffic',   tips:['Use cloud-based DDoS mitigation (Cloudflare, AWS Shield)','Implement rate limiting at network edge','Configure anycast network diffusion','Maintain excess bandwidth capacity','Test your incident response plan regularly'] },
  { id:'soceng',        icon:'🎭', name:'Social Engineering',   color:'#00ff88', tagline:'Hacking humans — exploiting trust & psychology',   tips:['Verify identity through official channels','Legitimate IT never asks for passwords','Treat urgency as a red flag','Know your data classification policy','Train all staff, not just technical teams'] },
  { id:'ethicalhacking',icon:'⚡', name:'Ethical Hacking',     color:'#8b5cf6', tagline:'Authorized offense for building stronger defenses', tips:['Always obtain explicit written authorization','Define scope precisely before any test','Follow responsible disclosure timelines','Document all findings with severity ratings','Pursue certifications: CEH, OSCP, CompTIA PenTest+'] },
];

let activeModule = null;

function renderLearn() {
  if (activeModule) { renderModule(activeModule); return; }
  document.getElementById('main-content').innerHTML = `
    <div class="page-header" style="padding-top:36px">
      <div class="page-title">LEARNING <span>MODULES</span></div>
      <div class="page-sub">NIST-aligned cybersecurity awareness curriculum</div>
    </div>
    ${MODULES.map((m, i) => `
      <div class="card" style="margin-bottom:12px;padding:22px 28px;border-left:3px solid transparent;cursor:pointer;transition:all var(--trans)" onmouseenter="this.style.borderLeftColor='${m.color}'" onmouseleave="this.style.borderLeftColor='transparent'" onclick="openModule('${m.id}')">
        <div style="display:flex;align-items:center;gap:20px">
          <div style="font-family:Orbitron,monospace;font-size:10px;color:var(--dim)">0${i+1}</div>
          <div style="font-size:28px">${m.icon}</div>
          <div style="flex:1">
            <div style="font-family:Orbitron,monospace;font-size:14px;font-weight:700;color:${m.color};margin-bottom:4px">${m.name.toUpperCase()}</div>
            <div style="font-size:13px;color:var(--muted)">${m.tagline}</div>
          </div>
          <button class="btn btn-sm" style="border-color:${m.color};color:${m.color}">ENTER ›</button>
        </div>
      </div>
    `).join('')}
  `;
}

function openModule(id) {
  activeModule = MODULES.find(m => m.id === id);
  renderModule(activeModule);
}

function renderModule(m) {
  document.getElementById('main-content').innerHTML = `
    <div style="padding-top:36px">
      <button class="btn btn-sm" style="margin-bottom:20px" onclick="activeModule=null;renderLearn()">← BACK</button>
      <div style="font-family:Orbitron,monospace;font-size:20px;font-weight:900;color:${m.color};margin-bottom:4px">${m.icon} ${m.name.toUpperCase()}</div>
      <div style="font-size:13px;color:var(--muted);margin-bottom:28px">${m.tagline}</div>
      <div class="card card-pad">
        <div class="section-label">PREVENTION CHECKLIST</div>
        ${m.tips.map((tip, i) => `
          <div style="display:flex;align-items:flex-start;gap:12px;padding:12px 0;border-bottom:1px solid var(--border)">
            <div style="font-family:Share Tech Mono,monospace;font-size:12px;color:var(--green);flex-shrink:0;padding-top:1px">[${String(i+1).padStart(2,'0')}]</div>
            <div style="font-size:14px;line-height:1.6">${tip}</div>
          </div>
        `).join('')}
        <div style="margin-top:20px">
          <button class="btn btn-green btn-solid-g" onclick="switchTab('games')">🎮 TEST YOUR SKILLS IN GAMES</button>
        </div>
      </div>
    </div>
  `;
}

// ── GAMES ───────────────────────────────────────────
const GAMES_META = [
  {id:'phishing', icon:'🎣', name:'Phishing Detector',    desc:'Click every suspicious element in a fake email before time runs out.',            diff:'MEDIUM', dc:'diff-medium'},
  {id:'password', icon:'🔐', name:'Password Builder',     desc:'Build the strongest password possible. Real entropy scoring and crack-time.',    diff:'EASY',   dc:'diff-easy'},
  {id:'network',  icon:'🛡', name:'Network Defense',      desc:'Waves of incoming attacks. Deploy countermeasures or watch your network fall.',  diff:'HARD',   dc:'diff-hard'},
  {id:'soceng',   icon:'🧠', name:'SE Decision Game',     desc:'Four real-world social engineering scenarios. Every choice has consequences.',   diff:'MEDIUM', dc:'diff-medium'},
];

function renderGames() {
  document.getElementById('main-content').innerHTML = `
    <div class="page-header" style="padding-top:36px">
      <div class="page-title">THREAT SIMULATION <span>ARENA</span></div>
      <div class="page-sub">Interactive defensive awareness games — safe educational simulations</div>
    </div>
    <div class="grid-2" id="game-grid">
      ${GAMES_META.map(g => `
        <div class="card game-card" onclick="launchGame('${g.id}')">
          <div class="game-card-top">
            <div class="game-icon">${g.icon}</div>
            <div class="diff-badge ${g.dc}">${g.diff}</div>
          </div>
          <div class="game-name">${g.name}</div>
          <div class="game-desc">${g.desc}</div>
          <div class="game-footer">
            <button class="btn btn-sm">LAUNCH ›</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function launchGame(id) {
  document.getElementById('main-content').innerHTML = `<div style="padding-top:36px" id="game-container"></div>`;
  const c = document.getElementById('game-container');
  if (id === 'phishing')  startPhishingGame(c);
  else if (id === 'password') startPasswordGame(c);
  else if (id === 'network')  startNetworkGame(c);
  else if (id === 'soceng')   startSEGame(c);
}

/* ──────────────── GAME 1: PHISHING DETECTOR ─────────── */
function startPhishingGame(container) {
  let score = 0, found = [], timer = 75, timerRef, gameOver = false;
  // shuffle helper to randomize arrays
  const shuffle = (arr) => arr.sort(() => Math.random() - 0.5);
  // choose from a set of phishing templates to keep content fresh
  const TEMPLATES = [
    {
      header: '🔒 paypa1.com/secure/verify',
      sender: 'security-alerts@paypa1.com',
      subject: '⚠️ URGENT: Your account has been suspended — Action required within 24 hours',
      body:
        'We have detected <strong>unusual login activity</strong> on your PayPal account. To protect your account, we have temporarily limited your access.',
      link: 'https://paypa1.com/verify-identity',
      button: 'Verify My Account Now →',
    },
    {
      header: '🔒 micr0soft-support.net/login',
      sender: 'noreply@micr0soft-support.net',
      subject: 'Action Required: Update your Microsoft password',
      body:
        'Our systems have detected suspicious sign-in attempts. Please update your credentials to avoid lockout.',
      link: 'https://micr0soft-support.net/update',
      button: 'Update Password',
    },
    {
      header: '🔒 amazon-secure-checkout.com',
      sender: 'orders@amazon-secure-checkout.com',
      subject: 'Order #12345 could not be processed',
      body:
        'There was a problem processing your recent order. Verify your payment information immediately.',
      link: 'https://amazon-secure-checkout.com/verify',
      button: 'Fix Payment Info',
    },
  ];
  const tmpl = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
  const chosenDomainMatch = tmpl.header.match(/https?:\/\/([^/]+)/);
  // if domain appears in header or link, extract for later if needed
  const chosenDomain = chosenDomainMatch ? chosenDomainMatch[1] : '';
  const senderEmail = tmpl.sender;
  const subjectText = tmpl.subject;
  const linkURL = tmpl.link;
  const hdText = tmpl.header;
  const bodyIntro = tmpl.body;

  const SUSPICIOUS = shuffle([
    { id:'domain',  label:'Misspelled domain' },
    { id:'urgency', label:'False urgency text' },
    { id:'button',  label:'Deceptive CTA button' },
    { id:'sender',  label:'Spoofed sender email' },
  ]);

  const render = () => {
    container.innerHTML = `
      <div class="game-area">
        <div style="margin-bottom:14px"><button class="btn btn-sm" onclick="clearInterval(window._phishTimer);renderGames()">← EXIT</button></div>
        <div class="game-hud">
          <div class="hud-item"><div class="hud-val">${score}</div><div class="hud-lbl">SCORE</div></div>
          <div class="hud-item"><div class="hud-val" style="color:${timer<15?'var(--red)':'var(--cyan)'}">${timer}s</div><div class="hud-lbl">TIME</div></div>
          <div class="hud-item"><div class="hud-val">${found.length}/${SUSPICIOUS.length}</div><div class="hud-lbl">FOUND</div></div>
          <div class="hud-sep"></div>
          <div style="font-size:12px;color:var(--muted);font-family:Share Tech Mono,monospace">↓ Click suspicious elements</div>
        </div>
        <div class="email-client">
          <div class="email-header-bar">
            <div class="email-dot" style="background:#ff5f57"></div>
            <div class="email-dot" style="background:#febc2e"></div>
            <div class="email-dot" style="background:#28c840"></div>
            <div style="flex:1;margin-left:10px;background:rgba(0,0,0,0.1);border-radius:4px;padding:4px 10px;font-size:12px;color:#666">
              ${hdText}
            </div>
          </div>
          <div class="email-fields">
            <div class="email-field"><div class="email-field-lbl">FROM:</div><div><span class="sus${found.includes('sender')?' found':''}" id="sus-sender" onclick="hitSus(event,'sender')">${senderEmail}</span></div></div>
            <div class="email-field"><div class="email-field-lbl">TO:</div><div>valued.customer@email.com</div></div>
            <div class="email-field"><div class="email-field-lbl">SUBJ:</div><div><span class="sus${found.includes('urgency')?' found':''}" id="sus-urgency" onclick="hitSus(event,'urgency')">${subjectText}</span></div></div>
          </div>
          <div class="email-body">
            <p>Dear Valued Customer,</p><br>
            <p>${bodyIntro}</p><br>
            <p>Please verify your identity immediately at: <span class="sus${found.includes('domain')?' found':''}" id="sus-domain" onclick="hitSus(event,'domain')" style="color:#0d6efd;text-decoration:underline">${linkURL}</span></p><br>
            <p>Failure to verify within <strong>24 hours</strong> will result in permanent account closure.</p><br>
            <p style="text-align:center;margin:16px 0">
              <span class="sus${found.includes('button')?' found':''}" id="sus-button" onclick="hitSus(event,'button')">
                <button class="email-btn">Verify My Account Now →</button>
              </span>
            </p>
          </div>
        </div>
        ${gameOver ? `
          <div class="card" style="margin-top:20px">
            <div class="result-screen">
              <div class="result-icon">${score>=75?'🏆':score>=50?'⭐':'💡'}</div>
              <div class="result-score">${score} PTS</div>
              <div class="result-title">ANALYSIS COMPLETE</div>
              <div class="result-desc">Found ${found.length}/${SUSPICIOUS.length} indicators.<br>Red flags: misspelled domain (paypa1), urgency subject, spoofed sender, fake button.</div>
              <div class="result-btns">
                <button class="btn btn-green" onclick="startPhishingGame(document.getElementById('game-container'))">↺ RETRY</button>
                <button class="btn" onclick="renderGames()">← GAMES</button>
              </div>
            </div>
          </div>
        ` : ''}
      </div>
    `;
    window.hitSus = (e, id) => {
      if (found.includes(id) || gameOver) return;
      found.push(id); score += 25;
      scoreFlash(e.clientX, e.clientY, 25);
      render();
      if (found.length >= SUSPICIOUS.length) { clearInterval(window._phishTimer); finishPhish(); }
    };
  };

  const finishPhish = async () => {
    clearInterval(window._phishTimer); gameOver = true;
    render();
    await saveScore('phishing', score);
  };

  render();
  window._phishTimer = setInterval(() => { timer--; if (timer <= 0) { finishPhish(); return; } render(); }, 1000);
}

/* ──────────────── GAME 2: PASSWORD BUILDER ───────────── */
function startPasswordGame(container) {
  let pass = '', submitted = false;

  const calcEntropy = (p) => {
    let cs = 0;
    if (/[a-z]/.test(p)) cs += 26; if (/[A-Z]/.test(p)) cs += 26;
    if (/[0-9]/.test(p)) cs += 10; if (/[^A-Za-z0-9]/.test(p)) cs += 32;
    return p.length > 0 ? Math.round(p.length * Math.log2(cs || 1)) : 0;
  };
  const calcStr = (p) => {
    let s = 0;
    if (p.length >= 8) s++; if (p.length >= 12) s++; if (p.length >= 16) s++;
    if (/[A-Z]/.test(p)) s++; if (/[a-z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++;
    return Math.min(s, 7);
  };
  const crackTime = (e) => e < 20 ? 'Instantly' : e < 40 ? 'Minutes' : e < 60 ? 'Days' : e < 80 ? 'Years' : e < 100 ? 'Decades' : 'Centuries+';
  const strLabel  = (s) => ['','Terrible','Very Weak','Weak','Fair','Good','Strong','Excellent'][s] || '';
  const strColor  = (s) => ['','#ff2952','#ff2952','#ff6b6b','#ffb700','#00c8ff','#00ff88','#00ff88'][s] || 'transparent';
  const checks = [
    ['8+ chars',  p => p.length >= 8],  ['12+ chars', p => p.length >= 12],
    ['Uppercase', p => /[A-Z]/.test(p)], ['Lowercase', p => /[a-z]/.test(p)],
    ['Numbers',   p => /[0-9]/.test(p)], ['Symbols',   p => /[^A-Za-z0-9]/.test(p)],
    ['16+ chars', p => p.length >= 16],  ['20+ chars', p => p.length >= 20],
  ];

  // render static structure once and keep references
  container.innerHTML = `
    <div class="game-area">
      <div style="margin-bottom:14px"><button class="btn btn-sm" onclick="renderGames()">← EXIT</button></div>
      <div class="game-hud">
        <div class="hud-item"><div class="hud-val" id="pw-ent">0</div><div class="hud-lbl">ENTROPY BITS</div></div>
        <div class="hud-item"><div class="hud-val" id="pw-str" style="font-size:14px">—</div><div class="hud-lbl">STRENGTH</div></div>
        <div class="hud-item"><div class="hud-val" id="pw-ct" style="font-size:14px;color:var(--red)">Instantly</div><div class="hud-lbl">CRACK TIME</div></div>
      </div>
      <div class="grid-2" style="gap:24px">
        <div class="card card-pad">
          <div class="section-label">ENTER YOUR PASSWORD</div>
          <div contenteditable="true" id="pass-field" style="width:100%;background:rgba(0,0,0,0.45);border:1px solid var(--border);border-radius:3px;color:#fff;font-family:Share Tech Mono,monospace;font-size:18px;padding:12px 16px;outline:none;min-height:50px;word-break:break-all;letter-spacing:3px" placeholder="Type here..."></div>
          <div style="display:flex;gap:4px;margin-top:10px" id="pw-bars"></div>
          <div style="font-family:Share Tech Mono,monospace;font-size:11px;color:var(--muted);margin-top:6px" id="pw-label">Start typing...</div>
          <div style="margin-top:22px">
            <div class="section-label">REQUIREMENTS</div>
            <div class="check-grid" id="pw-checks"></div>
          </div>
          <button class="btn btn-green" id="pw-submit" style="margin-top:20px;width:100%;opacity:0.4" disabled>
            STRENGTHEN FIRST
          </button>
        </div>
        <div class="card card-pad" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px">
          <div style="text-align:center">
            <div style="font-family:Orbitron,monospace;font-size:48px;font-weight:900;color:var(--dim)" id="pw-ent-large">0</div>
            <div style="font-size:11px;color:var(--muted);letter-spacing:3px">ENTROPY BITS</div>
          </div>
          <div style="text-align:center">
            <div style="font-family:Orbitron,monospace;font-size:11px;color:var(--muted);margin-bottom:6px">EST. CRACK TIME</div>
            <div style="font-family:Orbitron,monospace;font-size:24px;font-weight:900;color:var(--red)" id="pw-ct-large">Instantly</div>
          </div>
          <div style="font-size:11px;color:var(--muted);line-height:1.7;font-family:Share Tech Mono,monospace;text-align:center" id="pw-desc">✕ Would be cracked in seconds</div>
        </div>
      </div>
    </div>
  `;

  const updateUI = () => {
    const ent = calcEntropy(pass), str = calcStr(pass), ct = crackTime(ent);
    const sc = strColor(str), sl = strLabel(str);
    document.getElementById('pw-ent').textContent = ent;
    document.getElementById('pw-str').textContent = sl || '—';
    document.getElementById('pw-str').style.color = sc;
    document.getElementById('pw-ct').textContent = ct;
    document.getElementById('pw-ct').style.color = ent>=60?'var(--green)':'var(--red)';
    document.getElementById('pw-ent-large').textContent = ent;
    document.getElementById('pw-ct-large').textContent = ct;
    document.getElementById('pw-ct-large').style.color = ent>=60?'var(--green)':'var(--red)';
    document.getElementById('pw-label').textContent = sl || 'Start typing...';
    document.getElementById('pw-label').style.color = sc;
    document.getElementById('pw-bars').innerHTML = Array.from({length:8},(_,i)=>`<div style="flex:1;height:5px;border-radius:2px;background:${i<str?sc:'var(--dim)'}"></div>`).join('');
    // requirements
    document.getElementById('pw-checks').innerHTML = checks.map(([l,fn])=>`<div class="check-item"><div class="check-dot${fn(pass)?' on':''}"></div><span style="color:${fn(pass)?'var(--text)':'var(--muted)'}">${l}</span></div>`).join('');
    const submitBtn = document.getElementById('pw-submit');
    if (str>=5) {
      submitBtn.disabled = false;
      submitBtn.style.opacity = 1;
      submitBtn.classList.add('btn-solid-g');
      submitBtn.textContent = submitted ? '✓ PASSWORD APPROVED' : 'SUBMIT PASSWORD';
    } else {
      submitBtn.disabled = true;
      submitBtn.style.opacity = 0.4;
      submitBtn.classList.remove('btn-solid-g');
      submitBtn.textContent = submitted ? '✓ PASSWORD APPROVED' : 'STRENGTHEN FIRST';
    }
  };

  // wire up handlers
  const field = document.getElementById('pass-field');
  field.addEventListener('input', () => { pass = field.textContent; updateUI(); });
  document.getElementById('pw-submit').addEventListener('click', async () => {
    const str = calcStr(pass), ent = calcEntropy(pass);
    if (str < 5) return;
    submitted = true;
    const xpAmt = 20 + str * 15 + Math.floor(ent / 8);
    updateUI();
    await saveScore('password', xpAmt);
  });

  setTimeout(() => {
    if (document.activeElement !== field && !pass) field.focus();
  }, 50);
}

/* ──────────────── GAME 3: NETWORK DEFENSE ──────────── */
function startNetworkGame(container) {
  let health = 100, score = 0, wave = 0, running = false, attacks = [], logLines = [], gameOver = false;
  const ATYPES = [
    {type:'DDoS',       icon:'🌊', color:'#00c8ff'},
    {type:'Ransomware', icon:'🔒', color:'#ffb700'},
    {type:'Phishing',   icon:'🎣', color:'#ff2952'},
    {type:'BruteForce', icon:'💥', color:'#ff6b6b'},
  ];
  const DEFENSES = [
    {label:'FIREWALL',    icon:'🛡', color:'var(--cyan)',  handles:['DDoS','BruteForce']},
    {label:'ANTIVIRUS',   icon:'💊', color:'var(--green)', handles:['Ransomware','Phishing']},
    {label:'IDS/IPS',     icon:'👁', color:'var(--amber)', handles:['DDoS','BruteForce','Phishing']},
    {label:'EMAIL FILTER',icon:'📧', color:'#b39ddb',      handles:['Phishing']},
  ];
  const log = (msg, color='var(--muted)') => { logLines.unshift(`<span style="color:${color}">${msg}</span>`); if(logLines.length>8) logLines.pop(); };

  const addAttack = () => {
    if (gameOver || !running) return;
    const a = {...ATYPES[Math.floor(Math.random()*ATYPES.length)], id:Date.now()+Math.random(), x:Math.random()*78+5};
    attacks.push(a);
    wave++;
    setTimeout(() => {
      if (!attacks.find(x=>x.id===a.id)) return; // already blocked
      attacks = attacks.filter(x=>x.id!==a.id);
      health = Math.max(0, health-12);
      log(`⚠ ${a.type} hit! -12 HP`, 'var(--red)');
      if (health <= 0) { health = 0; endGame(); return; }
      render();
    }, 2800);
    render();
  };

  const endGame = async () => {
    if (gameOver) return;
    gameOver = true; running = false;
    clearInterval(window._netTimer);
    render();
    await saveScore('network', score);
  };

  const defend = (d) => {
    if (!running || gameOver) return;
    const blocked = attacks.filter(a => d.handles.includes(a.type));
    if (blocked.length === 0) { log(`○ ${d.label}: no matching threats`); render(); return; }
    attacks = attacks.filter(a => !blocked.some(b=>b.id===a.id));
    const pts = blocked.length * 20;
    score += pts;
    log(`✓ ${d.label} blocked ${blocked.length}x ${blocked[0].type}! +${pts}`, 'var(--green)');
    render();
  };

  const render = () => {
    container.innerHTML = `
      <div class="game-area">
        <div style="margin-bottom:14px"><button class="btn btn-sm" onclick="clearInterval(window._netTimer);renderGames()">← EXIT</button></div>
        <div class="game-hud">
          <div class="hud-item"><div class="hud-val">${score}</div><div class="hud-lbl">SCORE</div></div>
          <div class="hud-item"><div class="hud-val" style="color:${health<30?'var(--red)':health<60?'var(--amber)':'var(--green)'}">${health}%</div><div class="hud-lbl">HEALTH</div></div>
          <div class="hud-item"><div class="hud-val">${wave}</div><div class="hud-lbl">WAVE</div></div>
          <div class="hud-sep"></div>
          ${running&&!gameOver?`<button class="btn btn-red btn-sm" onclick="endGame()">■ END</button>`:''}
        </div>
        <div style="margin-bottom:12px">
          <div class="prog-track" style="height:10px"><div class="prog-fill${health<30?' prog-fill-red':''}" style="width:${health}%;animation:none;transition:width 0.5s"></div></div>
        </div>
        <div class="network-field">
          ${attacks.map(a=>`<div class="attack-bullet" style="left:${a.x}%;border-color:${a.color};background:${a.color}18">${a.icon}</div>`).join('')}
          <div class="network-server">
            <div class="server-icon" style="${health<30?'filter:drop-shadow(0 0 10px red)':''}">${health<=0?'💀':'🖥'}</div>
            <div style="font-family:Orbitron,monospace;font-size:9px;color:var(--cyan);letter-spacing:2px;margin-top:4px">SERVER</div>
          </div>
          ${!running&&!gameOver?`<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.4)"><button class="btn btn-solid btn-lg" onclick="window._ngStart()">▶ START DEFENSE</button></div>`:''}
        </div>
        ${gameOver?`
          <div class="card" style="margin-top:16px">
            <div class="result-screen">
              <div class="result-icon">${health<=0?'💀':score>200?'🏆':'⭐'}</div>
              <div class="result-score">${score}</div>
              <div class="result-title">${health<=0?'NETWORK BREACHED':'MISSION COMPLETE'}</div>
              <div class="result-desc">Score: ${score} | Waves: ${wave} | Final HP: ${health}%</div>
              <div class="result-btns">
                <button class="btn btn-green" onclick="startNetworkGame(document.getElementById('game-container'))">↺ RETRY</button>
                <button class="btn" onclick="renderGames()">← GAMES</button>
              </div>
            </div>
          </div>
        `:`
          <div class="defense-row">
            ${DEFENSES.map((d,i)=>`
              <button class="defense-btn" onclick="window._ngDefend(${i})" ${!running||gameOver?'disabled':''}>
                <div class="defense-btn-icon">${d.icon}</div>
                <div class="defense-btn-name" style="color:${d.color}">${d.label}</div>
                <div class="defense-btn-covers">${d.handles.join(', ')}</div>
              </button>
            `).join('')}
          </div>
          <div class="game-log">${logLines.map(l=>`<div class="log-line">${l}</div>`).join('')}</div>
        `}
      </div>
    `;
    window._ngStart = () => { running = true; window._netTimer = setInterval(addAttack, 1800); render(); };
    window._ngDefend = (i) => defend(DEFENSES[i]);
    window.endGame = endGame;
  };
  render();
}

/* ──────────────── GAME 4: SOCIAL ENGINEERING ──────── */
function startSEGame(container) {
  // randomly order scenarios each round
  const shuffle = (arr) => arr.sort(() => Math.random() - 0.5);
  const SCENARIOS = shuffle([
    { sit:'An IT support caller says your password has expired and needs it to restore access before a critical meeting.',
      choices:[
        {text:'Give the password — IT needs it urgently.',                 outcome:'bad',  risk:100, fb:'❌ Legitimate IT NEVER asks for passwords by phone. Classic social engineering.'},
        {text:'Refuse and call IT through the official company directory.',outcome:'good', risk:0,   fb:'✅ Correct. Verify via known official channels only.'},
        {text:'Give a slightly modified password to test them.',            outcome:'warn', risk:60,  fb:'⚠ Risky. Attackers can use this to guess real password variants.'},
      ]},
    { sit:'You find a USB drive labeled "SALARY_CONFIDENTIAL_2024.xlsx" in the office parking lot.',
      choices:[
        {text:'Plug it in to find the owner.',                             outcome:'bad',  risk:100, fb:'❌ Classic baiting attack. Unknown drives often contain auto-executing malware.'},
        {text:'Hand it to IT security without plugging it in.',            outcome:'good', risk:0,   fb:'✅ Perfect. Never connect unknown media. Report to security team.'},
        {text:'Take it home to investigate safely.',                       outcome:'bad',  risk:100, fb:'❌ Same threat, different location. You\'d compromise your home network too.'},
      ]},
    { sit:'Your "CEO" emails urgently asking you to wire $18,500 to a new vendor — they\'re on a flight with no phone.',
      choices:[
        {text:'Wire immediately — the CEO has authority.',                 outcome:'bad',  risk:100, fb:'❌ Business Email Compromise (BEC) costs $2.7B/year. Urgency + authority = red flag.'},
        {text:'Call the CEO on their personal number from your contacts.',  outcome:'good', risk:0,   fb:'✅ Always verify financial requests out-of-band using known contact methods.'},
        {text:'Email them back asking for more details.',                   outcome:'warn', risk:50,  fb:'⚠ Moderately risky — you\'re engaging with the attacker who can fabricate more details.'},
      ]},
    { sit:'A person in a delivery uniform tailgates through your secure door saying "My hands are full, hold it please!"',
      choices:[
        {text:'Hold the door — they look legitimate.',                     outcome:'bad',  risk:80,  fb:'❌ Tailgating is physical social engineering. Uniforms can be purchased online.'},
        {text:'Politely ask them to badge in themselves.',                  outcome:'good', risk:0,   fb:'✅ Correct. Security policy applies to everyone regardless of appearance.'},
        {text:'Ignore it and walk faster.',                                 outcome:'warn', risk:50,  fb:'⚠ Inaction enables the breach. You have a duty to enforce access control.'},
      ]},
    { sit:'You receive a PDF invoice from “Acme Supplies” with a link to download a receipt.',
      choices:[
        {text:'Click the link to view invoice.',                          outcome:'bad',  risk:100, fb:'❌ Malicious links in unsolicited invoices are a common phishing tactic.'},
        {text:'Forward it to procurement for verification.',              outcome:'good', risk:0,   fb:'✅ Always verify invoices through known internal processes.'},
        {text:'Reply asking who sent it.',                                outcome:'warn', risk:60,  fb:'⚠ You may trigger the attacker, escalating the attack.'},
      ]},
    { sit:'A colleague you barely know asks you on chat for help resetting their password, providing a reset link.',
      choices:[
        {text:'Reset it for them immediately.',                          outcome:'bad',  risk:90,  fb:'❌ Attackers often impersonate coworkers; don\'t handle credentials for others.'},
        {text:'Recommend they contact IT themselves.',                  outcome:'good', risk:0,   fb:'✅ Redirecting to official support prevents credential abuse.'},
        {text:'Click link out of curiosity.',                            outcome:'warn', risk:70,  fb:'⚠ Might lead to credential harvesting or malware.'},
      ]},
  ]);  // close shuffle call

  let idx = 0, totalRisk = 0, answered = null, done = false;

  const choose = async (ci) => {
    if (answered !== null || done) return;
    answered = ci;
    totalRisk += SCENARIOS[idx].choices[ci].risk;
    render();
    setTimeout(async () => {
      idx++;
      answered = null;
      if (idx >= SCENARIOS.length) {
        done = true;
        const xp = Math.max(0, Math.floor(100 - totalRisk / 4));
        await saveScore('soceng', xp);
      }
      render();
    }, 1800);
  };

  const render = () => {
    const riskPct = Math.min(100, Math.round((totalRisk / 400) * 100));
    const riskColor = riskPct < 25 ? 'var(--green)' : riskPct < 50 ? 'var(--cyan)' : riskPct < 75 ? 'var(--amber)' : 'var(--red)';
    const riskLabel = riskPct < 25 ? 'EXPERT' : riskPct < 50 ? 'AWARE' : riskPct < 75 ? 'AT RISK' : 'VULNERABLE';

    container.innerHTML = `
      <div class="game-area">
        <div style="margin-bottom:14px"><button class="btn btn-sm" onclick="renderGames()">← EXIT</button></div>
        <div class="game-hud">
          <div class="hud-item"><div class="hud-val">${idx}/${SCENARIOS.length}</div><div class="hud-lbl">SCENARIOS</div></div>
          <div class="hud-item"><div class="hud-val" style="color:${riskColor}">${totalRisk}</div><div class="hud-lbl">RISK SCORE</div></div>
          <div class="hud-item"><div class="hud-val" style="color:${riskColor};font-size:14px">${riskLabel}</div><div class="hud-lbl">THREAT LEVEL</div></div>
        </div>
        ${done ? `
          <div class="card">
            <div class="result-screen">
              <div class="result-icon">${riskPct<25?'🛡':riskPct<50?'⭐':'⚠'}</div>
              <div class="result-score" style="color:${riskColor}">${riskLabel}</div>
              <div class="result-title">Vulnerability Score: ${totalRisk}/400 (${riskPct}%)</div>
              <div style="margin:12px auto 20px;max-width:400px"><div class="prog-track"><div class="prog-fill prog-fill-red" style="width:${riskPct}%;animation:none;background:${riskColor}"></div></div></div>
              <div class="result-desc">${riskPct<25?'Outstanding! Social engineering expert.':riskPct<50?'Good awareness. Review missed scenarios.':'Your instincts need training. Complete the Learn modules.'}</div>
              <div class="result-btns">
                <button class="btn btn-green" onclick="startSEGame(document.getElementById('game-container'))">↺ RETRY</button>
                <button class="btn" onclick="renderGames()">← GAMES</button>
              </div>
            </div>
          </div>
        ` : idx < SCENARIOS.length ? `
          <div class="scenario-box">
            <div class="scenario-lbl">SCENARIO ${idx+1} of ${SCENARIOS.length}</div>
            <div style="font-size:15px;line-height:1.7">${SCENARIOS[idx].sit}</div>
          </div>
          ${SCENARIOS[idx].choices.map((c,ci)=>`
            <button class="choice-btn ${answered!==null?(ci===answered?c.outcome:''): ''}" onclick="window._seChoose(${ci})" ${answered!==null?'disabled':''}>
              ${'ABC'[ci]}. ${c.text}
            </button>
            ${answered===ci?`<div class="choice-fb fb-${c.outcome}">${c.fb}</div>`:''}
          `).join('')}
        ` : ''}
      </div>
    `;
    window._seChoose = choose;
  };
  render();
}

// ── THREATS PAGE ─────────────────────────────────────
let threatRefreshInterval = null;

async function renderThreats() {
  if (threatRefreshInterval) clearInterval(threatRefreshInterval);

  const c = document.getElementById('main-content');
  c.innerHTML = `
    <div class="page-header" style="padding-top:36px;display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div>
        <div class="page-title">GLOBAL THREAT <span>DASHBOARD</span></div>
        <div class="page-sub">Live threat feed — refreshes every 60 seconds</div>
      </div>
      <div style="font-family:Share Tech Mono,monospace;font-size:11px;color:var(--green);text-align:right">
        <div style="display:flex;align-items:center;gap:6px"><span class="status-dot dot-green"></span> LIVE FEED</div>
        <div id="last-updated" style="color:var(--muted);margin-top:3px">Loading...</div>
      </div>
    </div>
    <div id="threat-content"><div style="text-align:center;padding:60px;color:var(--muted)"><div class="spinner" style="margin:0 auto 16px"></div>Fetching threat data...</div></div>
  `;

  await loadThreats();
  renderThreatContent();
  threatRefreshInterval = setInterval(async () => { await loadThreats(); renderThreatContent(); }, 60000);
}

function renderThreatContent() {
  const td = threatData;
  const el = document.getElementById('threat-content');
  if (!el) { clearInterval(threatRefreshInterval); return; }

  const stats = td?.stats || { attacksToday: 4219847, malwareSamples: 1247000, countriesAffected: 189 };
  const urls  = td?.phishingUrls || [];

  const updated = document.getElementById('last-updated');
  if (updated) updated.textContent = 'Updated: ' + new Date().toLocaleTimeString();

  el.innerHTML = `
    <div class="grid-4" style="margin-bottom:28px">
      <div class="card stat-tile"><div class="stat-tile-icon">⚡</div><div class="stat-tile-num" style="color:var(--red)">${stats.attacksToday.toLocaleString()}</div><div class="stat-tile-lbl">Attacks Today</div><div class="stat-tile-sub" style="color:var(--red)">▲ +3.2%</div></div>
      <div class="card stat-tile"><div class="stat-tile-icon">🎣</div><div class="stat-tile-num" style="color:var(--amber)">${td?.totalPhishingCount || '843K+'}</div><div class="stat-tile-lbl">Phishing URLs Tracked</div></div>
      <div class="card stat-tile"><div class="stat-tile-icon">🦠</div><div class="stat-tile-num" style="color:var(--cyan)">${stats.malwareSamples.toLocaleString()}</div><div class="stat-tile-lbl">Malware Samples</div></div>
      <div class="card stat-tile"><div class="stat-tile-icon">🌍</div><div class="stat-tile-num" style="color:var(--green)">${stats.countriesAffected}</div><div class="stat-tile-lbl">Countries Affected</div></div>
    </div>

    <div class="grid-2" style="margin-bottom:24px">
      <div class="card card-pad">
        <div class="section-label">LATEST THREAT HEADLINE</div>
        <div style="background:rgba(255,41,82,0.05);border:1px solid rgba(255,41,82,0.2);border-radius:3px;padding:16px;font-size:14px;line-height:1.6;color:var(--text)">
          <span style="color:var(--red);margin-right:8px">⚡</span>${td?.latestHeadline || 'Loading...'}
        </div>
        <div class="section-label" style="margin-top:20px">ATTACK VECTOR DISTRIBUTION</div>
        ${[
          {n:'Phishing / BEC',      v:64, c:'#ff2952'},
          {n:'Ransomware',          v:51, c:'#ffb700'},
          {n:'Malware / Trojans',   v:43, c:'#8b5cf6'},
          {n:'DDoS',                v:37, c:'#00c8ff'},
          {n:'Social Engineering',  v:29, c:'#00ff88'},
          {n:'Zero-Day Exploits',   v:18, c:'#ff6b6b'},
        ].map(t=>`
          <div class="threat-bar-row">
            <div class="threat-bar-name">${t.n}</div>
            <div class="threat-bar-track"><div class="threat-bar-fill" style="width:${t.v}%;background:${t.c};box-shadow:0 0 6px ${t.c}"></div></div>
            <div class="threat-bar-pct" style="color:${t.c}">${t.v}%</div>
          </div>
        `).join('')}
      </div>

      <div class="card card-pad">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
          <div class="section-label" style="margin-bottom:0">ACTIVE PHISHING URLS</div>
          <div style="font-size:9px;color:var(--muted);font-family:Share Tech Mono,monospace">SOURCE: ${td?.source === 'openphish' ? 'OpenPhish' : 'Simulated'}</div>
        </div>
        ${urls.length === 0 ? '<p style="color:var(--muted);font-size:13px">No data available</p>' :
          urls.map(u=>`
            <div class="threat-item">
              <span class="status-dot dot-red" style="flex-shrink:0;margin-top:4px"></span>
              <div>
                <div class="threat-url">${u.url}</div>
                <div class="threat-type">${u.type}</div>
              </div>
            </div>
          `).join('')}
      </div>
    </div>

    <div class="disclaimer">
      <span style="font-size:16px;flex-shrink:0">ℹ</span>
      <span>Data is from OpenPhish public feed or simulated fallback, modeled on CISA, CrowdStrike, and IBM Security report patterns. For real threat intelligence, visit cisa.gov or your organization's SOC.</span>
    </div>
  `;
}

// ── PROFILE PAGE ─────────────────────────────────────
function renderProfile() {
  loadLeaderboard().then(() => {
    const xp   = currentUser?.totalScore || 0;
    const gp   = currentUser?.gamesPlayed || 0;
    const name = currentUser?.name || 'Agent';
    const lvl  = getLevel(xp);
    const next = xp < 500 ? 500 : xp < 1000 ? 1000 : xp < 2000 ? 2000 : 3500;
    const pct  = Math.min(100, Math.round((xp / next) * 100));
    const isGuest = currentUser?.isGuest;

    document.getElementById('main-content').innerHTML = `
      <div style="padding-top:36px">
        <div style="display:flex;align-items:center;gap:24px;margin-bottom:32px;padding-bottom:28px;border-bottom:1px solid var(--border);flex-wrap:wrap">
          <div style="width:80px;height:80px;border-radius:50%;border:2px solid var(--cyan);background:rgba(0,200,255,0.1);display:flex;align-items:center;justify-content:center;font-size:36px;box-shadow:var(--glow-c);flex-shrink:0">👤</div>
          <div style="flex:1">
            <div style="font-family:Orbitron,monospace;font-size:22px;font-weight:900;color:#fff">${name.toUpperCase()}</div>
            <div style="font-family:Share Tech Mono,monospace;font-size:12px;color:var(--cyan);margin-top:4px">${lvl} // ${xp.toLocaleString()} XP</div>
            ${isGuest ? '<div class="badge badge-amber" style="margin-top:8px">GUEST MODE — scores not saved</div>' : ''}
          </div>
        </div>

        <div style="margin-bottom:28px">
          <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:12px">
            <span class="mono">LEVEL PROGRESS — ${lvl}</span>
            <span class="mono" style="color:var(--cyan)">${xp} / ${next} XP</span>
          </div>
          <div class="prog-track" style="height:10px"><div class="prog-fill" style="width:${pct}%"></div></div>
        </div>

        <div class="grid-4" style="margin-bottom:28px">
          <div class="card stat-tile"><div class="stat-tile-icon">⚡</div><div class="stat-tile-num" style="color:var(--cyan)">${xp}</div><div class="stat-tile-lbl">Total XP</div></div>
          <div class="card stat-tile"><div class="stat-tile-icon">🎮</div><div class="stat-tile-num" style="color:var(--green)">${gp}</div><div class="stat-tile-lbl">Games Played</div></div>
          <div class="card stat-tile"><div class="stat-tile-icon">🏆</div><div class="stat-tile-num" style="color:var(--amber)">${lvl}</div><div class="stat-tile-lbl">Current Rank</div></div>
          <div class="card stat-tile"><div class="stat-tile-icon">📊</div><div class="stat-tile-num" style="color:var(--purple)">${scoreHistory.length}</div><div class="stat-tile-lbl">Games Logged</div></div>
        </div>

        <!-- LEADERBOARD -->
        <div class="card" style="margin-bottom:28px">
          <div style="padding:20px 20px 0"><div class="section-label">GLOBAL LEADERBOARD</div></div>
          <div class="lb-row lb-me">
            <div class="lb-rank" style="color:var(--cyan)">YOU</div>
            <div class="lb-name">${name} <span style="font-size:10px;color:var(--muted)">(${isGuest?'guest':'registered'})</span></div>
            <div class="lb-score">${xp} XP</div>
            <div class="lb-games" style="margin-left:8px">${gp} games</div>
          </div>
          ${leaderboard.map((l, i) => `
            <div class="lb-row">
              <div class="lb-rank" style="color:${i<3?'var(--amber)':'var(--muted)'}">
                ${i===0?'🥇':i===1?'🥈':i===2?'🥉':'#'+(i+1)}
              </div>
              <div class="lb-name">${l.name}</div>
              <div class="lb-score">${l.totalScore} XP</div>
              <div class="lb-games" style="margin-left:8px">${l.gamesPlayed} games</div>
            </div>
          `).join('')}
          ${leaderboard.length === 0 ? '<p style="padding:20px;color:var(--muted);font-size:13px">No registered players yet. Create an account to appear here!</p>' : ''}
        </div>

        <div style="display:flex;gap:12px;flex-wrap:wrap">
          ${isGuest ? `<a href="signup.html" class="btn btn-green">🚀 CREATE ACCOUNT TO SAVE SCORES</a>` : ''}
          <button class="btn btn-red" onclick="logout()">LOGOUT</button>
        </div>
      </div>
    `;
  });
}

// ── LOGOUT ───────────────────────────────────────────
function logout() {
  if (threatRefreshInterval) clearInterval(threatRefreshInterval);
  localStorage.removeItem('ca_token');
  localStorage.removeItem('ca_user');
  window.location.href = 'login.html';
}

// ── INIT ─────────────────────────────────────────────
switchTab('overview');
