// Loads sample data for a demo: npm run seed
const { connectDB, disconnectDB } = require('./config/db');
const { mongoUri } = require('./config/env');
const Application = require('./models/Application');

const daysFromNow = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };

const samples = [
  { company: 'Frigga Cloud', role: 'Software Developer Intern', location: 'Remote', status: 'applied', appliedOn: daysFromNow(-2), followUpOn: daysFromNow(3), jobUrl: 'https://example.com/jobs/1' },
  { company: 'Northwind', role: 'Frontend Intern', location: 'Bengaluru', status: 'interview', appliedOn: daysFromNow(-12), followUpOn: daysFromNow(-1), notes: 'Technical round done, waiting on HR.' },
  { company: 'Contoso', role: 'Backend Intern', location: 'Hyderabad', status: 'rejected', appliedOn: daysFromNow(-30) },
  { company: 'Acme Labs', role: 'Full Stack Intern', location: 'Chennai', status: 'wishlist', followUpOn: daysFromNow(5) },
  { company: 'Globex', role: 'QA Intern', location: 'Remote', status: 'offer', appliedOn: daysFromNow(-20), notes: 'Offer letter received.' },
];

(async () => {
  await connectDB(mongoUri);
  await Application.deleteMany({});
  for (const s of samples) {
    // save() one by one so the status history hook runs for each.
    await new Application(s).save();
  }
  console.log(`Seeded ${samples.length} applications`);
  await disconnectDB();
})().catch((err) => { console.error(err); process.exit(1); });
