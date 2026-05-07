---
title: Ethara SaaS
emoji: 🚀
colorFrom: indigo
colorTo: blue
sdk: docker
pinned: false
---

# 🚀 Ethara - Modern Project Management Platform

Ethara is a production-ready, full-stack project management system built with a focus on speed, security, and a premium developer experience. It features a robust FastAPI backend and a sleek, glassmorphic vanilla JavaScript frontend.

**Live Demo:** [https://ethara-production.up.railway.app/](https://ethara-production.up.railway.app/) *(Placeholder)*

---

## ✨ Features

- **Robust Authentication**: JWT-based auth with secure password hashing (Bcrypt).
- **Project Workspaces**: Create, manage, and archive projects with real-time progress tracking.
- **Task Management**: Granular task control with status, priority, and member assignment.
- **Role-Based Access (RBAC)**: Detailed permissions for Platform Admins, Project Admins, and Members.
- **Advanced Dashboard**: Global stats, personalized task feeds, and productivity analytics.
- **Responsive Design**: Bold, dark-themed UI that scales from desktop to mobile.

---

## 🛠️ Tech Stack

- **Backend**: FastAPI (Python 3.11), SQLAlchemy (ORM), Alembic (Migrations), Pydantic v2.
- **Database**: PostgreSQL.
- **Frontend**: Vanilla JavaScript (ES6+), Modern CSS (Flexbox/Grid), Google Fonts (Syne & DM Sans).
- **Deployment**: Railway (Single Service - Dockerized).

---

## 🚀 Local Development

### 1. Prerequisites
- Python 3.11+
- PostgreSQL (Local or Remote)

### 2. Setup
```bash
# Clone the repository
git clone https://github.com/yourusername/ethara.git
cd ethara

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r backend/requirements.txt
```

### 3. Environment Variables
Create a `.env` file in the `backend/` directory:
| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost/ethara` |
| `SECRET_KEY` | JWT signing key | `your-secret-hex` |
| `ALGORITHM` | Hashing algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token duration | `1440` |

### 4. Run Migrations & Start
```bash
cd backend
alembic upgrade head
uvicorn main:app --reload
```
The app will be available at `http://localhost:8000`.

---

## 📋 API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/auth/register` | No | Create new user account |
| POST | `/api/v1/auth/login` | No | Get JWT access token |
| GET | `/api/v1/dashboard/stats` | Yes | Personal dashboard analytics |
| GET | `/api/v1/projects/` | Yes | List user's projects |
| POST | `/api/v1/projects/` | Yes | Create a new project |
| POST | `/api/v1/projects/{id}/tasks` | Yes | Create a task in project |
| GET | `/api/v1/admin/stats` | Admin | Global platform statistics |
| PATCH | `/api/v1/admin/users/{id}/role`| Admin | Update user permissions |

---

## 🚢 Railway Deployment

1. **Fork** this repository to your GitHub.
2. **New Project** on Railway → **Deploy from GitHub repo**.
3. **Add PostgreSQL** plugin to your project.
4. **Set Variables**: Railway automatically sets `DATABASE_URL`. Manually add `SECRET_KEY`.
5. **Deploy**: Railway will use the `Dockerfile` and `railway.toml` to build and serve the app.

---

## 🔐 Demo Credentials

- **Admin Account**: `admin@demo.com` / `Admin123!`
- **Member Account**: `member@demo.com` / `Member123!`

---

## 🏗️ Architecture

Ethara is architected as a **Single Railway Service**. 
- The FastAPI backend handles all business logic and database interactions.
- The same service serves the static frontend assets (`HTML/CSS/JS`) from the `/frontend` directory.
- SPA-style routing is handled by a catch-all route in `main.py` that defaults to `index.html`.

---

## 📸 Screenshots

*(Add your beautiful screenshots here!)*

---

Developed with ❤️ by Antigravity.
