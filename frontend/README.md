# FinCrime AI — Advanced Frontend
React 18 + TypeScript + Vite financial crime intelligence workspace.

## Run
```bash
npm install
cp .env.example .env
npm run dev
```
Open http://localhost:5173

## Demo login
Email: `analyst@fincrime.local`
Password: `Demo@12345`

## Included workflows
Dashboard, transaction search/filter/sort/pagination/CSV export, alert triage/assignment/status/detail, case creation/status/checklist, entity profiles, selectable relationship graph, detection rule create/toggle/delete, report exports, audit filters, local settings and demo login.

Synthetic sample records are for demonstration only. Set `VITE_DEMO_MODE=false` and configure `VITE_API_BASE_URL` to connect the Node.js API. Backend auth, RBAC, validation, tenant isolation and audit logging are mandatory for production.
