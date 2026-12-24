import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { AppModule } from '../app.module';
import { Event, EventDocument } from '../events/schemas/event.schema';

const seedEvents = [
  {
    _id: '650000000000000000000001',
    title: 'Morocco Tech Conference',
    description: 'A conference about technology and innovation.',
    date: new Date('2027-03-15T09:00:00.000Z'),
    category: 'Technology',
    ticketCategories: [
      {
        _id: '650000000000000000000011',
        name: 'Standard',
        price: 150,
        capacity: 200,
        remaining: 200,
      },
      {
        _id: '650000000000000000000012',
        name: 'VIP',
        price: 350,
        capacity: 50,
        remaining: 50,
      },
    ],
  },
  {
    _id: '650000000000000000000002',
    title: 'Music Night',
    description: 'An evening of live music and entertainment.',
    date: new Date('2027-04-20T19:00:00.000Z'),
    category: 'Music',
    ticketCategories: [
      {
        _id: '650000000000000000000021',
        name: 'Regular',
        price: 100,
        capacity: 300,
        remaining: 300,
      },
      {
        _id: '650000000000000000000022',
        name: 'Premium',
        price: 250,
        capacity: 100,
        remaining: 100,
      },
    ],
  },
];

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const eventModel = app.get<Model<EventDocument>>(
      getModelToken(Event.name),
    );

    for (const event of seedEvents) {
      const { _id, ...eventData } = event;

      const result = await eventModel.updateOne(
        { _id: new Types.ObjectId(_id) },
        {
          $setOnInsert: {
            ...eventData,
            ticketCategories: eventData.ticketCategories.map((category) => ({
              ...category,
              _id: new Types.ObjectId(category._id),
            })),
          },
        },
        { upsert: true, timestamps: false },
      );

      console.log(
        result.upsertedCount === 1
          ? `Created event: ${event.title}`
          : `Event already exists: ${event.title}`,
      );
    }

    console.log('Database seeding completed.');
  } finally {
    await app.close();
  }
}

seed().catch((error) => {
  console.error('Database seeding failed:', error);
  process.exitCode = 1;
});