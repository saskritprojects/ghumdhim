import mongoose from 'mongoose';

const tripItemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        'attraction',
        'hotel',
        'activity',
        'guide',
        'travel',
        'transport',
        'meal',
        'food',
        'event',
        'free',
      ],
      default: 'attraction',
    },
    title: { type: String, required: true },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    location: { type: String, default: '' },
    cost: { type: Number, default: 0 },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    refId: { type: mongoose.Schema.Types.ObjectId, default: null },
    refModel: { type: String, default: '' },
  },
  { _id: true }
);

const daySchema = new mongoose.Schema(
  {
    dayNumber: { type: Number, required: true },
    date: { type: Date, default: null },
    destination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Destination',
      default: null,
    },
    destinationName: { type: String, default: '' },
    items: { type: [tripItemSchema], default: [] },
    notes: { type: String, default: '' },
    dayBudget: { type: Number, default: 0 },
  },
  { _id: true }
);

const tripSchema = new mongoose.Schema(
  {
    tourist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['draft', 'upcoming', 'active', 'completed', 'cancelled'],
      default: 'draft',
    },
    prefs: {
      startingLocation: { type: String, default: '' },
      budget: { type: Number, default: 0 },
      days: { type: Number, default: 7 },
      month: { type: String, default: '' },
      travellers: { type: Number, default: 1 },
      adults: { type: Number, default: 1 },
      children: { type: Number, default: 0 },
      budgetPerPerson: { type: Number, default: 0 },
      budgetSplit: {
        accommodation: { type: Number, default: 0 },
        transport: { type: Number, default: 0 },
        food: { type: Number, default: 0 },
        activity: { type: Number, default: 0 },
      },
      destinationIds: [{ type: String }],
      interests: [{ type: String }],
      travelStyle: { type: String, default: '' },
    },
    recommendedDestinations: [
      {
        destination: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Destination',
        },
        score: Number,
        explanation: String,
      },
    ],
    destinations: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Destination' }],
    days: { type: [daySchema], default: [] },
    estimatedCosts: {
      hotel: { type: Number, default: 0 },
      guide: { type: Number, default: 0 },
      activity: { type: Number, default: 0 },
      transport: { type: Number, default: 0 },
      food: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    actualExpenses: [
      {
        date: Date,
        category: String,
        amount: Number,
        note: String,
      },
    ],
    festivals: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Festival' }],
    packingChecklist: [{ item: String, checked: { type: Boolean, default: false } }],
    documentChecklist: [
      { item: String, checked: { type: Boolean, default: false } },
    ],
    routeOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Destination' }],
    aiMeta: {
      recommendationProvider: { type: String, default: 'rules' },
      itineraryProvider: { type: String, default: 'rules' },
      packingProvider: { type: String, default: 'rules' },
      model: { type: String, default: '' },
    },
    offlineCachedAt: { type: Date, default: null },
    groupNotes: { type: String, default: '' },
    travellersCount: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export default mongoose.model('Trip', tripSchema);
