# Ticketing API

A secure REST API for managing events and ticket reservations, built with NestJS, TypeScript, MongoDB, and Mongoose.

## Technologies

- NestJS and TypeScript
- MongoDB and Mongoose
- Passport and JWT authentication
- bcrypt password hashing
- Role-based authorization (`USER`, `ADMIN`)
- DTO validation with class-validator and class-transformer
- Environment-driven CORS
- Global HTTP exception handling
- Jest and Supertest
- Docker Compose

## Project Structure

```text
ticketing-backend/
├── backend/
│   ├── src/
│   │   ├── auth/
│   │   ├── common/
│   │   ├── events/
│   │   ├── reservations/
│   │   ├── users/
│   │   ├── database/
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── requests/
│   │   └── ticketing-api.http
│   ├── test/
│   ├── docker-compose.yml
│   └── package.json
├── docs/
│   ├── api.md
│   └── architecture.md
└── README.md
```

## Prerequisites

- Node.js and npm
- MongoDB (local installation or Docker Desktop)
- Git

## Installation

Clone the repository:

```bash
git clone https://github.com/chahd-05/ticketing.git
cd ticketing
```

Install dependencies:

```bash
cd backend
npm install
```

Create the environment file:

```powershell
Copy-Item .env.example .env
```

Configure the values in `.env` before starting the API.

## Environment Variables

Example configuration:

```env
PORT=3000
MONGODBURI=mongodb://localhost:27017/ticketing
NODE_ENV=development
JWT_SECRET=replace_with_a_secure_secret
JWT_EXPIRES_IN=1d
CORS_ORIGINS=http://localhost:5000
```

| Variable | Description |
|---|---|
| `PORT` | API server port |
| `MONGODBURI` | MongoDB connection URI |
| `NODE_ENV` | Application environment |
| `JWT_SECRET` | Secret used to sign and verify JWTs |
| `JWT_EXPIRES_IN` | JWT expiration duration |
| `CORS_ORIGINS` | Comma-separated list of allowed browser origins |

### CORS

`CORS_ORIGINS` contains the origins allowed to access the API through browser CORS requests.

Multiple origins can be separated by commas:

```env
CORS_ORIGINS=http://localhost:5000,http://localhost:4200
```

Only configured origins are allowed. Add a trusted origin to the environment variable and restart the API when the frontend origin changes.

## Run the Application

From the `backend/` directory, start MongoDB:

```bash
docker compose up -d
```

Start the API in development mode:

```bash
npm run start:dev
```

The API is available at:

`http://localhost:3000`

## Authentication

The API uses JWT bearer authentication.

### 1. Register

`POST /auth/register`

Creates a user account. Public registration assigns the `USER` role by default. Passwords are hashed before being stored.

Example request:

```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```

### 2. Login

`POST /auth/login`

Authenticates the user and returns an access token.

Example response:

```json
{
  "access_token": "<jwt-token>",
  "user": {
    "id": "<user-id>",
    "email": "user@example.com",
    "role": "USER"
  }
}
```

### 3. Access protected endpoints

Include the token in the HTTP Authorization header:

```http
Authorization: Bearer <access_token>
```

The JWT strategy validates the token and loads the authenticated user. Protected controllers use the authenticated identity supplied by the strategy.

## Authorization Rules

| Endpoint | Access |
|---|---|
| `POST /auth/register` | Public |
| `POST /auth/login` | Public |
| `GET /events` | Public |
| `GET /events/:id` | Public |
| `POST /events` | ADMIN |
| `PATCH /events/:id` | ADMIN |
| `DELETE /events/:id` | ADMIN |
| `POST /reservations` | Authenticated user |
| `GET /reservations` | Authenticated user — own reservations |
| `PATCH /reservations/:id/cancel` | Authenticated owner |

### Roles

- `USER`: can browse events and manage their own reservations.
- `ADMIN`: can perform event management operations and use authenticated reservation endpoints.

Public registration cannot assign the `ADMIN` role.

### Reservation Ownership

Reservation ownership is derived from the authenticated JWT identity.

The API does not trust a client-provided user ID to determine reservation ownership. Listing reservations is scoped to the authenticated user, and cancellation is restricted to the reservation owner.

A reservation belonging to another user is treated as not found.

## HTTP Error Responses

The global `HttpExceptionFilter` returns a consistent response structure:

```json
{
  "statusCode": 400,
  "timestamp": "2026-12-31T10:00:00.000Z",
  "path": "/auth/register",
  "message": ["email must be an email"]
}
```

| Status | Meaning |
|---|---|
| `400 Bad Request` | Invalid input or malformed ObjectId |
| `401 Unauthorized` | Missing or invalid authentication token |
| `403 Forbidden` | Authenticated user lacks the required role |
| `404 Not Found` | Requested resource is unavailable to the user |
| `409 Conflict` | Insufficient ticket stock or reservation already cancelled |
| `500 Internal Server Error` | Unexpected server error |

Internal exception details are not exposed in generic server error responses.

## Database Seeding

From `backend/`, run:

```bash
npm run seed
```

The seed script uses stable identifiers and upsert operations to avoid duplicate sample events when executed repeatedly.

## Available Scripts

Run these commands from the `backend/` directory.

| Command | Description |
|---|---|
| `npm run start:dev` | Start the API in watch mode |
| `npm run build` | Compile the application |
| `npm run start:prod` | Start the compiled application |
| `npm run lint` | Run Oxlint |
| `npm test -- --runInBand` | Run unit tests |
| `npm run test:e2e -- --runInBand` | Run end-to-end tests |
| `npm run test:cov` | Run tests with coverage |
| `npm run seed` | Build and seed the database |

## HTTP Request Collection

The project includes a REST Client collection:

`backend/requests/ticketing-api.http`

It contains example requests for authentication, event management, reservations, and access-control scenarios.

## Documentation

- [API Contract](docs/api.md)
- [System Architecture](docs/architecture.md)

## Security Notes

- Never commit the real `.env` file.
- Never expose `JWT_SECRET`.
- Use a strong, unique JWT secret in production.
- Configure only trusted CORS origins.
- Do not expose password hashes or trust client-supplied ownership information.

## Stop MongoDB

From `backend/`:

```bash
docker compose down
```

This stops the MongoDB container without deleting its persistent data volume.