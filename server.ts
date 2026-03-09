import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("database.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT,
    full_name TEXT,
    plan TEXT DEFAULT 'free',
    generations_today INTEGER DEFAULT 0,
    last_generation_date TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS searches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    theme TEXT,
    language TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS newsletters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    content TEXT,
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // API Routes
  app.post("/api/auth/register", (req, res) => {
    const { email, password, fullName } = req.body;
    console.log("Registering user:", email);
    try {
      const stmt = db.prepare("INSERT INTO users (email, password, full_name) VALUES (?, ?, ?)");
      const info = stmt.run(email, password, fullName);
      const newUser = { id: info.lastInsertRowid, email, full_name: fullName, plan: 'free' };
      console.log("User registered successfully:", newUser.id);
      res.json(newUser);
    } catch (e: any) {
      console.error("Registration error:", e.message);
      res.status(400).json({ error: "Email already exists or invalid data" });
    }
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    console.log("Login attempt:", email);
    const user = db.prepare("SELECT * FROM users WHERE email = ? AND password = ?").get(email, password);
    if (user) {
      console.log("Login successful:", user.id);
      res.json(user);
    } else {
      console.log("Login failed: Invalid credentials");
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  app.post("/api/user/track-search", (req, res) => {
    const { userId, theme, language } = req.body;
    if (!userId) return res.status(400).json({ error: "User ID required" });
    
    db.prepare("INSERT INTO searches (user_id, theme, language) VALUES (?, ?, ?)").run(userId, theme, language);
    
    // Update generation count
    const today = new Date().toISOString().split('T')[0];
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    
    let generationsToday = user.last_generation_date === today ? user.generations_today + 1 : 1;
    db.prepare("UPDATE users SET generations_today = ?, last_generation_date = ? WHERE id = ?")
      .run(generationsToday, today, userId);
      
    res.json({ success: true, generationsToday });
  });

  app.post("/api/user/upgrade", (req, res) => {
    const { userId } = req.body;
    db.prepare("UPDATE users SET plan = 'pro' WHERE id = ?").run(userId);
    res.json({ success: true, plan: 'pro' });
  });

  app.get("/api/admin/users", (req, res) => {
    const users = db.prepare(`
      SELECT u.*, 
      (SELECT COUNT(*) FROM searches WHERE user_id = u.id) as total_searches,
      (SELECT theme FROM searches WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1) as last_search
      FROM users u
    `).all();
    res.json(users);
  });

  // Newsletter generation logic (mock)
  app.get("/api/user/:id/newsletter", (req, res) => {
    const userId = req.params.id;
    const lastSearches = db.prepare("SELECT theme FROM searches WHERE user_id = ? ORDER BY created_at DESC LIMIT 5").all(userId);
    const themes = lastSearches.map(s => s.theme).join(", ");
    
    const newsletterContent = `Based on your recent interests in ${themes || 'STEM education'}, here is your weekly update...`;
    res.json({ content: newsletterContent });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
