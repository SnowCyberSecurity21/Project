# SafeTalk DRP — Admin Panel

**Security operations dashboard for GDG: Build with AI Hackathon Digital Risk Protection platform.**

The admin panel provides a real-time interface for the bank's cybersecurity team to monitor incoming threats from the SafeTalk mobile SDK, trigger AI-powered analysis via Google Gemini, manage scanner pipelines, review phishing website screenshots, and generate Central Bank incident reports.

## Tech Stack

- **Framework:** React 19 + TypeScript 5.7
- **Build Tool:** Vite 6.3
- **Styling:** Tailwind CSS 4.2
- **State Management:** Zustand 5 (auth), TanStack React Query 5 (server state)
- **Data Tables:** TanStack React Table 8
- **Charts:** Recharts 3
- **Icons:** Lucide React
- **HTTP Client:** Axios with JWT interceptor and automatic token refresh

## Prerequisites

- Node.js 18+ and npm
- Backend API running on `http://localhost:8000` (see [backend README](https://github.com/hackathon-safe-talk/backend))

## Setup

1. **Clone the repository:**

```bash
git clone https://github.com/hackathon-safe-talk/admin_panel.git
cd admin_panel
```

2. **Install dependencies:**

```bash
npm install
```

3. **Create the environment file:**

```bash
cp .env.example .env
```

Default `.env`:

```env
VITE_API_URL=/api/v1
```

4. **Start the development server:**

```bash
npm run dev
```

The app will be available at **http://localhost:5173**.

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with HMR |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build locally |

## API Proxy

In development, Vite proxies all `/api` requests to `http://localhost:8000` (the backend). This is configured in `vite.config.ts` — no CORS issues during local development.

## Pages

| Page | Path | Description |
|------|------|-------------|
| Login | `/login` | Admin authentication |
| Dashboard | `/` | KPI tiles, risk donut chart, scanner health, threat feed |
| Threats | `/threats` | Threat list with severity board, filters, multi-select actions |
| Threat Detail | `/threats/:id` | Full threat view, AI analysis panel, screenshot, timeline |
| Scanners | `/scanners` | Scanner pipeline cards, telemetry, live feed |
| Devices | `/devices` | Fleet telemetry, version distribution |
| Brand Assets | `/brand-assets` | Monitored brand assets with match counts |
| Domains | `/domains` | Discovered domains with detail rail |
| Audit Log | `/audit` | Activity timeline with actor distribution |

## Project Structure

```
admin_panel/
├── src/
│   ├── main.tsx              # React entry point
│   ├── App.tsx               # Root component with routing
│   ├── api/                  # Axios client, API modules
│   │   ├── client.ts         # Axios instance with JWT interceptor
│   │   ├── auth.ts           # Login, refresh, logout
│   │   ├── threats.ts        # Threat CRUD
│   │   ├── dashboard.ts      # Dashboard stats & trends
│   │   ├── ai.ts             # AI analysis triggers
│   │   ├── devices.ts        # Device management
│   │   └── audit.ts          # Audit log queries
│   ├── stores/
│   │   └── authStore.ts      # Zustand auth state (JWT tokens, user)
│   ├── hooks/                # React Query hooks
│   ├── pages/                # Page components
│   ├── components/
│   │   ├── common/           # LoadingSpinner, Skeleton, EmptyState, ErrorState
│   │   ├── threats/          # StatusBadge, RiskBadge, TagPill, ThreatFilters
│   │   └── dashboard/        # ThreatTrendChart, SourceBreakdown, TopSenders
│   ├── lib/
│   │   ├── constants.ts      # App constants
│   │   └── utils.ts          # Utility functions
│   └── assets/               # Images and icons
├── public/                   # Static assets
├── index.html
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

## Default Login

Use the backend's seeded admin account:

| Email | Password |
|-------|----------|
| admin@sqb.uz | SafeTalk2026! |

## Team

| Name | Role |
|------|------|
| **Sukhrob Tokhirov** | Backend Developer & Group Leader |
| **Makhmedov Asilkhan** | Data Analyst |
| **Anorov Rasulberdi** | Cyber Security & Developer |
| **Sevinch Abdivaitova** | Communications Manager |

## License

This project was built for the GDG: Build with AI Hackathon 2026.
