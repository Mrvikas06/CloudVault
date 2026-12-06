# CloudVault Authentication Architecture

CloudVault uses short-lived JWT access tokens paired with rotating opaque refresh tokens stored in `httpOnly` cookies.

## Token Lifecycle

1. **Registration & Login** (`POST /api/auth/register`, `POST /api/auth/login`):
   - Validates input with shared Zod schemas (`registerSchema`, `loginSchema`).
   - Hashes passwords with `bcryptjs` (`BCRYPT_ROUNDS`, default `12`).
   - Issues a short-lived signed JWT access token (`JWT_ACCESS_TTL`, default `15m`) returned in the JSON body and held strictly in memory by the client (`useAuthStore`).
   - Generates a 48-byte random opaque refresh token, hashes it with SHA-256, stores the hash with a `familyId` in PostgreSQL (`refresh_tokens`), and sets the raw token in an `httpOnly`, `SameSite=Lax` cookie (`cv_refresh_token`, scoped to `/api/auth`).

2. **Silent Refresh & Rotation** (`POST /api/auth/refresh`):
   - Reads `cv_refresh_token` from the `httpOnly` cookie.
   - Revokes the presented token and issues a fresh access token + new refresh token in the same `familyId`.
   - **Reuse Detection**: If a previously revoked refresh token is presented again, the entire `familyId` is immediately revoked and `401 REFRESH_TOKEN_REUSED` is returned.

3. **Protected Endpoints** (`GET /api/auth/me`, etc.):
   - `requireAuth` middleware validates `Authorization: Bearer <accessToken>` and attaches `req.user`.
   - On the frontend, `apiFetch` automatically performs a single-flight `POST /api/auth/refresh` on `401` and retries the request once.

4. **Logout** (`POST /api/auth/logout`):
   - Revokes the refresh token in PostgreSQL and clears `cv_refresh_token`.

## Security Controls

- Rate limiting (`express-rate-limit`) on `/api/auth/register`, `/api/auth/login`, and `/api/auth/refresh`.
- Centralized Zod validation and consistent error envelopes (`{ error: { code, message, details? } }`).
- Helmet security headers and strict `CORS_ORIGIN` with `credentials: true`.
