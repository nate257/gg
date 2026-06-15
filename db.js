const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbFile = path.join(__dirname, 'data.db');
const db = new sqlite3.Database(dbFile);

function run(sql, params = []){
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err){
      if(err) reject(err);
      else resolve(this);
    });
  });
}

function all(sql, params = []){
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if(err) reject(err);
      else resolve(rows);
    });
  });
}

function get(sql, params = []){
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if(err) reject(err);
      else resolve(row);
    });
  });
}

// Initialize tables and support migration for older schema versions
function ensureSchema(){
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT NOT NULL DEFAULT 'user'
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT,
    quantity INTEGER,
    price REAL,
    note TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT,
    amount REAL,
    category TEXT,
    note TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS capital (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT,
    amount REAL,
    note TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS debts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT,
    amount REAL,
    creditor TEXT,
    note TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS credits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT,
    amount REAL,
    customer TEXT,
    note TEXT
  )`);

  db.get(`PRAGMA table_info(users)`, [], (err, row) => {
    if(err || !row) return;
    db.all(`PRAGMA table_info(users)`, [], (err2, columns) => {
      if(err2 || !columns) return;
      const hasRole = columns.some(col => col.name === 'role');
      if(!hasRole){
        db.run(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'`, [], err3 => {
          if(err3) return;
          db.run(`UPDATE users SET role='user' WHERE role IS NULL`, []);
          db.get(`SELECT COUNT(*) as count FROM users`, [], (err4, countRow) => {
            if(err4) return;
            if(countRow && countRow.count === 1){
              db.run(`UPDATE users SET role='admin' WHERE id=(SELECT id FROM users LIMIT 1)`, []);
            }
          });
        });
      }
    });
  });
}

db.serialize(ensureSchema);

module.exports = { run, all, get };
