# PulseFlow AI - Social Media Automation Platform

PulseFlow AI is an AI-powered social media automation dashboard built with **HTML, CSS, JavaScript, and React.js (Vite)**. It enables marketing teams and creators to generate platform-tailored copy with AI, visualize schedules on a weekly/monthly publishing calendar, manage a dynamic posts queue, and automate repetitive publishing workflows.

## Key Features

- **Dashboard Overview**: Real-time KPI summary cards (scheduled queue, published posts, AI-assisted copy ratio, active automations), upcoming post feed, and multi-channel distribution bars.
- **AI Copy Generation Studio**:
  - Target platform selector (LinkedIn, X/Twitter, Instagram, Facebook) with automatic character-limit enforcement.
  - Brand tone and target audience controls, plus hashtag and CTA toggles.
  - Generates 3 copy variants per request with live character counters, one-click clipboard copy, Save Draft, and direct Schedule Post actions.
  - Supports **Live OpenAI-compatible API mode** via `.env` and an offline-ready **Demo AI Engine** fallback so the app works immediately without API keys.
- **Visual Weekly & Monthly Publishing Calendar**:
  - Instant toggle between **Monthly Grid** and **Weekly Column** views.
  - Color-coded platform badges, click-to-schedule on any date, click-to-edit on any post, and **HTML5 drag-and-drop rescheduling** across dates.
- **Scheduled Posts Queue Management**:
  - Live search across titles and post copy, status filters (`Scheduled`, `Draft`, `Published`, `Failed`), platform filter, and chronological sorting.
  - Row actions for **Edit**, **Publish Now**, **Clone**, **Delete**, and one-click **CSV Export**.
- **Automation Workflows**:
  - Toggleable rules (Smart Best-Time Slot Picker, Auto-Hashtag Enrichment, Evergreen Queue Recycler, Cross-Platform Repurposing) with run counters and manual trigger support.
- **Responsive UI & Theme Persistence**:
  - Light/Dark mode toggle, mobile drawer navigation, toast notifications, and automatic `localStorage` persistence.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, JavaScript (ES2022+), Semantic HTML5 |
| Styling | Modular CSS3 with CSS Custom Properties (Light & Dark Themes) |
| Build Tool | Vite 5 (`@vitejs/plugin-react`) |
| AI & API Layer | Fetch API with `AbortController` timeouts, OpenAI-compatible Chat Completions endpoint, local Demo fallback |
| State & Storage | React Hooks (`useState`, `useEffect`, `useMemo`) + custom `useLocalStorage` hook |

## Project Structure

```text
pulseflow-ai-social-automation/
├── index.html
├── package.json
├── vite.config.js
├── .env.example
├── README.md
├── LICENSE
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_INTEGRATION.md
│   └── INTERNSHIP_PROJECT_REPORT.md
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── styles/
    │   ├── variables.css
    │   ├── global.css
    │   └── components.css
    ├── data/
    │   └── seedData.js
    ├── hooks/
    │   └── useLocalStorage.js
    ├── services/
    │   ├── apiClient.js
    │   └── aiService.js
    ├── utils/
    │   ├── dateUtils.js
    │   └── exportUtils.js
    └── components/
        ├── Icons.jsx
        ├── Sidebar.jsx
        ├── Header.jsx
        ├── DashboardOverview.jsx
        ├── AiCopyGenerator.jsx
        ├── PublishingCalendar.jsx
        ├── QueueManager.jsx
        ├── AutomationPanel.jsx
        ├── PostModal.jsx
        └── Toast.jsx
```

## Getting Started

### Prerequisites

- **Node.js** v18+ and **npm** v9+

### Installation & Local Run

```bash
# 1. Extract the project archive and enter the folder
cd pulseflow-ai-social-automation

# 2. Install dependencies
npm install

# 3. (Optional) Configure environment variables for Live AI API mode
cp .env.example .env

# 4. Start the development server
npm run dev
```

Open the local URL printed by Vite (default: `http://localhost:5173`).

### Production Build

```bash
npm run build
npm run preview
```

## Documentation Index

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — Component hierarchy, state architecture, drag-and-drop scheduling flow, and CSS design system.
- **[docs/API_INTEGRATION.md](docs/API_INTEGRATION.md)** — AI service contract, switching between Demo and Live API modes, request/response schemas, and security notes.
- **[docs/INTERNSHIP_PROJECT_REPORT.md](docs/INTERNSHIP_PROJECT_REPORT.md)** — Structured internship submission report covering problem statement, objectives, role deliverables, implementation details, and QA checklist.
