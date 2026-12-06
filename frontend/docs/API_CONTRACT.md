# API contract
Base `/api/v1`, JSON envelope `{data: ..., message?: string}`.
- POST `/auth/login`; GET `/auth/me`
- GET `/dashboard/summary`
- GET `/transactions`; GET `/transactions/:id`
- GET `/alerts`; PATCH `/alerts/:id`
- GET/POST `/cases`; PATCH `/cases/:id`
- GET `/entities`; GET `/entities/:id`
- GET/POST `/rules`; PATCH/DELETE `/rules/:id`
- POST `/reports`; GET `/audit`

Enforce authentication, RBAC, tenant scoping, server-side validation, rate limits and audit events in Node.js. Client-side permissions are not security controls.
