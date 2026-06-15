let currentUser = null;
let allowRegistration = false;

// Number animation function
function animateValue(element, start, end, duration) {
  if (end === 0) {
    element.textContent = '0 TSH';
    return;
  }
  
  const range = end - start;
  const increment = end > start ? 1 : -1;
  let current = start;
  const stepTime = Math.abs(Math.floor(duration / range));
  
  const timer = setInterval(() => {
    current += increment;
    if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
      element.textContent = `${end} TSH`;
      clearInterval(timer);
    } else {
      element.textContent = `${current} TSH`;
    }
  }, stepTime);
}

async function fetchJSON(url, opts){
  const res = await fetch(url, opts);
  return res.json();
}

function showLoginScreen(){
  document.getElementById('authScreen').style.display = 'block';
  document.getElementById('appScreen').style.display = 'none';
  document.getElementById('dashboardScreen').style.display = 'none';
  document.getElementById('entryScreen').style.display = 'none';
  document.getElementById('backToDashboardBtn').style.display = 'none';
}

function showDashboardScreen(){
  document.getElementById('authScreen').style.display = 'none';
  document.getElementById('appScreen').style.display = 'block';
  document.getElementById('dashboardScreen').style.display = 'block';
  document.getElementById('entryScreen').style.display = 'none';
  document.getElementById('backToDashboardBtn').style.display = 'none';
}

function showEntryScreen(){
  document.getElementById('authScreen').style.display = 'none';
  document.getElementById('appScreen').style.display = 'block';
  document.getElementById('dashboardScreen').style.display = 'none';
  document.getElementById('entryScreen').style.display = 'block';
  if(currentUser?.role === 'admin'){
    document.getElementById('backToDashboardBtn').style.display = 'inline-block';
  }
}

async function checkAuth(){
  const auth = await fetchJSON('/api/auth');
  allowRegistration = auth.allowRegistration;
  document.getElementById('registerTab').style.display = allowRegistration ? 'block' : 'none';
  document.getElementById('registerHint').textContent = allowRegistration ? 'No users yet: first account becomes admin.' : 'Only admin can add users once setup is complete.';

  if(!auth.authenticated){
    showLoginScreen();
    return;
  }
  currentUser = {role: auth.role};
  if(auth.role === 'admin'){
    document.getElementById('adminUsersPanel').style.display = 'block';
    document.getElementById('goToEntryBtn').style.display = 'inline-block';
    showDashboardScreen();
    await loadDashboard();
    await loadUsers();
  } else {
    document.getElementById('adminUsersPanel').style.display = 'none';
    document.getElementById('goToEntryBtn').style.display = 'none';
    showEntryScreen();
    await refresh();
  }
}

// Login
document.getElementById('loginForm').addEventListener('submit', async e =>{
  e.preventDefault();
  const username = document.getElementById('loginUser').value;
  const password = document.getElementById('loginPass').value;
  const result = await fetchJSON('/api/login', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({username, password})
  });
  if(result.ok){
    await checkAuth();
  } else {
    alert('Login failed: ' + result.error);
  }
});

// Register
document.getElementById('registerForm').addEventListener('submit', async e =>{
  e.preventDefault();
  const username = document.getElementById('regUser').value;
  const password = document.getElementById('regPass').value;
  const result = await fetchJSON('/api/register', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({username, password})
  });
  if(result.ok){
    alert('Registration successful! Please login.');
    document.getElementById('loginTab').click();
  } else {
    alert('Registration failed: ' + result.error);
  }
});

// Tab switching
document.getElementById('loginTab').addEventListener('click', e => {
  e.preventDefault();
  document.getElementById('loginForm').style.display = 'block';
  document.getElementById('registerForm').style.display = 'none';
  e.target.classList.add('active');
  document.getElementById('registerTab').classList.remove('active');
});

document.getElementById('registerTab').addEventListener('click', e => {
  e.preventDefault();
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('registerForm').style.display = 'block';
  e.target.classList.add('active');
  document.getElementById('loginTab').classList.remove('active');
});

// Logout
document.getElementById('logoutBtn').addEventListener('click', async () => {
  await fetchJSON('/api/logout', {method: 'POST'});
  currentUser = null;
  showLoginScreen();
});

document.getElementById('goToEntryBtn').addEventListener('click', async () => {
  await refresh();
  showEntryScreen();
});

document.getElementById('backToDashboardBtn').addEventListener('click', async () => {
  await loadDashboard();
  showDashboardScreen();
});

document.getElementById('exportReportBtn').addEventListener('click', () => {
  window.location = '/api/export';
});

async function loadDashboard(){
  const period = document.getElementById('filterPeriod').value;
  const today = new Date();
  let fromDate, toDate;
  
  if(period === 'all'){
    fromDate = '1900-01-01';
    toDate = '2099-12-31';
  } else if(period === 'today'){
    fromDate = toDate = today.toISOString().split('T')[0];
  } else if(period === '7days'){
    const from = new Date(today);
    from.setDate(from.getDate() - 7);
    fromDate = from.toISOString().split('T')[0];
    toDate = today.toISOString().split('T')[0];
  } else if(period === '30days'){
    const from = new Date(today);
    from.setDate(from.getDate() - 30);
    fromDate = from.toISOString().split('T')[0];
    toDate = today.toISOString().split('T')[0];
  } else if(period === 'month'){
    fromDate = today.toISOString().split('T')[0].substring(0, 7) + '-01';
    toDate = today.toISOString().split('T')[0];
  } else if(period === 'year'){
    fromDate = today.getFullYear() + '-01-01';
    toDate = today.toISOString().split('T')[0];
  } else if(period === 'custom'){
    fromDate = document.getElementById('filterFromDate').value;
    toDate = document.getElementById('filterToDate').value;
  }
  
  const url = `/api/summary-range?fromDate=${fromDate}&toDate=${toDate}`;
  const summary = await fetchJSON(url);
  
  // Animate the values
  animateValue(document.getElementById('dashSales'), 0, summary.totalSales, 500);
  animateValue(document.getElementById('dashExpenses'), 0, summary.totalExpenses, 500);
  
  const profit = summary.profit || (summary.totalSales - summary.totalExpenses);
  const profitElem = document.getElementById('dashProfit');
  const titleElem = document.getElementById('profitLossTitle');
  const profitCard = document.getElementById('profitLossCard');
  
  animateValue(profitElem, 0, Math.abs(profit), 500);
  
  if(profit >= 0){
    profitElem.style.color = '#10b981';
    titleElem.textContent = '📈 Profit';
    profitCard.classList.remove('loss-card');
    profitCard.classList.add('profit-card');
  } else {
    profitElem.style.color = '#ef4444';
    titleElem.textContent = '📉 Loss';
    profitCard.classList.remove('profit-card');
    profitCard.classList.add('loss-card');
  }
  
  if(summary.dailySales) {
    await drawCharts(summary);
  }
  
  if(summary.totalDebts !== undefined) animateValue(document.getElementById('dashDebts'), 0, summary.totalDebts, 500);
  if(summary.totalCredits !== undefined) animateValue(document.getElementById('dashCredits'), 0, summary.totalCredits, 500);
}

let trendChartInstance = null, pieChartInstance = null;

async function drawCharts(summary){
  const showSales = document.getElementById('showSales').checked;
  const showExpenses = document.getElementById('showExpenses').checked;
  
  const allDates = new Set();
  (summary.dailySales || []).forEach(s => allDates.add(s.date));
  (summary.dailyExpenses || []).forEach(e => allDates.add(e.date));
  const sortedDates = Array.from(allDates).sort();
  
  const salesMap = {};
  (summary.dailySales || []).forEach(s => salesMap[s.date] = s.amount);
  const expensesMap = {};
  (summary.dailyExpenses || []).forEach(e => expensesMap[e.date] = e.amount);
  
  const datasets = [];
  if(showSales) datasets.push({
    label: 'Sales',
    data: sortedDates.map(d => salesMap[d] || 0),
    backgroundColor: 'rgba(16, 185, 129, 0.7)',
    borderColor: '#10b981',
    borderWidth: 2,
    borderRadius: 6,
    hoverBackgroundColor: 'rgba(16, 185, 129, 0.9)'
  });
  if(showExpenses) datasets.push({
    label: 'Expenses',
    data: sortedDates.map(d => expensesMap[d] || 0),
    backgroundColor: 'rgba(239, 68, 68, 0.7)',
    borderColor: '#ef4444',
    borderWidth: 2,
    borderRadius: 6,
    hoverBackgroundColor: 'rgba(239, 68, 68, 0.9)'
  });
  
  const trendCtx = document.getElementById('trendChart').getContext('2d');
  if(trendChartInstance) trendChartInstance.destroy();
  trendChartInstance = new Chart(trendCtx, {
    type: 'bar',
    data: {labels: sortedDates, datasets},
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {display: true, position: 'top', labels: {font: {weight: 'bold'}, padding: 15}},
        tooltip: {backgroundColor: 'rgba(0,0,0,0.8)', titleFont: {size: 14}, bodyFont: {size: 13}, padding: 12, cornerRadius: 6}
      },
      scales: {
        y: {beginAtZero: true, ticks: {font: {weight: 'bold'}}, grid: {drawBorder: false, color: 'rgba(0,0,0,0.05)'}},
        x: {ticks: {font: {size: 11}}, grid: {display: false}}
      }
    }
  });
  
  const pieCtx = document.getElementById('pieChart').getContext('2d');
  const pieData = [];
  const pieLabels = [];
  if(showSales){ pieData.push(summary.totalSales); pieLabels.push('💰 Sales'); }
  if(showExpenses){ pieData.push(summary.totalExpenses); pieLabels.push('💸 Expenses'); }
  
  if(pieChartInstance) pieChartInstance.destroy();
  pieChartInstance = new Chart(pieCtx, {
    type: 'doughnut',
    data: {
      labels: pieLabels,
      datasets: [{
        data: pieData,
        backgroundColor: ['rgba(16, 185, 129, 0.8)', 'rgba(239, 68, 68, 0.8)'],
        borderColor: ['#10b981', '#ef4444'],
        borderWidth: 2,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {position: 'bottom', labels: {font: {weight: 'bold', size: 13}, padding: 20}},
        tooltip: {backgroundColor: 'rgba(0,0,0,0.8)', titleFont: {size: 14}, bodyFont: {size: 13}, padding: 12, cornerRadius: 6}
      }
    }
  });
}

async function loadUsers(){
  const rows = await fetchJSON('/api/users');
  document.getElementById('userList').innerHTML = rows.map(user => `
    <tr>
      <td>${user.username}</td>
      <td>${user.role}</td>
      <td class="text-end">
        <button class="btn btn-sm btn-outline-secondary reset-user" data-id="${user.id}" data-username="${user.username}">Reset</button>
        <button class="btn btn-sm btn-outline-danger remove-user" data-id="${user.id}">Remove</button>
      </td>
    </tr>
  `).join('');
  document.querySelectorAll('.remove-user').forEach(btn => {
    btn.addEventListener('click', async () => {
      if(!confirm('Remove this user?')) return;
      const id = btn.dataset.id;
      const result = await fetchJSON(`/api/users/${id}`, {method: 'DELETE'});
      if(result.ok) loadUsers(); else alert(result.error || 'Could not remove user');
    });
  });
  document.querySelectorAll('.reset-user').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const username = btn.dataset.username;
      const password = prompt(`Enter new password for ${username} (min 6 chars):`);
      if(!password) return;
      if(password.length < 6) return alert('Password must be at least 6 characters');
      const result = await fetchJSON(`/api/users/${id}/reset-password`, {
        method: 'POST',
        headers: {'content-type':'application/json'},
        body: JSON.stringify({password})
      });
      if(result.ok) alert('Password reset successful'); else alert(result.error || 'Could not reset password');
    });
  });
}

const addUserButton = document.getElementById('showAddUserFormBtn');
if(addUserButton){
  addUserButton.addEventListener('click', () => {
    const form = document.getElementById('addUserForm');
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
  });
}

document.getElementById('createUserBtn').addEventListener('click', async () => {
  const username = document.getElementById('newUserName').value;
  const password = document.getElementById('newUserPass').value;
  const role = document.getElementById('newUserRole').value;
  if(!username || !password) return alert('Please enter username and password');
  const result = await fetchJSON('/api/register', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({username, password, role})
  });
  if(result.ok){
    document.getElementById('newUserName').value = '';
    document.getElementById('newUserPass').value = '';
    loadUsers();
  } else {
    alert(result.error || 'Could not create user');
  }
});

async function refresh(){
  const summary = await fetchJSON('/api/summary');
  document.getElementById('summaryList').innerHTML = `
    <li class="list-group-item">Sales: ${summary.totalSales} TSH</li>
    <li class="list-group-item">Expenses: ${summary.totalExpenses} TSH</li>
    <li class="list-group-item">Capital: ${summary.totalCapital} TSH</li>
    <li class="list-group-item">Debts Owed: ${summary.totalDebts} TSH</li>
    <li class="list-group-item">Credits Given: ${summary.totalCredits} TSH</li>
  `;

  const sales = await fetchJSON('/api/sales');
  document.getElementById('salesList').innerHTML = sales.slice(0,10).map(s => `<li class="list-group-item small">${s.date} — ${s.quantity} pcs @ ${s.price} TSH</li>`).join('');

  const ex = await fetchJSON('/api/expenses');
  document.getElementById('expensesList').innerHTML = ex.slice(0,10).map(e => `<li class="list-group-item small">${e.date} — ${e.amount} TSH (${e.category||''})</li>`).join('');

  const debts = await fetchJSON('/api/debts');
  document.getElementById('debtsList').innerHTML = debts.slice(0,10).map(d => `<li class="list-group-item small">${d.date} — ${d.amount} TSH (${d.creditor})</li>`).join('');

  const credits = await fetchJSON('/api/credits');
  document.getElementById('creditsList').innerHTML = credits.slice(0,10).map(c => `<li class="list-group-item small">${c.date} — ${c.amount} TSH (${c.customer})</li>`).join('');

  const capital = await fetchJSON('/api/capital');
  document.getElementById('capitalList').innerHTML = capital.slice(0,10).map(c => `<li class="list-group-item small">${c.date} — ${c.amount} TSH</li>`).join('');
}

document.getElementById('saleForm').addEventListener('submit', async e =>{
  e.preventDefault();
  await fetchJSON('/api/sales', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({
    date: document.getElementById('saleDate').value,
    quantity: Number(document.getElementById('quantity').value),
    price: Number(document.getElementById('price').value),
    note: document.getElementById('saleNote').value
  })});
  e.target.reset();
  refresh();
});

document.getElementById('expenseForm').addEventListener('submit', async e =>{
  e.preventDefault();
  await fetchJSON('/api/expenses', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({
    date: document.getElementById('expDate').value,
    amount: Number(document.getElementById('expAmount').value),
    category: document.getElementById('expCat').value,
    note: document.getElementById('expNote').value
  })});
  e.target.reset();
  refresh();
});

document.getElementById('capForm').addEventListener('submit', async e =>{
  e.preventDefault();
  await fetchJSON('/api/capital', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({
    date: document.getElementById('capDate').value,
    amount: Number(document.getElementById('capAmount').value),
    note: document.getElementById('capNote').value
  })});
  e.target.reset();
  refresh();
});

document.getElementById('debtForm').addEventListener('submit', async e =>{
  e.preventDefault();
  await fetchJSON('/api/debts', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({
    date: document.getElementById('debtDate').value,
    amount: Number(document.getElementById('debtAmount').value),
    creditor: document.getElementById('debtCreditor').value,
    note: document.getElementById('debtNote').value
  })});
  e.target.reset();
  refresh();
});

document.getElementById('creditForm').addEventListener('submit', async e =>{
  e.preventDefault();
  await fetchJSON('/api/credits', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({
    date: document.getElementById('creditDate').value,
    amount: Number(document.getElementById('creditAmount').value),
    customer: document.getElementById('creditCustomer').value,
    note: document.getElementById('creditNote').value
  })});
  e.target.reset();
  refresh();
});

// Filter controls
document.getElementById('filterPeriod').addEventListener('change', (e) => {
  const customRange = document.getElementById('customDateRange');
  const customRangeTo = document.getElementById('customDateRangeTo');
  if(e.target.value === 'custom'){
    customRange.style.display = 'block';
    customRangeTo.style.display = 'block';
  } else {
    customRange.style.display = 'none';
    customRangeTo.style.display = 'none';
  }
});

document.getElementById('applyFilterBtn').addEventListener('click', loadDashboard);

// Chart toggle
document.querySelectorAll('.chart-toggle').forEach(checkbox => {
  checkbox.addEventListener('change', loadDashboard);
});

checkAuth();
