# System Architecture and Data Model

## 1. Architecture Overview

The application is a NestJS REST API using MongoDB and Mongoose.

```mermaid
flowchart TD
    Client[HTTP Client]
    Main[main.ts]
    App[AppModule]
    Config[ConfigModule]
    Mongo[MongooseModule]
    Events[EventsModule]
    Reservations[ReservationsModule]
    EC[EventsController]
    ES[EventsService]
    RC[ReservationsController]
    RS[ReservationsService]
    DB[(MongoDB)]

    Client --> Main
    Main --> App
    App --> Config
    App --> Mongo
    App --> Events
    App --> Reservations
    Events --> EC
    Events --> ES
    Reservations --> RC
    Reservations --> RS
    ES --> Mongo
    RS --> Mongo
    Mongo --> DB
```

## 2. Request Lifecycle

```mermaid
flowchart TD
    Request[HTTP Request]
    Validation[Global ValidationPipe]
    Controller[Controller]
    Service[Service]
    Mongoose[Mongoose Model]
    Database[(MongoDB)]
    Interceptor[LoggingInterceptor]
    Response[HTTP Response]

    Request --> Validation
    Validation --> Controller
    Controller --> Service
    Service --> Mongoose
    Mongoose --> Database
    Database --> Mongoose
    Mongoose --> Service
    Service --> Controller
    Controller --> Interceptor
    Interceptor --> Response
```

The global ValidationPipe transforms request values, removes non-whitelisted fields and rejects unknown properties.

The LoggingInterceptor records the HTTP method, route, status code and duration.

## 3. Data Model

```mermaid
erDiagram
    EVENT ||--o{ TICKET_CATEGORY : contains
    EVENT ||--o{ RESERVATION : referenced_by
    TICKET_CATEGORY ||--o{ RESERVATION : reserved_through

    EVENT {
        ObjectId _id
        string title
        string description
        date date
        string category
        date createdAt
        date updatedAt
    }

    TICKET_CATEGORY {
        ObjectId _id
        string name
        number price
        number capacity
        number remaining
    }

    RESERVATION {
        ObjectId _id
        ObjectId event
        ObjectId categoryId
        number quantity
        string status
        date createdAt
        date updatedAt
    }
```

TicketCategory is an embedded subdocument inside Event.

Reservation references Event through its `event` field and identifies a ticket category through `categoryId`.

## 4. Main Business Rules

### Event management
- An event contains ticket categories.
- Each ticket category has a name, price, capacity and remaining stock.
- Remaining stock cannot exceed total capacity.
- New ticket categories initialize remaining stock from capacity.

### Reservation management
- A reservation belongs to an existing event.
- Its category must belong to that event.
- Reservation quantity must be a positive integer.
- Reservation status is either `CONFIRMED` or `CANCELLED`.

### Stock management
- Reservation creation uses an atomic MongoDB update to decrement available stock.
- Insufficient stock produces a conflict.
- Reservation cancellation restores the reserved quantity.
- A reservation cannot be cancelled twice.

## 5. Dependency Injection

NestJS Dependency Injection provides:
- `ConfigService` for environment configuration.
- Mongoose models through `@InjectModel()`.
- Services through module providers.
- Controllers through module controllers.

`AppModule` imports `EventsModule` and `ReservationsModule`.

## 6. Database Configuration

MongoDB connection is configured using `MONGODBURI`.

The application loads environment variables through the global `ConfigModule`.