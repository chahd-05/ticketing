# Ticketing API — System Architecture

## 1. Overview

The application follows NestJS modular architecture.

Each module has a specific responsibility:

- `UsersModule`: user persistence and account operations.
- `AuthModule` / authentication components: JWT authentication guards and role-based authorization.
- `EventsModule`: event management and ticket categories.
- `ReservationsModule`: reservation creation, listing, cancellation, stock management, and ownership.
- `Common`: shared guards, interceptors, pipes, and exception filters.
- `AppModule`: application composition and global configuration.

## 2. Module Architecture

```mermaid
flowchart TD
    Client[HTTP Client]
    App[AppModule]
    Config[ConfigModule]
    Database[(MongoDB)]
    Users[UsersModule]
    Events[EventsModule]
    Reservations[ReservationsModule]
    Auth[JWT Authentication]
    Common[Common Components]

    Client --> App
    App --> Config
    App --> Users
    App --> Events
    App --> Reservations

    Users --> Database
    Events --> Database
    Reservations --> Database

    Auth --> Users
    Events --> Auth
    Reservations --> Auth

    Common --> App
```

## 3. Authentication and Authorization

The API uses Passport JWT authentication.

### Authentication Flow

```mermaid
sequenceDiagram
    participant Client
    participant Controller
    participant UsersService
    participant Database
    participant JWT as JWT Service

    Client->>Controller: POST /auth/register
    Controller->>UsersService: register(dto)
    UsersService->>Database: Create user with bcrypt hash
    Database-->>UsersService: Saved user
    UsersService-->>Client: Registration result

    Client->>Controller: POST /auth/login
    Controller->>UsersService: login(dto)
    UsersService->>Database: Find user by email
    Database-->>UsersService: User credentials
    UsersService->>UsersService: bcrypt.compare()
    UsersService->>JWT: sign({ sub, role })
    JWT-->>UsersService: Access token
    UsersService-->>Client: access_token + user
```

### Protected Request Flow

```mermaid
sequenceDiagram
    participant Client
    participant Guard as JwtAuthGuard
    participant Strategy as JwtStrategy
    participant Users as UsersService
    participant Roles as RolesGuard
    participant Controller
    participant Service
    participant Filter as HttpExceptionFilter

    Client->>Guard: Request with Bearer token
    Guard->>Strategy: Validate JWT
    Strategy->>Users: Find user by JWT subject
    Users-->>Strategy: Authenticated user
    Strategy-->>Guard: request.user
    Guard->>Roles: Check required role
    Roles-->>Controller: Authorized request
    Controller->>Service: Execute operation
    Service-->>Client: Response

    Note over Guard,Filter: Authentication, authorization and application errors are handled through the HTTP pipeline.
```

## 4. Authorization Rules

| Component | Responsibility |
|---|---|
| `JwtAuthGuard` | Verifies that the request contains a valid JWT |
| `JwtStrategy` | Extracts and validates the token and loads the current user |
| `RolesGuard` | Checks whether the authenticated user's role is allowed |
| `@Roles()` | Declares required roles on protected handlers |

Roles:

- `USER`: can manage their own reservations.
- `ADMIN`: can create, update, and delete events.

Event reads remain public.

Reservation endpoints require authentication. Reservation ownership is checked by the service using the authenticated user's ID.

## 5. Reservation Ownership and Stock

The authenticated identity is passed from the controller to `ReservationsService`.

The service scopes reservation queries to the current user. It does not rely on a user ID supplied by the client.

Ticket stock is updated atomically through MongoDB `findOneAndUpdate` with a remaining-stock condition and `$inc`.

```mermaid
flowchart TD
    A[Authenticated user requests reservation]
    B[Load event and ticket category]
    C{Enough remaining stock?}
    D[Return 409 Conflict]
    E[Atomically decrement stock]
    F[Create reservation with authenticated user ID]
    G{Reservation creation successful?}
    H[Restore stock]
    I[Return reservation]

    A --> B --> C
    C -- No --> D
    C -- Yes --> E --> F
    F --> G
    G -- No --> H
    G -- Yes --> I
```

Cancellation is restricted to a confirmed reservation owned by the authenticated user. Successful cancellation restores the corresponding ticket quantity.

## 6. Database Model

The database uses MongoDB documents managed through Mongoose schemas.

```mermaid
erDiagram
    USER ||--o{ RESERVATION : owns
    EVENT ||--o{ RESERVATION : receives
    EVENT ||--|{ TICKET_CATEGORY : contains

    USER {
        ObjectId _id
        string email
        string password
        string role
    }

    EVENT {
        ObjectId _id
        string title
        string description
        date date
        string category
    }

    TICKET_CATEGORY {
        string name
        number price
        number capacity
        number remaining
    }

    RESERVATION {
        ObjectId _id
        ObjectId event
        ObjectId user
        ObjectId categoryId
        number quantity
        string status
    }
```

### Relationships

- A user can own multiple reservations.
- Each reservation belongs to one user.
- Each reservation references an event.
- An event embeds its ticket categories.
- Each ticket category tracks its price, capacity, and remaining stock.

The `password` field is stored as a bcrypt hash and excluded from normal user queries.

## 7. Global Request Pipeline

The application configures shared HTTP behavior in `main.ts`:

1. CORS configuration from environment variables.
2. Global `ValidationPipe` for DTO validation and transformation.
3. `LoggingInterceptor` for request logging.
4. `HttpExceptionFilter` for consistent error responses.
5. NestJS controllers, guards, and services process each request.

The security flow for protected endpoints includes JWT authentication and, where required, role authorization before controller execution.

## 8. Error Handling

`HttpExceptionFilter` catches HTTP and unexpected exceptions and returns a consistent response:

```json
{
  "statusCode": 401,
  "timestamp": "2026-12-31T10:00:00.000Z",
  "path": "/reservations",
  "message": "Unauthorized"
}
```

Unexpected server errors return a generic message. Internal implementation details are logged server-side and are not exposed in the response.

## 9. Configuration

The application uses `ConfigModule` to load environment variables.

Important variables:

- `PORT`
- `MONGODBURI`
- `NODE_ENV`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `CORS_ORIGINS`

Secrets must be configured outside source control.

## 10. Quality and Testing

The project uses:

- Jest for unit tests.
- Supertest for HTTP integration tests.
- MongoDB test database for end-to-end scenarios.

Tests cover authentication, role authorization, reservation ownership, error responses, and existing event/reservation behavior.