# Ticketing API — API Contract

Base URL: `http://localhost:3000`

All request and response bodies use JSON unless otherwise specified.

## 1. Authentication

Authentication is based on JWT bearer tokens.

### Register

`POST /auth/register`

Public endpoint. Creates a new account with the `USER` role by default.

Request:

```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```

Behavior:
- Validates the email and password.
- Hashes the password using bcrypt before persistence.
- Assigns the default `USER` role.
- Rejects an email that already exists.

### Login

`POST /auth/login`

Public endpoint. Authenticates an existing user.

Request:

```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```

Successful response:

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

The token must be sent with protected requests:

```http
Authorization: Bearer <access_token>
```

Invalid credentials return `401 Unauthorized`.

## 2. Events

Event read operations are public. Event mutations require the `ADMIN` role.

### List Events

`GET /events`

Access: Public.

Returns the available events.

### Get Event

`GET /events/:id`

Access: Public.

Returns one event by its MongoDB ObjectId.

### Create Event

`POST /events`

Access: `ADMIN`.

Request example:

```json
{
  "title": "Morocco Tech Conference",
  "description": "Technology and innovation conference",
  "date": "2027-06-15T09:00:00.000Z",
  "category": "Technology",
  "ticketCategories": [
    {
      "name": "Standard",
      "price": 150,
      "capacity": 100
    }
  ]
}
```

Behavior:
- Validates all event fields.
- Validates nested ticket category data.
- Initializes each category's remaining stock from its capacity.

### Update Event

`PATCH /events/:id`

Access: `ADMIN`.

Updates the specified event using the supplied fields.

### Delete Event

`DELETE /events/:id`

Access: `ADMIN`.

Deletes the specified event.

## 3. Reservations

All reservation endpoints require a valid JWT.

Reservation ownership is derived from the authenticated user. The client must not supply an owner ID to select another user's reservations.

### Create Reservation

`POST /reservations`

Access: Authenticated user.

Request:

```json
{
  "eventId": "<event-object-id>",
  "categoryId": "<ticket-category-object-id>",
  "quantity": 2
}
```

Behavior:
- Validates the event and ticket category identifiers.
- Requires a positive integer quantity.
- Checks available ticket stock.
- Decrements stock atomically to prevent overselling.
- Associates the reservation with the authenticated user.
- Returns `409 Conflict` when stock is insufficient.

### List My Reservations

`GET /reservations`

Access: Authenticated user.

Returns reservations belonging to the authenticated user only.

Optional filters supported by the reservation service:
- `eventId`
- `status`

The authenticated user's identity is always applied to the database query.

### Cancel Reservation

`PATCH /reservations/:id/cancel`

Access: Authenticated owner.

Behavior:
- Cancels only a confirmed reservation belonging to the authenticated user.
- Restores the reserved ticket quantity to the event category.
- Returns `404 Not Found` when the reservation is unavailable to the authenticated user.
- Returns `409 Conflict` when the reservation has already been cancelled.

## 4. Authorization Matrix

| Operation | Public | USER | ADMIN |
|---|---:|---:|---:|
| Register | Yes | Yes | Yes |
| Login | Yes | Yes | Yes |
| List events | Yes | Yes | Yes |
| Get event | Yes | Yes | Yes |
| Create event | No | No | Yes |
| Update event | No | No | Yes |
| Delete event | No | No | Yes |
| Create reservation | No | Yes | Yes |
| List own reservations | No | Yes | Yes |
| Cancel own reservation | No | Yes | Yes |

Public registration always assigns `USER`. An administrator account must be provisioned through a trusted administrative process.

## 5. Validation Rules

Global validation is configured using NestJS `ValidationPipe` with:
- `transform: true`
- `whitelist: true`
- `forbidNonWhitelisted: true`

Invalid or unexpected fields are rejected.

Examples:
- Invalid email format: `400 Bad Request`.
- Missing required fields: `400 Bad Request`.
- Quantity below 1 or not an integer: `400 Bad Request`.
- Invalid MongoDB ObjectId: `400 Bad Request`.
- Invalid nested ticket category values: `400 Bad Request`.

## 6. HTTP Status Codes

| Status | Meaning |
|---|---|
| `200 OK` | Successful read or update |
| `201 Created` | Successful registration, login, or resource creation |
| `400 Bad Request` | Validation error or malformed identifier |
| `401 Unauthorized` | Missing, invalid, or expired JWT; invalid login credentials |
| `403 Forbidden` | Authenticated user does not have the required role |
| `404 Not Found` | Resource does not exist or is unavailable to the current owner |
| `409 Conflict` | Insufficient ticket stock or reservation already cancelled |
| `500 Internal Server Error` | Unexpected server error |

## 7. Standard Error Response

The global `HttpExceptionFilter` formats errors consistently.

Example:

```json
{
  "statusCode": 400,
  "timestamp": "2026-12-31T10:00:00.000Z",
  "path": "/reservations",
  "message": ["quantity must not be less than 1"]
}
```

Fields:
- `statusCode`: HTTP status code.
- `timestamp`: time when the error occurred.
- `path`: request path.
- `message`: safe error message or validation messages.

Unexpected internal errors return a generic server message instead of exposing implementation details.

## 8. CORS

Allowed browser origins are configured through `CORS_ORIGINS`.

Multiple origins are comma-separated:

```env
CORS_ORIGINS=http://localhost:5000,http://localhost:4200
```

Requests from origins not included in the configuration are not allowed by the CORS policy.

## 9. Security Guarantees

- Passwords are hashed with bcrypt.
- JWTs are verified through Passport's JWT strategy.
- Protected routes require a valid bearer token.
- Event mutations require the `ADMIN` role.
- Reservation ownership comes from the verified JWT identity.
- Reservation listing is scoped to the current user.
- Foreign reservation cancellation does not disclose resource existence.
- DTO validation rejects unexpected request properties.
- Unexpected server errors do not expose internal exception details.