# REST API Contract

## Base URL

`http://localhost:3000`

All endpoints use JSON request and response bodies where applicable.

## 1. Events

### Create an event

`POST /events`

Request body:

```json
{
  "title": "Morocco Tech Conference",
  "description": "A conference about technology.",
  "date": "2027-03-15T09:00:00.000Z",
  "category": "Technology",
  "ticketCategories": [
    {
      "name": "Standard",
      "price": 150,
      "capacity": 200
    },
    {
      "name": "VIP",
      "price": 350,
      "capacity": 50
    }
  ]
}
```

Validation:
- title, description and category are required strings.
- date must be a valid date string.
- ticketCategories must be an array.
- Each ticket category requires a name, price and capacity.
- Price must be at least 0.01.
- Capacity must be at least 1.
- `remaining` is initialized from `capacity` by the service.

### List events

`GET /events`

Optional query parameters:

| Parameter | Description |
|---|---|
| category | Filter by event category |
| search | Search title and description |
| startDate | Minimum event date |
| endDate | Maximum event date |
| page | Page number, default 1 |
| limit | Results per page, default 10, maximum 100 |

Example:

`GET /events?category=Technology&search=conference&page=1&limit=10`

Response structure:

```json
{
  "data": [],
  "meta": {
    "total": 0,
    "page": 1,
    "limit": 10,
    "totalPages": 0
  }
}
```

### Get one event

`GET /events/:id`

Returns the event matching the MongoDB ObjectId.

### Update an event

`PATCH /events/:id`

Accepts the same fields as event creation, all optional.

If `ticketCategories` is supplied, the service rebuilds the categories and initializes their remaining stock from capacity.

### Delete an event

`DELETE /events/:id`

Successful response:

```json
{
  "message": "Event deleted successfully"
}
```

## 2. Reservations

### Create a reservation

`POST /reservations`

Request body:

```json
{
  "eventId": "650000000000000000000001",
  "categoryId": "650000000000000000000011",
  "quantity": 2
}
```

Validation:
- eventId and categoryId must be valid MongoDB ObjectIds.
- quantity must be an integer greater than or equal to 1.

Business rules:
- The event must exist.
- The ticket category must belong to the event.
- Sufficient stock must be available.
- Stock is decremented atomically.
- New reservations have status `CONFIRMED`.

### List reservations

`GET /reservations`

Optional query parameters:

| Parameter | Description |
|---|---|
| status | `CONFIRMED` or `CANCELLED` |
| eventId | Filter by event ObjectId |
| categoryId | Filter by ticket category ObjectId |

Example:

`GET /reservations?status=CONFIRMED&eventId=650000000000000000000001`

The event reference is populated in the returned reservations.

### Cancel a reservation

`PATCH /reservations/:id/cancel`

Business rules:
- Only confirmed reservations can be cancelled.
- Cancellation restores the reserved ticket quantity to event stock.
- An already cancelled reservation returns a conflict.
- A missing reservation returns not found.

## 3. Validation and error handling

The application uses a global ValidationPipe with:
- `transform: true`
- `whitelist: true`
- `forbidNonWhitelisted: true`

Invalid request bodies return HTTP 400.

ObjectId route parameters are validated through `ParseObjectIdPipe`.
Invalid ObjectIds return HTTP 400.

The services use:
- HTTP 404 when an event, reservation or ticket category is not found.
- HTTP 409 when ticket stock is insufficient or a reservation is already cancelled.

## 4. Request logging

A global logging interceptor records:
- HTTP method
- Request route
- Response status
- Request duration