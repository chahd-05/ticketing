# Ticketing API

A REST API for managing events and ticket reservations, built with NestJS, TypeScript, MongoDB, and Mongoose.

## Technologies

- NestJS and TypeScript
- MongoDB and Mongoose
- DTO validation with class-validator and class-transformer
- Jest and Supertest
- Docker Compose

## Project Structure

```text
ticketing-backend/
├── backend/
│   ├── src/
│   │   ├── common/
│   │   ├── events/
│   │   ├── reservations/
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

Configure `.env`:

```env
PORT=3000
MONGODBURI=mongodb://localhost:27017/ticketing
NODE_ENV=development
```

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

To stop MongoDB without deleting its persistent data volume.