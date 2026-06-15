const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const db = require('./db');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(session({
  secret: 'brick-business-secret',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
}));
app.use(express.static(path.join(__dirname, 'public')));

// Auth middleware
function requireAuth(req, res, next){
  if(!req.session.userId) return res.status(401).json({error: 'Unauthorized'});
  next();
}

async function getCurrentUser(req){
  if(!req.session.userId) return null;
  return await db.get('SELECT id, username, role FROM users WHERE id=?', [req.session.userId]);
}

async function requireAdmin(req, res, next){
  const user = await getCurrentUser(req);
  if(!user || user.role !== 'admin') return res.status(403).json({error: 'Admin only'});
  req.user = user;
  next();
}

// Register
app.post('/api/register', async (req, res) => {
  try {
    const {username, password, role} = req.body;
    const countRow = await db.get('SELECT COUNT(*) as count FROM users');
    const userCount = countRow.count || 0;
    if(userCount > 0){
      const current = await getCurrentUser(req);
      if(!current || current.role !== 'admin') return res.status(403).json({error: 'Only admin can add users'});
    }
    const userRole = userCount === 0 ? 'admin' : (role === 'admin' ? 'admin' : 'user');
    const hash = await bcrypt.hash(password, 10);
    await db.run('INSERT INTO users(username, password, role) VALUES(?,?,?)', [username, hash, userRole]);
    res.json({ok: true});
  } catch(e) {
    res.status(400).json({error: e.message});
  }
});

// Login
app.post('/api/login', async (req, res) => {
  try {
    const {username, password} = req.body;
    const user = await db.get('SELECT * FROM users WHERE username=?', [username]);
    if(!user) return res.status(401).json({error: 'Invalid credentials'});
    const valid = await bcrypt.compare(password, user.password);
    if(!valid) return res.status(401).json({error: 'Invalid credentials'});
    req.session.userId = user.id;
    res.json({ok: true});
  } catch(e) {
    res.status(400).json({error: e.message});
  }
});

// Logout
app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ok: true});
});

// Check auth
app.get('/api/auth', async (req, res) => {
  const user = await getCurrentUser(req);
  const countRow = await db.get('SELECT COUNT(*) as count FROM users');
  const allowRegistration = (countRow.count || 0) === 0;
  res.json({authenticated: !!user, role: user?.role || null, allowRegistration});
});

app.get('/api/me', requireAuth, async (req, res) => {
  const user = await getCurrentUser(req);
  res.json(user);
});

// Sales
app.get('/api/sales', requireAuth, async (req, res) => {
  const rows = await db.all('SELECT * FROM sales ORDER BY date DESC');
  res.json(rows);
});

app.post('/api/sales', requireAuth, async (req, res) => {
  const {date, quantity, price, note} = req.body;
  await db.run('INSERT INTO sales(date, quantity, price, note) VALUES(?,?,?,?)', [date, quantity, price, note]);
  res.json({ok:true});
});

// Expenses
app.get('/api/expenses', requireAuth, async (req, res) => {
  const rows = await db.all('SELECT * FROM expenses ORDER BY date DESC');
  res.json(rows);
});

app.post('/api/expenses', requireAuth, async (req, res) => {
  const {date, amount, category, note} = req.body;
  await db.run('INSERT INTO expenses(date, amount, category, note) VALUES(?,?,?,?)', [date, amount, category, note]);
  res.json({ok:true});
});

// Capital entries
app.get('/api/capital', requireAuth, async (req, res) => {
  const rows = await db.all('SELECT * FROM capital ORDER BY date DESC');
  res.json(rows);
});

app.post('/api/capital', requireAuth, async (req, res) => {
  const {date, amount, note} = req.body;
  await db.run('INSERT INTO capital(date, amount, note) VALUES(?,?,?)', [date, amount, note]);
  res.json({ok:true});
});

// Debts
app.get('/api/debts', requireAuth, async (req, res) => {
  const rows = await db.all('SELECT * FROM debts ORDER BY date DESC');
  res.json(rows);
});

app.post('/api/debts', requireAuth, async (req, res) => {
  const {date, amount, creditor, note} = req.body;
  await db.run('INSERT INTO debts(date, amount, creditor, note) VALUES(?,?,?,?)', [date, amount, creditor, note]);
  res.json({ok:true});
});

// Credits
app.get('/api/credits', requireAuth, async (req, res) => {
  const rows = await db.all('SELECT * FROM credits ORDER BY date DESC');
  res.json(rows);
});

app.post('/api/credits', requireAuth, async (req, res) => {
  const {date, amount, customer, note} = req.body;
  await db.run('INSERT INTO credits(date, amount, customer, note) VALUES(?,?,?,?)', [date, amount, customer, note]);
  res.json({ok:true});
});

// User management
app.get('/api/users', requireAuth, requireAdmin, async (req, res) => {
  const rows = await db.all('SELECT id, username, role FROM users ORDER BY username');
  res.json(rows);
});

app.delete('/api/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if(id === req.session.userId) return res.status(400).json({error: 'Cannot remove yourself'});
  await db.run('DELETE FROM users WHERE id=?', [id]);
  res.json({ok:true});
});

app.post('/api/users/:id/reset-password', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const {password} = req.body;
    if(!password || password.length < 6) return res.status(400).json({error: 'Password must be at least 6 characters'});
    const hash = await bcrypt.hash(password, 10);
    await db.run('UPDATE users SET password=? WHERE id=?', [hash, id]);
    res.json({ok:true});
  } catch(e) {
    res.status(400).json({error: e.message});
  }
});

// Export report
app.get('/api/export', requireAuth, async (req, res) => {
  const sales = await db.all('SELECT * FROM sales ORDER BY date');
  const expenses = await db.all('SELECT * FROM expenses ORDER BY date');
  const capital = await db.all('SELECT * FROM capital ORDER BY date');
  const debts = await db.all('SELECT * FROM debts ORDER BY date');
  const credits = await db.all('SELECT * FROM credits ORDER BY date');

  const rows = [];
  sales.forEach(s => rows.push(["Sale", s.date, s.quantity, s.price, '', '', '', s.note, 'TSH']));
  expenses.forEach(e => rows.push(["Expense", e.date, '', '', e.amount, e.category, '', e.note, 'TSH']));
  capital.forEach(c => rows.push(["Capital", c.date, '', '', c.amount, '', '', c.note, 'TSH']));
  debts.forEach(d => rows.push(["Debt", d.date, '', '', d.amount, '', d.creditor, d.note, 'TSH']));
  credits.forEach(c => rows.push(["Credit", c.date, '', '', c.amount, '', '', c.customer + (c.note ? ' - ' + c.note : ''), 'TSH']));

  const header = ['Type','Date','Quantity','Price','Amount','Category','Creditor/Customer','Note','Currency'];
  const csv = [header.join(','), ...rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(','))].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="brick-report.csv"');
  res.send(csv);
});

// Summary
app.get('/api/summary', requireAuth, async (req, res) => {
  const sales = await db.get('SELECT IFNULL(SUM(quantity*price),0) as totalSales FROM sales');
  const expenses = await db.get('SELECT IFNULL(SUM(amount),0) as totalExpenses FROM expenses');
  const capital = await db.get('SELECT IFNULL(SUM(amount),0) as totalCapital FROM capital');
  const debts = await db.get('SELECT IFNULL(SUM(amount),0) as totalDebts FROM debts');
  const credits = await db.get('SELECT IFNULL(SUM(amount),0) as totalCredits FROM credits');
  res.json({totalSales: sales.totalSales, totalExpenses: expenses.totalExpenses, totalCapital: capital.totalCapital, totalDebts: debts.totalDebts, totalCredits: credits.totalCredits});
});

// Summary with date range
app.get('/api/summary-range', requireAuth, async (req, res) => {
  const {fromDate, toDate} = req.query;
  let salesWhere = '1=1';
  let expensesWhere = '1=1';
  const params = [];
  
  if(fromDate && toDate){
    salesWhere = 'date BETWEEN ? AND ?';
    expensesWhere = 'date BETWEEN ? AND ?';
    params.push(fromDate, toDate);
  }
  
  const sales = await db.get(`SELECT IFNULL(SUM(quantity*price),0) as totalSales FROM sales WHERE ${salesWhere}`, params);
  const expenses = await db.get(`SELECT IFNULL(SUM(amount),0) as totalExpenses FROM expenses WHERE ${expensesWhere}`, params);
  const dailySales = await db.all(`SELECT date, SUM(quantity*price) as amount FROM sales WHERE ${salesWhere} GROUP BY date ORDER BY date`, params);
  const dailyExpenses = await db.all(`SELECT date, SUM(amount) as amount FROM expenses WHERE ${expensesWhere} GROUP BY date ORDER BY date`, params);
  
  res.json({totalSales: sales.totalSales, totalExpenses: expenses.totalExpenses, dailySales, dailyExpenses, profit: sales.totalSales - expenses.totalExpenses});
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server listening on port', PORT));
