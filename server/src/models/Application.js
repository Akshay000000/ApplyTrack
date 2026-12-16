const mongoose = require('mongoose');

const STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected', 'withdrawn'];

const statusChangeSchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 100 },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    jobUrl: { type: String, trim: true, default: '' },
    status: { type: String, enum: STATUSES, default: 'wishlist', index: true },
    appliedOn: { type: Date, default: null },
    followUpOn: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    statusHistory: { type: [statusChangeSchema], default: [] },
  },
  { timestamps: true }
);

// One entry per company + role. Strength 2 collation makes the check
// case-insensitive, so "Frigga Cloud" and "frigga cloud" count as the same.
applicationSchema.index(
  { company: 1, role: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

applicationSchema.pre('save', function recordStatus() {
  if (this.isNew || this.isModified('status')) {
    // $locals is per-document scratch space that is never saved; the
    // controller uses it to pass an optional note for this change.
    this.statusHistory.push({ status: this.status, changedAt: new Date(), note: this.$locals.statusNote });
  }
  // The first move to "applied" sets appliedOn if the user did not.
  if (this.status === 'applied' && !this.appliedOn) {
    this.appliedOn = new Date();
  }
});

applicationSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
