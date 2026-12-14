# Death Reports API v1

The API is served by authenticated Next.js Route Handlers at
`http://localhost:3000/api/v1`. Report and user endpoints require a valid
Better Auth session cookie. The cookie is created by the Better Auth routes at
`/api/auth/[...all]`; callers must not treat a client-supplied role or owner ID
as authoritative.

The old Express report routers remain in the source tree for isolated backend
tests, but are no longer mounted by `backend/server.js`. Do not expose or mount
them without implementing equivalent session, role, owner, and territory
checks. The public `/unduh` pages are a separate status-only interface and do
not return full report records.

## Endpoints

| Method | Path | Authorization |
| --- | --- | --- |
| GET | `/api/v1/reports` | `PENGGUNA`: own reports; `RTRW`: assigned territory; `ADMIN`: all |
| POST | `/api/v1/reports` | `PENGGUNA` only; owner is assigned from the session |
| GET | `/api/v1/reports/{registrationNumber}` | Own, assigned territory, or `ADMIN` |
| PATCH | `/api/v1/reports/{registrationNumber}` | `RTRW` verifies in assigned territory; `ADMIN` issues eligible reports |
| DELETE | `/api/v1/reports/{registrationNumber}` | `PENGGUNA`: own; `ADMIN`: any |
| GET | `/api/v1/reports/{registrationNumber}/reporter-profile` | Own, assigned territory, or `ADMIN` |
| GET | `/api/v1/pengguna` | `ADMIN` only; returns a minimal user DTO |

`PUT` is not implemented. Request/response schemas are in
[openapi.yaml](./api/openapi.yaml), the canonical API contract.

## Authorization and errors

- Missing session: 401 Problem Details.
- Authenticated role without the requested permission: 403 Problem Details.
- Record outside the caller's ownership/territory: 404, to avoid revealing
  whether it exists.
- Validation errors use `application/problem+json`; rejected values are not
  copied into the response.
- Public report creation accepts no trusted `pemilikId` or `role` from the
  request. The session user ID is used as the owner.

## Data handling

Report APIs return data only after authentication and scope filtering. NIK
values are encrypted before persistence and decrypted for authorized callers.
The anonymous `/unduh` status page uses a separate Prisma query that selects
only registration number, status, and submission date.

## Verification

Run the application tests from `surkem`:

```powershell
npm run test:run
```

Run backend tests from `surkem/backend`:

```powershell
npm test
```

The Vitest API tests use the isolated `produk_test` database. Do not copy
secrets or session cookies into reports or documentation.
