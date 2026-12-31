
# Ticketing API — Backend

NestJS backend application for the Ticketing API.

## Requirements

- Node.js
- npm
- MongoDB (local or Docker)

## Setup

Install dependencies:

```bash
npm install
```

Create your environment file:

```powershell
Copy-Item .env.example .env
```

Configure the MongoDB URI, JWT secret, port, and allowed CORS origins in `.env`.

## Run

Start MongoDB with Docker Compose from this directory:

```bash
docker compose up -d
```

Start the API in development mode:

```bash
npm run start:dev
```

The default API address is:

`http://localhost:3000`

## Available Scripts

| Script | Description |
|---|---|
| `npm run start:dev` | Start in watch mode |
| `npm run build` | Compile the application |
| `npm run start:prod` | Run the compiled application |
| `npm run lint` | Run Oxlint |
| `npm test -- --runInBand` | Run unit tests |
| `npm run test:e2e -- --runInBand` | Run end-to-end tests |
| `npm run test:cov` | Run tests with coverage |
| `npm run seed` | Build and seed sample data |

## HTTP Requests

The REST Client collection is available at:

`requests/ticketing-api.http`

Use it to test registration, login, protected event operations, reservation ownership, and authorization failures.

## Documentation

See the repository root `README.md` for the complete setup and security overview.

Detailed API contract:

`../docs/api.md`

Architecture and diagrams:

`../docs/architecture.md`
