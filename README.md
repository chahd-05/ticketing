# Ticketing API

A REST API for managing events and ticket reservations, built with NestJS, TypeScript, MongoDB, and Mongoose.

## Technologies

- NestJS and TypeScript
- MongoDB and Mongoose
- Authentication with Passport and JWT
- Password hashing
- Role-based authorization (USER and ADMIN)
- DTO validation with class-validator and class-transformer
- CORS configuration
- Global exception handling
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
│   ├── test/
│   ├── docker-compose.yml
│   └── package.json
├── docs/
│   ├── api.md
│   └── architecture.md
└── README.md
```

## Prerequisites

Make sure you have installed:

- Node.js and npm
- Docker Desktop

## Installation

Clone the repository:

```bash
git clone https://github.com/chahd-05/ticketing.git
cd ticketing
```

Install backend dependencies:

```bash
cd backend
npm install
```

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

## Environment Configuration

Configure your `.env` file with the required variables:

```env
PORT=3000
MONGODBURI=mongodb://localhost:27017/ticketing
NODE_ENV=development
JWT_SECRET=replace_with_a_secure_secret
JWT_EXPIRES_IN=1d
CORS_ORIGINS=http://localhost:5173
```

| Variable | Description |
|---|---|
| `PORT` | Port used by the API server |
| `MONGODBURI` | MongoDB connection URI |
| `NODE_ENV` | Application environment |
| `JWT_SECRET` | Secret used to sign and verify JWT tokens |
| `JWT_EXPIRES_IN` | JWT token expiration duration |
| `CORS_ORIGINS` | Comma-separated list of allowed frontend origins |

### CORS Configuration

The `CORS_ORIGINS` variable defines which frontend origins are allowed to access the API through browser CORS requests.

Multiple origins must be separated by commas.

Example:

```env
CORS_ORIGINS=http://localhost:5173,http://localhost:4200
```

Only configured origins are allowed by the CORS policy. Wildcard origins (`*`) are not used.

When adding a new frontend, include its origin in `CORS_ORIGINS` and restart the API.

### Security Notes

- Never commit your real `.env` file.
- Never expose your `JWT_SECRET`.
- Use a strong, unique JWT secret in production.
- Configure only trusted frontend origins.
- Use environment variables to manage production secrets.

## Run the Application

Start MongoDB using Docker Compose:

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

### Register

`POST /auth/register`

Creates a new user account. Public registration assigns the `USER` role by default.

### Login

`POST /auth/login`

Authenticates a user and returns a JWT access token.

For protected endpoints, include the token in the request header:

```http
Authorization: Bearer <access_token>
```

### Authorization Rules

| Resource | Access |
|---|---|
| Read events | Public |
| Create events | ADMIN |
| Update events | ADMIN |
| Delete events | ADMIN |
| Create reservations | Authenticated users |
| List reservations | Authenticated users (own reservations only) |
| Cancel reservations | Authenticated owners only |

Reservation ownership is derived from the authenticated JWT identity, not from a client-provided user ID.

### Global Exception Handling

The API uses a global `HttpExceptionFilter` to return consistent error responses.

Every error response follows this structure:

| Field | Description |
|---|---|
| `statusCode` | HTTP status code |
| `timestamp` | Date and time of the error in ISO 8601 format |
| `path` | Request URL |
| `message` | Error description or validation messages |

Example — validation error (`400 Bad Request`):

```json
{
  "statusCode": 400,
  "timestamp": "2026-12-31T10:00:00.000Z",
  "path": "/auth/register",
  "message": ["email must be an email"]
}

## Database Seeding

To insert the initial sample events:

```bash
npm run seed
```

The seed uses stable document identifiers and upsert operations to avoid creating duplicate events when executed multiple times.

## Available Scripts

Run these commands from the `backend/` directory.

| Command | Description |
|---|---|
| `npm run start:dev` | Start the API in watch mode |
| `npm run build` | Compile the application |
| `npm run start:prod` | Start the compiled application |
| `npm run lint` | Run Oxlint |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Run end-to-end tests |
| `npm run test:cov` | Run tests with coverage |
| `npm run seed` | Build and seed the database |

## Documentation

- [API Documentation](docs/api.md)
- [Architecture Documentation](docs/architecture.md)

## Stopping MongoDB

From the `backend/` directory:

```bash
docker compose down
```

This stops the MongoDB container without deleting its persistent data volume.