# Commons Connect

A React + Vite + OpenLayers web application for field-level Natural Resource Management (NRM) and watershed planning under CORE Stack.

---

## Prerequisites

Choose either **npm** (with Node.js) or **Bun** to install dependencies and run the project. Both `package-lock.json` and `bun.lock` are maintained in this repository.

- **Using npm:** [Node.js](https://nodejs.org/) `v18+` (LTS recommended) and `npm`
- **Using Bun:** [Bun](https://bun.sh/) `v1.0+`

---

## 1. Clone the Repository

```bash
git clone https://github.com/core-stack-org/Commons-Connect.git
cd Commons-Connect
```

---

## 2. Configure Environment Variables

Copy the example environment file to create your local `.env`:

```bash
cp .env.example .env
```

Update `.env` with your backend, GeoServer, and ODK URLs:

```env
# Core backend & geospatial services (include trailing slashes)
VITE_GEOSERVER_URL="https://your-geoserver-host/geoserver/"
VITE_API_URL="https://your-api-host/api/"

# Local development authentication helpers
VITE_NODE_ENV="development"
# Optional: automatically enable mock auth in dev
# VITE_USE_MOCK_AUTH="true"

# ODK form URLs (required when submitting resource/planning forms)
VITE_ODK_ADD_SETTLEMENT=""
VITE_ODK_ADD_WELL=""
VITE_ODK_ADD_WATERSTRUCTURE=""
VITE_ODK_CROP_GRID=""
VITE_ODK_GROUNDWATER_BUILD_RECHARGE=""
VITE_ODK_GROUNDWATER_PROVIDE_MAINTAIN=""
VITE_ODK_GROUNDWATER_PROVIDE_FEEDBACK=""
VITE_ODK_SURFACEWATER_BODIES=""
VITE_ODK_SURFACEWATER_BODIES_MAINTAIN=""
VITE_ODK_SURFACEWATER_BODIES_FEEDBACK=""
VITE_ODK_AGRICULTURE_WORK=""
VITE_ODK_AGRICULTURE_MAINTAIN=""
VITE_ODK_AGRICULTURE_FEEDBACK=""
VITE_ODK_ADD_LIVELIHOOD=""
```

> **Note:** Make sure `VITE_GEOSERVER_URL` and `VITE_API_URL` end with a trailing `/` because endpoints (such as `wms`, `projects/...`, and `generate_dpr/`) are appended directly to them.

---

## 3. Install Dependencies & Run Locally

### Option A: Using npm

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Start the development server**

   ```bash
   npm run dev
   ```

3. **Build for production**

   ```bash
   npm run build
   ```

4. **Preview the production build locally**

   ```bash
   npm run preview
   ```

5. **Run ESLint**

   ```bash
   npm run lint
   ```

---

### Option B: Using Bun

1. **Install dependencies**

   ```bash
   bun install
   ```

2. **Start the development server**

   ```bash
   bun run dev
   ```

3. **Build for production**

   ```bash
   bun run build
   ```

4. **Preview the production build locally**

   ```bash
   bun run preview
   ```

5. **Run ESLint**

   ```bash
   bun run lint
   ```

---

## 4. Open the Application in Your Browser

By default, Vite serves the app on `http://localhost:5173` (and on your local network IP because `server.host: true` is enabled in `vite.config.js`).

1. **Navigate to the `/maps` route** with location query parameters:

   ```text
   http://localhost:5173/maps?dist_name=<district_name>&block_name=<block_name>&block_id=<block_id>&language=en
   ```

   - `dist_name`: District name
   - `block_name`: Block / tehsil name
   - `block_id`: Block / tehsil ID (used when loading plans)
   - `language` *(optional)*: `en` (English) or `hi` (Hindi)

2. **Authenticate in Development Mode**
   - With `VITE_NODE_ENV="development"` set in `.env`, a **Dev Auth** button appears in the top-right corner of the screen.
   - Click **Dev Auth** and either click **Use Mock Auth Data** for quick UI testing, or paste a valid auth JSON response and click **Set Auth Data**.

---

## Quick Command Reference

| Action | npm | Bun |
| :--- | :--- | :--- |
| Install dependencies | `npm install` | `bun install` |
| Start dev server (HMR) | `npm run dev` | `bun run dev` |
| Build for production | `npm run build` | `bun run build` |
| Preview production build | `npm run preview` | `bun run preview` |
| Lint codebase | `npm run lint` | `bun run lint` |

---

## Tech Stack

- **Framework:** React 18 + Vite 6
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **Mapping:** OpenLayers (`ol`, `ol-ext`)
- **State Management:** Zustand
- **Charts & Sheets:** Chart.js (`react-chartjs-2`), `react-spring-bottom-sheet`
- **Internationalization:** `i18next` / `react-i18next` (English & Hindi)
