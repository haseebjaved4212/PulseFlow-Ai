# System Architecture — PulseFlow AI

## 1. High-Level Overview

PulseFlow AI follows a modular, component-driven Single Page Application (SPA) architecture built with React 18 and Vite. Application state is centralized in `src/App.jsx` and persisted automatically to browser `localStorage` via the custom `useLocalStorage` hook, while external HTTP communication is encapsulated inside `src/services/`.

## 2. Component Hierarchy

```text
App (state: activeTab, theme, posts, rules, modalOpen, editingPost, toastMsg)
├── Sidebar (navigation tabs, live queue badges, AI engine status)
├── Header (mobile drawer trigger, page title, theme toggle, New Post CTA)
├── Main Content Area (switches by activeTab)
│   ├── DashboardOverview (KPI cards, upcoming schedule, channel bars, quick actions)
│   ├── AiCopyGenerator (brief form, platform/tone selectors, 3-variant output cards)
│   ├── PublishingCalendar (Weekly/Monthly toggle, date grid, HTML5 drag-and-drop)
│   ├── QueueManager (search, status/platform filters, sort, CRUD actions, CSV export)
│   └── AutomationPanel (workflow cards, toggle switches, manual run trigger)
├── PostModal (create/edit dialog with live platform character-limit validation)
└── Toast (accessible status notification banner)
```

## 3. Data Models

### Post Object

```json
{
  "id": "post-101",
  "title": "Product Launch Teaser",
  "platform": "linkedin",
  "status": "scheduled",
  "scheduledAt": "2026-12-06T09:30",
  "content": "Post body text with hashtags...",
  "hashtags": ["#MarketingAutomation", "#AIWorkflows"],
  "aiGenerated": true
}
```

- `platform`: `"linkedin" | "x" | "instagram" | "facebook"`
- `status`: `"scheduled" | "draft" | "published" | "failed"`
- `scheduledAt`: ISO local datetime string (`YYYY-MM-DDTHH:mm`) compatible with `<input type="datetime-local">`.

### Automation Rule Object

```json
{
  "id": "rule-1",
  "name": "Smart Best-Time Slot Picker",
  "description": "Automatically suggests peak engagement windows per platform.",
  "trigger": "On new post schedule",
  "action": "Assign platform peak hour",
  "enabled": true,
  "runs": 42
}
```

## 4. Key Interaction Flows

1. **AI-to-Schedule Pipeline**:
   - User submits a brief in `AiCopyGenerator`.
   - `generateSocialCopy()` returns 3 tailored variants.
   - Clicking **Schedule Post** triggers `handleScheduleFromAi()` in `App.jsx`, which checks whether the `Smart Best-Time Slot Picker` rule is enabled, assigns the platform's recommended time slot, and opens `PostModal` pre-populated with the AI copy.
2. **Drag-and-Drop Calendar Rescheduling**:
   - Each post card in `PublishingCalendar` sets `draggable` and writes its `post.id` to `e.dataTransfer`.
   - Dropping onto any date cell in Monthly or Weekly view invokes `onReschedulePost(postId, newDateKey)`, preserving the original publish time while updating the date portion of `scheduledAt`.
3. **Dynamic Queue Filtering & CSV Export**:
   - `QueueManager` derives `filteredPosts` inside `useMemo` from search query, status filter, platform filter, and sort order.
   - `exportPostsToCSV()` RFC-4180 escapes fields and triggers a client-side CSV download.

## 5. Styling Architecture

- `src/styles/variables.css`: Semantic CSS custom properties for colors, surfaces, borders, shadows, and `[data-theme="dark"]` overrides.
- `src/styles/global.css`: Box-sizing reset, typography defaults, and responsive shell breakpoints (`@media (max-width: 960px)` collapses the fixed sidebar into a slide-over drawer).
- `src/styles/components.css`: Scoped utility and component classes for cards, forms, calendar grids, tables, modals, switches, and toast notifications.
