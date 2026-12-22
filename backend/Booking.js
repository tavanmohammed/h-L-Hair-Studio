import mongoose from "mongoose";

const BookingSchema = new mongoose.Schema(
  {
    stylistId: { type: String, index: true },
    stylistName: String,
    priceAtBooking: String,
    slotKeys: { type: [String], default: undefined },
    name: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: false,
      trim: true,
      lowercase: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Invalid email format",
      ],
    },

    serviceId: {
      type: String,
      required: true,
    },

    serviceName: {
      type: String,
      required: true,
    },

    serviceCategory: {
      type: String,
      required: true,
    },

    bookingType: {
      type: String,
      enum: ["regular", "nails"],
      default: "regular",
      required: true,
    },

    date: {
      type: String,
      required: true,
    },

    time: {
      type: String,
      required: true,
    },

    endTime: {
      type: String,
      required: true,
    },

    durationMinutes: {
      type: Number,
      required: true,
    },

    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
    },

    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// A unique multikey index prevents overlapping new bookings from concurrent API instances.
BookingSchema.index({slotKeys:1},{unique:true,partialFilterExpression:{status:"confirmed",slotKeys:{$exists:true}}});

export default mongoose.models.Booking ||
  mongoose.model("Booking", BookingSchema);
