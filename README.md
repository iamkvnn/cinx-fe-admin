# Cinx - System Administration Panel (FE Admin)

The **Cinx FE Admin** project is the Admin Dashboard for the **Cinx** e-learning platform. It is built using **React 19**, **Vite 8**, **TypeScript**, and the modern **Tailwind CSS v4** styling framework.

---

## 🚀 Tech Stack

*   **Core**: React 19 (supporting the latest Concurrent Features & Hooks), TypeScript (Type safety).
*   **Build Tool**: Vite 8 (Ultra-fast Hot Module Replacement).
*   **Styling**: Tailwind CSS v4 (using the `@tailwindcss/vite` plugin for direct compilation), Shadcn UI, Base UI, Lucide Icons.
*   **State Management**: Zustand (lightweight and fast global state management).
*   **Data Fetching**: TanStack React Query v5 (server state management, caching, and automatic synchronization).
*   **Form & Validation**: React Hook Form combined with Zod (ensuring type safety for input validation).
*   **HTTP Client**: Axios (configured with Interceptors for automatic token refresh and attaching Authorization headers).
*   **Realtime**: `@stomp/stompjs` (WebSocket/STOMP connection for real-time notifications).
*   **Charts**: Recharts (interactive statistics and revenue/user charts on the Dashboard).

---

## 📁 Project Directory Structure

```text
src/
├── app/               # Main application configuration (App, Providers, Router)
│   ├── App.tsx
│   ├── providers.tsx  # Wraps React Query, Themes, etc.
│   └── router.tsx     # App routing using React Router v7
├── assets/            # Static assets (images, fonts, etc.)
├── components/        # Shared UI Components across the system
│   ├── common/        # System components (e.g., ProtectedRoute)
│   ├── shared/        # Shared components between pages
│   └── ui/            # Basic UI components from Shadcn (Button, Dialog, Table, etc.)
├── config/            # Environment variable configuration
├── features/          # Feature modules, one folder per admin area (`ls src/features`; routes in docs/screens.md)
├── hooks/             # Global custom React hooks
├── layouts/           # Page layouts (AdminLayout, AuthLayout)
├── lib/               # Third-party library configurations (Axios client, QueryClient)
├── services/          # API services generated from the gateway's OpenAPI documents
├── styles/            # Global styles and CSS configurations
├── types/             # TypeScript types (both auto-generated and manual)
└── utils/             # Helper utility functions
```

---

## 🔄 Automatic API Client Generation (Codegen)

This project integrates the `@iamkvnn/swagger-ts-codegen` tool to automatically generate API client functions (services) and type definitions (types) from the backend Swagger/OpenAPI documentation.

Detailed configuration can be found in [codegen.config.json](codegen.config.json); the workflow and its pitfalls are in [docs/api-codegen.md](docs/api-codegen.md). All docs are indexed in [docs/README.md](docs/README.md).

### How to synchronize/regenerate API code:
Whenever backend APIs change, run the following command to update client code:

```bash
pnpm swagger-generate
```

This command reads the OpenAPI documents the gateway serves (`services[].input` in `codegen.config.json`), so the
backend stack must be running with the gateway on `http://localhost:9090`. The services it covers are listed in that
file (`grep '"name"' codegen.config.json`); each document is at `/v3/api-docs/<service>`.

Then it generates matching clients and interfaces inside `src/services` and `src/types`.

**Shared types.** A run writes `src/types/shared.ts`, which the repository does not keep: the wrappers live in
`src/types/api.ts`. See [`docs/api-codegen.md`](docs/api-codegen.md) § Pitfalls.

---

## 🛠️ Installation & Local Development

### 1. Prerequisites
*   **Node.js**: Version `>= 20.x`
*   **Package Manager**: `pnpm` (Recommended)

### 2. Dependency Installation
Run the following command in the root directory to install all dependencies:
```bash
pnpm install
```

### 3. Environment Variable Configuration
Create or edit the `.env` file in the root directory:
```env
# Gateway URL the app calls; empty falls back to the default in src/config/env.ts
VITE_API_URL=http://localhost:9090

# Docker Settings
DOCKERHUB_USERNAME=
HOST_PORT=5173
```

### 4. Run the Project in Development Mode
```bash
pnpm dev
```
The application will run at: `http://localhost:5173`.

### 5. Build for Production
```bash
pnpm build
```
The production bundle will be generated in the `dist/` directory.

---

## 🐳 Docker Deployment

The project is preconfigured with a `Dockerfile` and `docker-compose.yml` for easy deployment.

### Run using Docker Compose:
```bash
docker compose up -d --build
```
The application will be compiled and served via Nginx inside the container, accessible on the port configured in `HOST_PORT` in `.env` (defaults to port `5173`).


