# ⬡ CyberArena — Full-Stack Cybersecurity Learning Platform

> Node.js · Express · MongoDB Atlas · JWT · bcrypt · Chart.js

---

## 📁 Folder Structure

```
CyberArena/
├── client/                     ← Static frontend (HTML/CSS/JS)
│   ├── index.html              ← Landing page
│   ├── login.html              ← Login page
│   ├── signup.html             ← Registration page
│   ├── dashboard.html          ← Full SPA dashboard (all games + threat feed)
│   └── style.css               ← Shared stylesheet
│
├── server/                     ← Express backend
│   ├── server.js               ← Main server entry point
│   ├── models/
│   │   ├── User.js             ← User schema (name, email, hashed password, XP)
│   │   └── GameResult.js       ← Game result schema (userId, gameName, score, date)
│   ├── routes/
│   │   ├── auth.js             ← POST /api/auth/signup  POST /api/auth/login
│   │   ├── games.js            ← POST /api/games/score  GET /api/games/history
│   │   ├── users.js            ← GET /api/users/me  GET /api/users/leaderboard
│   │   └── threats.js          ← GET /api/threats (OpenPhish + fallback)
│   └── middleware/
│       └── auth.js             ← JWT verification middleware
│
├── .env                        ← Environment variables (never commit this!)
├── .gitignore
├── package.json
└── README.md
```

---

## 🚀 Quick Start

### Step 1 — Install Dependencies

```bash
cd CyberArena
npm install
```

### Step 2 — Set Up MongoDB Atlas (Free)

1. Go to https://www.mongodb.com/cloud/atlas and create a **free account**
2. Create a **free M0 cluster** (any region)
3. Under **Database Access**: create a user with a username and password
4. Under **Network Access**: click **Add IP Address** → **Allow Access from Anywhere** (0.0.0.0/0)
5. Under your cluster, click **Connect** → **Connect your application** → copy the connection string

It looks like:
```
mongodb+srv://myuser:mypassword@cluster0.xxxxx.mongodb.net/
```

### Step 3 — Configure Environment Variables

Edit the `.env` file:

```env
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASS@YOUR_CLUSTER.mongodb.net/cyberarena?retryWrites=true&w=majority
JWT_SECRET=replace_this_with_a_long_random_string_at_least_32_chars
JWT_EXPIRES_IN=7d
PORT=5000
CLIENT_URL=http://localhost:5000
```

> ⚠️ Never commit `.env` to Git. It's already in `.gitignore`.

### Step 4 — Start the Server

```bash
# Production
npm start

# Development (auto-restarts on file changes)
npm run dev
```

### Step 5 — Open in Browser

```
http://localhost:5000
```

---

## 🔐 Authentication Flow

```
[Signup]  → POST /api/auth/signup → bcrypt hashes password → saved to MongoDB → returns JWT
[Login]   → POST /api/auth/login  → bcrypt compares hash  → returns JWT
[Protected routes] → Include header: Authorization: Bearer <token>
[Middleware] auth.js verifies JWT, attaches req.user
```

---

## 📡 API Endpoints

### Auth (Public)
| Method | Endpoint | Body | Response |
|--------|----------|------|----------|
| POST | /api/auth/signup | `{name, email, password}` | `{token, user}` |
| POST | /api/auth/login  | `{email, password}` | `{token, user}` |

### Games (Requires JWT)
| Method | Endpoint | Body | Response |
|--------|----------|------|----------|
| POST | /api/games/score | `{gameName, score}` | Saves result, updates user totals |
| GET  | /api/games/history | — | Last 20 game results for current user |

### Users
| Method | Endpoint | Auth | Response |
|--------|----------|------|----------|
| GET | /api/users/me | Required | Current user profile |
| GET | /api/users/leaderboard | Public | Top 10 users by score |

### Threats (Public)
| Method | Endpoint | Response |
|--------|----------|----------|
| GET | /api/threats | Phishing URLs + stats (OpenPhish or mock fallback) |

---

## 🎮 Games Included

| Game | Skill | Save to DB |
|------|-------|------------|
| 🎣 Phishing Detector | Click suspicious email elements before time runs out | ✅ |
| 🔐 Password Builder | Build high-entropy passwords with real scoring | ✅ |
| 🛡 Network Defense | Block waves of attacks with correct countermeasures | ✅ |
| 🧠 SE Decision Game | 4 social engineering scenarios — every choice matters | ✅ |

---

## 🗄️ MongoDB Schemas

### User
```js
{
  name:        String (required, min 2)
  email:       String (required, unique, lowercase)
  password:    String (bcrypt hashed, not returned in queries)
  totalScore:  Number (auto-incremented on each game)
  gamesPlayed: Number (auto-incremented on each game)
  createdAt:   Date
}
```

### GameResult
```js
{
  userId:    ObjectId (ref: User)
  gameName:  String (enum: phishing | password | network | soceng)
  score:     Number
  date:      Date
}
```

---

## 🔒 Security Features

- ✅ **bcryptjs** — passwords hashed with salt rounds = 10
- ✅ **JWT** — stateless auth, 7-day expiry
- ✅ **Password not returned** — `select: false` on schema
- ✅ **Input validation** — express-validator on all routes
- ✅ **Duplicate email prevention** — both schema-level (unique) and route-level check
- ✅ **CORS** — configured for your CLIENT_URL only
- ✅ **No plain-text storage** — ever

---

## 🛠️ Troubleshooting

**"MongoDB connection failed"**
- Check your MONGODB_URI in `.env`
- Make sure Network Access in Atlas allows 0.0.0.0/0
- Ensure username/password are URL-encoded (e.g., `@` → `%40`)

**"Not authorized — no token provided"**
- User session expired — log in again
- Token not stored properly in localStorage

**OpenPhish feed returns empty**
- This is expected in sandboxed environments — mock fallback data is used automatically

---

## 📦 Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js |
| Framework | Express 4 |
| Database | MongoDB Atlas + Mongoose 8 |
| Auth | JWT + bcryptjs |
| Validation | express-validator |
| HTTP client | axios (threat feed) |
| Frontend | Vanilla HTML/CSS/JS (no build step needed) |
| Charts | Chart.js 4 (CDN) |
| Fonts | Orbitron, Exo 2, Share Tech Mono (Google Fonts) |

---

## 🌐 Deployment (Optional)

### Deploy to Railway (free)
1. Push to GitHub
2. Connect repo to [railway.app](https://railway.app)
3. Add environment variables in Railway dashboard
4. Deploy — Railway auto-detects Node.js

### Deploy to Render (free)
1. Push to GitHub  
2. Create Web Service on [render.com](https://render.com)
3. Build command: `npm install`
4. Start command: `npm start`
5. Add env vars in Render dashboard

> Remember to update `CLIENT_URL` in `.env` to your production URL.
