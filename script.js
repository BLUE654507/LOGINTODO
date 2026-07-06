(function(){
  const scene = document.getElementById('scene');
  const knob = document.getElementById('pullKnob');
  const chainString = document.getElementById('chainString');
  const BASE_HEIGHT = 46, MAX_PULL = 70, THRESHOLD = 38;

  let lampOn = false;
  let dragging = false;
  let startY = 0;
  let delta = 0;

  function setLamp(on){
    lampOn = on;
    scene.classList.toggle('lamp-on', on);
    knob.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function toggleLamp(){ setLamp(!lampOn); }

  function applyPull(d){
    knob.style.transform = `translateY(${d}px)`;
    chainString.style.height = (BASE_HEIGHT + d) + 'px';
  }
  function resetPull(){
    knob.classList.remove('dragging');
    chainString.style.transition = 'height .5s cubic-bezier(.34,1.56,.64,1)';
    knob.style.transition = 'transform .5s cubic-bezier(.34,1.56,.64,1)';
    knob.style.transform = 'translateY(0)';
    chainString.style.height = BASE_HEIGHT + 'px';
  }

  knob.addEventListener('pointerdown', (e) => {
    dragging = true;
    startY = e.clientY;
    delta = 0;
    knob.classList.add('dragging');
    chainString.style.transition = 'none';
    knob.setPointerCapture(e.pointerId);
  });
  knob.addEventListener('pointermove', (e) => {
    if(!dragging) return;
    delta = Math.max(0, Math.min(MAX_PULL, e.clientY - startY));
    applyPull(delta);
  });
  function endDrag(){
    if(!dragging) return;
    dragging = false;
    const moved = delta;
    resetPull();
    if(moved < 6 || moved >= THRESHOLD){
      toggleLamp();
    }
    delta = 0;
  }
  knob.addEventListener('pointerup', endDrag);
  knob.addEventListener('pointercancel', endDrag);
  knob.addEventListener('keydown', (e) => {
    if(e.key === 'Enter' || e.key === ' '){
      e.preventDefault();
      toggleLamp();
    }
  });

  // ---------------- storage helpers ----------------
  // Uses the browser's built-in localStorage, so accounts, remembered
  // email, and to-do lists persist on this device across page reloads.
  // (Kept as async functions so the rest of the code didn't need to change.)
  async function getUsers(){
    try{
      const raw = localStorage.getItem('auth:users');
      return raw ? JSON.parse(raw) : [];
    }catch(e){ return []; }
  }
  async function saveUsers(list){
    try{ localStorage.setItem('auth:users', JSON.stringify(list)); }
    catch(e){ console.error('storage error', e); }
  }
  async function getRemembered(){
    try{ return localStorage.getItem('auth:remembered') || ''; }
    catch(e){ return ''; }
  }
  async function setRemembered(email){
    try{
      if(email) localStorage.setItem('auth:remembered', email);
      else localStorage.removeItem('auth:remembered');
    }catch(e){ /* ignore */ }
  }

  // ---------------- tabs ----------------
  const tabLoginBtn = document.getElementById('tabLoginBtn');
  const tabRegisterBtn = document.getElementById('tabRegisterBtn');
  const tabIndicator = document.getElementById('tabIndicator');
  const panelLogin = document.getElementById('panelLogin');
  const panelRegister = document.getElementById('panelRegister');
  const panelWelcome = document.getElementById('panelWelcome');

  function showTab(which){
    panelWelcome.classList.remove('active');
    panelForgot.classList.remove('active');
    if(which === 'login'){
      tabLoginBtn.classList.add('active');
      tabRegisterBtn.classList.remove('active');
      tabIndicator.classList.remove('to-register');
      panelLogin.classList.add('active');
      panelRegister.classList.remove('active');
    } else {
      tabRegisterBtn.classList.add('active');
      tabLoginBtn.classList.remove('active');
      tabIndicator.classList.add('to-register');
      panelRegister.classList.add('active');
      panelLogin.classList.remove('active');
    }
  }
  tabLoginBtn.addEventListener('click', () => showTab('login'));
  tabRegisterBtn.addEventListener('click', () => showTab('register'));

  // ---------------- banners ----------------
  function banner(el, type, text){
    el.innerHTML = text ? `<div class="banner banner-${type}">${text}</div>` : '';
  }

  // ---------------- register flow ----------------
  const regName = document.getElementById('regName');
  const regEmail = document.getElementById('regEmail');
  const regPassword = document.getElementById('regPassword');
  const regPassword2 = document.getElementById('regPassword2');
  const registerSubmit = document.getElementById('registerSubmit');
  const registerBanner = document.getElementById('registerBanner');

  registerSubmit.addEventListener('click', async () => {
    const name = regName.value.trim();
    const email = regEmail.value.trim();
    const pw = regPassword.value;
    const pw2 = regPassword2.value;

    if(!name){ banner(registerBanner, 'error', 'Add your name first.'); return; }
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
      banner(registerBanner, 'error', 'Enter a valid email address.');
      return;
    }
    if(pw.length < 8){
      banner(registerBanner, 'error', 'Password must be at least 8 characters.');
      return;
    }
    if(pw !== pw2){
      banner(registerBanner, 'error', 'Passwords don\'t match.');
      return;
    }
    const users = await getUsers();
    if(users.some(u => u.email.toLowerCase() === email.toLowerCase())){
      banner(registerBanner, 'error', 'An account with that email already exists. Try logging in instead.');
      return;
    }
    users.push({ name, email, password: pw });
    await saveUsers(users);

    regName.value=''; regEmail.value='';
    regPassword.value=''; regPassword2.value='';
    banner(registerBanner, '', '');

    document.getElementById('loginEmail').value = email;
    showTab('login');
    banner(document.getElementById('loginBanner'), 'good', `Account created for ${name}. Log in below.`);
  });

  // ---------------- login flow ----------------
  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');
  const rememberMe = document.getElementById('rememberMe');
  const loginSubmit = document.getElementById('loginSubmit');
  const loginBanner = document.getElementById('loginBanner');
  const welcomeName = document.getElementById('welcomeName');
  const logoutBtn = document.getElementById('logoutBtn');

  // ---------------- to-do list (per logged-in user) ----------------
  const todoInput = document.getElementById('todoInput');
  const todoAddBtn = document.getElementById('todoAddBtn');
  const todoList = document.getElementById('todoList');
  const todoEmpty = document.getElementById('todoEmpty');
  const todoCount = document.getElementById('todoCount');
  let currentUserEmail = null;

  function todoKey(email){ return 'todos:' + email.toLowerCase(); }

  async function getTodos(email){
    try{
      const raw = localStorage.getItem(todoKey(email));
      return raw ? JSON.parse(raw) : [];
    }catch(e){ return []; }
  }
  async function saveTodos(email, list){
    try{ localStorage.setItem(todoKey(email), JSON.stringify(list)); }
    catch(e){ console.error('storage error', e); }
  }
  function escapeHtml(str){
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }
  function renderTodos(list){
    todoList.innerHTML = '';
    todoEmpty.style.display = list.length ? 'none' : 'block';
    list.forEach((t, i) => {
      const li = document.createElement('li');
      li.className = 'todo-item' + (t.done ? ' done' : '');
      li.innerHTML =
        `<input type="checkbox" class="todo-check" data-idx="${i}" ${t.done ? 'checked' : ''} aria-label="Mark task complete">` +
        `<span class="todo-text">${escapeHtml(t.text)}</span>` +
        `<button class="todo-del" data-idx="${i}" aria-label="Delete task">×</button>`;
      todoList.appendChild(li);
    });
    const doneCount = list.filter(t => t.done).length;
    todoCount.textContent = list.length ? `${doneCount} of ${list.length} done` : '';
  }
  async function loadTodosForCurrentUser(){
    if(!currentUserEmail) return;
    renderTodos(await getTodos(currentUserEmail));
  }

  async function addTodo(){
    const text = todoInput.value.trim();
    if(!text || !currentUserEmail) return;
    const list = await getTodos(currentUserEmail);
    list.push({ text, done:false });
    await saveTodos(currentUserEmail, list);
    todoInput.value = '';
    renderTodos(list);
  }
  todoAddBtn.addEventListener('click', addTodo);
  todoInput.addEventListener('keydown', (e) => {
    if(e.key === 'Enter'){ e.preventDefault(); addTodo(); }
  });
  todoList.addEventListener('click', async (e) => {
    if(!currentUserEmail) return;
    const idx = e.target.dataset.idx;
    if(idx === undefined) return;
    const list = await getTodos(currentUserEmail);
    if(e.target.classList.contains('todo-check')){
      list[idx].done = e.target.checked;
      await saveTodos(currentUserEmail, list);
      renderTodos(list);
    } else if(e.target.classList.contains('todo-del')){
      list.splice(idx, 1);
      await saveTodos(currentUserEmail, list);
      renderTodos(list);
    }
  });

  loginSubmit.addEventListener('click', async () => {
    const email = loginEmail.value.trim();
    const pw = loginPassword.value;
    if(!email || !pw){
      banner(loginBanner, 'error', 'Enter your email and password.');
      return;
    }
    const users = await getUsers();
    const match = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === pw);
    if(!match){
      banner(loginBanner, 'error', 'No matching account. Check your details or register above.');
      return;
    }
    await setRemembered(rememberMe.checked ? email : '');
    banner(loginBanner, '', '');
    welcomeName.textContent = `Welcome back, ${match.name.split(' ')[0]}`;
    currentUserEmail = match.email;
    panelLogin.classList.remove('active');
    panelWelcome.classList.add('active');
    await loadTodosForCurrentUser();
  });

  logoutBtn.addEventListener('click', () => {
    currentUserEmail = null;
    todoInput.value = '';
    todoList.innerHTML = '';
    todoCount.textContent = '';
    todoEmpty.style.display = 'block';
    panelWelcome.classList.remove('active');
    showTab('login');
    loginPassword.value = '';
  });

  // ---------------- forgot password ----------------
  const panelForgot = document.getElementById('panelForgot');
  const forgotLink = document.getElementById('forgotLink');
  const forgotBackBtn = document.getElementById('forgotBackBtn');
  const forgotEmail = document.getElementById('forgotEmail');
  const forgotContinueBtn = document.getElementById('forgotContinueBtn');
  const forgotBanner = document.getElementById('forgotBanner');
  const resetPasswordRows = document.getElementById('resetPasswordRows');
  const newPassword = document.getElementById('newPassword');
  const newPassword2 = document.getElementById('newPassword2');
  const resetPasswordBtn = document.getElementById('resetPasswordBtn');
  let resetTargetEmail = null;

  forgotLink.addEventListener('click', () => {
    forgotEmail.value = loginEmail.value.trim();
    resetTargetEmail = null;
    resetPasswordRows.style.display = 'none';
    banner(forgotBanner, '', '');
    panelLogin.classList.remove('active');
    panelForgot.classList.add('active');
  });

  forgotBackBtn.addEventListener('click', () => {
    panelForgot.classList.remove('active');
    panelLogin.classList.add('active');
    banner(forgotBanner, '', '');
  });

  forgotContinueBtn.addEventListener('click', async () => {
    const email = forgotEmail.value.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
      banner(forgotBanner, 'error', 'Enter a valid email address.');
      return;
    }
    const users = await getUsers();
    const match = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if(!match){
      banner(forgotBanner, 'error', 'No account found with that email.');
      resetPasswordRows.style.display = 'none';
      return;
    }
    resetTargetEmail = match.email;
    newPassword.value = ''; newPassword2.value = '';
    resetPasswordRows.style.display = 'block';
    banner(forgotBanner, 'good', `Account found for ${match.name.split(' ')[0]}. Set a new password below.`);
  });

  resetPasswordBtn.addEventListener('click', async () => {
    if(!resetTargetEmail){
      banner(forgotBanner, 'error', 'Confirm your email first.');
      return;
    }
    const pw = newPassword.value;
    const pw2 = newPassword2.value;
    if(pw.length < 8){
      banner(forgotBanner, 'error', 'Password must be at least 8 characters.');
      return;
    }
    if(pw !== pw2){
      banner(forgotBanner, 'error', 'Passwords don\'t match.');
      return;
    }
    const users = await getUsers();
    const idx = users.findIndex(u => u.email.toLowerCase() === resetTargetEmail.toLowerCase());
    if(idx === -1){
      banner(forgotBanner, 'error', 'Something went wrong finding that account.');
      return;
    }
    users[idx].password = pw;
    await saveUsers(users);

    const resetEmail = users[idx].email;
    resetTargetEmail = null;
    resetPasswordRows.style.display = 'none';
    banner(forgotBanner, '', '');

    panelForgot.classList.remove('active');
    panelLogin.classList.add('active');
    loginEmail.value = resetEmail;
    banner(loginBanner, 'good', 'Password updated. Log in with your new password.');
  });

  // prefill remembered email on load
  (async () => {
    const remembered = await getRemembered();
    if(remembered){
      loginEmail.value = remembered;
      rememberMe.checked = true;
    }
  })();

})();
