const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'campus.json');

const TIME_SLOTS = [
  '09:00 - 10:30',
  '10:45 - 12:15',
  '13:30 - 15:00',
  '15:15 - 16:45',
  '17:00 - 18:30',
];

const ISSUE_STATUSES = ['Open', 'In Progress', 'Resolved'];
const ISSUE_PRIORITIES = ['Low', 'Medium', 'High'];
const NOTICE_CATEGORIES = ['Academic', 'Event', 'Safety', 'Transport'];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function createSeedData() {
  const today = todayISO();
  return {
    rooms: [
      {
        id: 'room-a101',
        name: 'Lecture Hall A-101',
        building: 'Academic Block A',
        type: 'Lecture Hall',
        capacity: 120,
        amenities: ['4K Projector', 'Smart Board', 'Mic System', 'AC'],
      },
      {
        id: 'room-cs204',
        name: 'AI & Systems Lab 204',
        building: 'Engineering Wing',
        type: 'Computer Lab',
        capacity: 48,
        amenities: ['48 Workstations', 'Dual Monitors', 'Gigabit LAN', 'AC'],
      },
      {
        id: 'room-lib3',
        name: 'Collaborative Pod L-3',
        building: 'Central Library',
        type: 'Study Room',
        capacity: 10,
        amenities: ['Whiteboard', 'TV Cast', 'Quiet Zone'],
      },
      {
        id: 'room-bio112',
        name: 'Smart Seminar B-112',
        building: 'Science Complex',
        type: 'Seminar Room',
        capacity: 36,
        amenities: ['Video Conferencing', 'Projector', 'Acoustic Panels'],
      },
      {
        id: 'room-aud1',
        name: 'Main Auditorium',
        building: 'Innovation Center',
        type: 'Auditorium',
        capacity: 320,
        amenities: ['Stage Lighting', 'Live Stream Rig', 'PA System', 'AC'],
      },
      {
        id: 'room-lib5',
        name: 'Research Booth L-5',
        building: 'Central Library',
        type: 'Study Room',
        capacity: 6,
        amenities: ['Whiteboard', 'USB-C Hub', 'Power Dock'],
      },
    ],
    bookings: [
      {
        id: 'bk-1001',
        roomId: 'room-a101',
        bookedBy: 'Dr. Priya Nair',
        department: 'Computer Science',
        purpose: 'Data Structures & Algorithms',
        date: today,
        slot: '09:00 - 10:30',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'bk-1002',
        roomId: 'room-cs204',
        bookedBy: 'Prof. Daniel Kim',
        department: 'AI Engineering',
        purpose: 'Embedded IoT Workshop',
        date: today,
        slot: '10:45 - 12:15',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'bk-1003',
        roomId: 'room-lib3',
        bookedBy: 'Aarav Mehta',
        department: 'Capstone Team 4',
        purpose: 'Smart Grid Design Review',
        date: today,
        slot: '13:30 - 15:00',
        createdAt: new Date().toISOString(),
      },
    ],
    issues: [
      {
        id: 'iss-2001',
        title: 'Projector HDMI port flickering',
        location: 'Academic Block A · A-101',
        category: 'Equipment',
        priority: 'High',
        status: 'Open',
        reportedBy: 'Dr. Priya Nair',
        description: 'Signal drops intermittently during laptop mirroring.',
        createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      },
      {
        id: 'iss-2002',
        title: 'Weak Wi-Fi signal near west aisle',
        location: 'Central Library · Floor 2',
        category: 'Network',
        priority: 'Medium',
        status: 'In Progress',
        reportedBy: 'Maya Lin',
        description: 'Access point AP-L2-04 keeps disconnecting student laptops.',
        createdAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
      },
      {
        id: 'iss-2003',
        title: 'Corridor LED lights stay on after hours',
        location: 'Engineering Wing · Floor 3',
        category: 'Electrical',
        priority: 'Low',
        status: 'Resolved',
        reportedBy: 'Campus Facilities Bot',
        description: 'Motion sensor schedule recalibrated for 22:00 auto-dim.',
        createdAt: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
      },
    ],
    notices: [
      {
        id: 'nt-3001',
        title: 'Solar Microgrid Switchover Test',
        category: 'Safety',
        author: 'Facilities & Energy Office',
        body: 'Planned 10-minute backup power transition for Science Complex on Friday at 06:30. Labs will remain powered via UPS.',
        pinned: true,
        createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      },
      {
        id: 'nt-3002',
        title: 'Annual Smart Campus Hackathon',
        category: 'Event',
        author: 'Innovation Club',
        body: 'Build IoT, sustainability, or student-life prototypes this weekend in the Main Auditorium. Registration closes Thursday.',
        pinned: true,
        createdAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
      },
      {
        id: 'nt-3003',
        title: 'Extended Library Hours for Midterms',
        category: 'Academic',
        author: 'Central Library',
        body: 'Ground and 2nd floor study pods remain open until 00:00 daily for the next two weeks.',
        pinned: false,
        createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
      },
      {
        id: 'nt-3004',
        title: 'Electric Shuttle Route B Frequency Update',
        category: 'Transport',
        author: 'Campus Mobility Desk',
        body: 'During peak hours (08:00–10:30), EV Shuttle B now runs every 8 minutes between Hostels and Engineering Wing.',
        pinned: false,
        createdAt: new Date(Date.now() - 40 * 3600 * 1000).toISOString(),
      },
    ],
    sensors: [
      {
        id: 'sen-1',
        building: 'Academic Block A',
        tempC: 22.8,
        humidityPct: 47,
        occupancyPct: 74,
        powerKw: 42.6,
        co2Ppm: 680,
        solarKw: 18.4,
      },
      {
        id: 'sen-2',
        building: 'Engineering Wing',
        tempC: 23.5,
        humidityPct: 45,
        occupancyPct: 86,
        powerKw: 68.2,
        co2Ppm: 845,
        solarKw: 24.0,
      },
      {
        id: 'sen-3',
        building: 'Central Library',
        tempC: 21.9,
        humidityPct: 50,
        occupancyPct: 63,
        powerKw: 29.4,
        co2Ppm: 590,
        solarKw: 12.6,
      },
      {
        id: 'sen-4',
        building: 'Science Complex',
        tempC: 22.1,
        humidityPct: 44,
        occupancyPct: 52,
        powerKw: 54.8,
        co2Ppm: 620,
        solarKw: 21.5,
      },
      {
        id: 'sen-5',
        building: 'Innovation Center',
        tempC: 24.1,
        humidityPct: 49,
        occupancyPct: 38,
        powerKw: 21.3,
        co2Ppm: 510,
        solarKw: 15.2,
      },
    ],
    energyHistory: [
      { label: '08:00', gridKw: 118, solarKw: 24 },
      { label: '10:00', gridKw: 146, solarKw: 58 },
      { label: '12:00', gridKw: 132, solarKw: 89 },
      { label: '14:00', gridKw: 154, solarKw: 92 },
      { label: '16:00', gridKw: 142, solarKw: 64 },
      { label: '18:00', gridKw: 125, solarKw: 26 },
    ],
    parking: [
      { id: 'pk-1', name: 'North Gate Lot', zone: 'Main Entry', total: 80, occupied: 54, evChargers: 6 },
      { id: 'pk-2', name: 'Science Complex Lot', zone: 'West Wing', total: 50, occupied: 39, evChargers: 4 },
      { id: 'pk-3', name: 'Library EV Hub', zone: 'Central Plaza', total: 24, occupied: 11, evChargers: 12 },
      { id: 'pk-4', name: 'Hostel South Lot', zone: 'Residential', total: 60, occupied: 46, evChargers: 2 },
    ],
    shuttles: [
      { id: 'sh-1', route: 'Route A · Green Loop', stops: 'Main Gate → Library → Academic A → Hostels', nextMins: 4, status: 'On Time', batteryPct: 84 },
      { id: 'sh-2', route: 'Route B · Tech Express', stops: 'Hostels → Engineering Wing → Innovation Center', nextMins: 7, status: 'On Time', batteryPct: 71 },
      { id: 'sh-3', route: 'Route C · Science Link', stops: 'Central Plaza → Science Complex → Sports Arena', nextMins: 14, status: 'Charging', batteryPct: 48 },
    ],
    lastSensorUpdate: new Date().toISOString(),
  };
}

function ensureDataStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Failed to parse data/campus.json, re-seeding:', err.message);
    const seed = createSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

let db = ensureDataStore();

function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function cleanText(value, maxLen = 120) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Health check for Render / Railway / Docker
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'campus-pulse',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Aggregated dashboard snapshot
app.get('/api/overview', (req, res) => {
  const today = todayISO();
  const todayBookings = db.bookings.filter((b) => b.date === today);
  const openIssues = db.issues.filter((i) => i.status !== 'Resolved').length;
  const totalPowerKw = round1(db.sensors.reduce((sum, s) => sum + s.powerKw, 0));
  const totalSolarKw = round1(db.sensors.reduce((sum, s) => sum + s.solarKw, 0));
  const avgOccupancy = Math.round(
    db.sensors.reduce((sum, s) => sum + s.occupancyPct, 0) / Math.max(1, db.sensors.length)
  );
  const parkingTotal = db.parking.reduce((sum, p) => sum + p.total, 0);
  const parkingOccupied = db.parking.reduce((sum, p) => sum + p.occupied, 0);

  res.json({
    today,
    timeSlots: TIME_SLOTS,
    metrics: {
      activeBookings: todayBookings.length,
      totalRooms: db.rooms.length,
      openIssues,
      totalIssues: db.issues.length,
      totalPowerKw,
      totalSolarKw,
      solarSharePct: totalPowerKw > 0 ? Math.min(100, Math.round((totalSolarKw / totalPowerKw) * 100)) : 0,
      avgOccupancy,
      parkingAvailable: Math.max(0, parkingTotal - parkingOccupied),
      parkingTotal,
    },
    energyHistory: db.energyHistory,
    recentNotices: db.notices.slice(0, 3),
    recentIssues: db.issues.slice(0, 4),
    sensors: db.sensors,
    lastSensorUpdate: db.lastSensorUpdate,
  });
});

// Rooms & Bookings
app.get('/api/rooms', (req, res) => {
  const date = cleanText(req.query.date, 10) || todayISO();
  const roomBookings = db.bookings.filter((b) => b.date === date);
  const rooms = db.rooms.map((room) => ({
    ...room,
    bookedSlots: roomBookings.filter((b) => b.roomId === room.id).map((b) => b.slot),
  }));
  res.json({ date, timeSlots: TIME_SLOTS, rooms });
});

app.get('/api/bookings', (req, res) => {
  const roomMap = new Map(db.rooms.map((r) => [r.id, r]));
  const enriched = [...db.bookings]
    .sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot))
    .map((b) => ({
      ...b,
      roomName: roomMap.get(b.roomId)?.name || 'Unknown Room',
      building: roomMap.get(b.roomId)?.building || '',
    }));
  res.json(enriched);
});

app.post('/api/bookings', (req, res) => {
  const roomId = cleanText(req.body.roomId, 40);
  const bookedBy = cleanText(req.body.bookedBy, 80);
  const department = cleanText(req.body.department, 80) || 'General';
  const purpose = cleanText(req.body.purpose, 120);
  const date = cleanText(req.body.date, 10);
  const slot = cleanText(req.body.slot, 30);

  if (!roomId || !bookedBy || !purpose || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !TIME_SLOTS.includes(slot)) {
    return res.status(400).json({ error: 'Please provide a valid room, name, purpose, date, and time slot.' });
  }

  const room = db.rooms.find((r) => r.id === roomId);
  if (!room) {
    return res.status(404).json({ error: 'Selected room does not exist.' });
  }

  const conflict = db.bookings.find((b) => b.roomId === roomId && b.date === date && b.slot === slot);
  if (conflict) {
    return res.status(409).json({ error: `${room.name} is already booked for ${slot} on ${date}.` });
  }

  const booking = {
    id: `bk-${crypto.randomUUID().slice(0, 8)}`,
    roomId,
    bookedBy,
    department,
    purpose,
    date,
    slot,
    createdAt: new Date().toISOString(),
  };

  db.bookings.unshift(booking);
  saveData();

  res.status(201).json({
    ...booking,
    roomName: room.name,
    building: room.building,
  });
});

app.delete('/api/bookings/:id', (req, res) => {
  const idx = db.bookings.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Booking not found.' });
  db.bookings.splice(idx, 1);
  saveData();
  res.json({ deleted: true });
});

// Maintenance Issues
app.get('/api/issues', (req, res) => {
  const statusFilter = cleanText(req.query.status, 20);
  const list = statusFilter && ISSUE_STATUSES.includes(statusFilter)
    ? db.issues.filter((i) => i.status === statusFilter)
    : db.issues;
  res.json(list);
});

app.post('/api/issues', (req, res) => {
  const title = cleanText(req.body.title, 100);
  const location = cleanText(req.body.location, 100);
  const category = cleanText(req.body.category, 40) || 'General';
  const priority = ISSUE_PRIORITIES.includes(req.body.priority) ? req.body.priority : 'Medium';
  const reportedBy = cleanText(req.body.reportedBy, 80) || 'Anonymous';
  const description = cleanText(req.body.description, 400);

  if (!title || !location) {
    return res.status(400).json({ error: 'Issue title and campus location are required.' });
  }

  const issue = {
    id: `iss-${crypto.randomUUID().slice(0, 8)}`,
    title,
    location,
    category,
    priority,
    status: 'Open',
    reportedBy,
    description,
    createdAt: new Date().toISOString(),
  };

  db.issues.unshift(issue);
  saveData();
  res.status(201).json(issue);
});

app.patch('/api/issues/:id', (req, res) => {
  const issue = db.issues.find((i) => i.id === req.params.id);
  if (!issue) return res.status(404).json({ error: 'Issue not found.' });

  const nextStatus = cleanText(req.body.status, 20);
  if (!ISSUE_STATUSES.includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }
  issue.status = nextStatus;
  saveData();
  res.json(issue);
});

app.delete('/api/issues/:id', (req, res) => {
  const idx = db.issues.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Issue not found.' });
  db.issues.splice(idx, 1);
  saveData();
  res.json({ deleted: true });
});

// Notices
app.get('/api/notices', (req, res) => {
  const sorted = [...db.notices].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  res.json(sorted);
});

app.post('/api/notices', (req, res) => {
  const title = cleanText(req.body.title, 100);
  const category = NOTICE_CATEGORIES.includes(req.body.category) ? req.body.category : 'Academic';
  const author = cleanText(req.body.author, 80) || 'Campus Admin';
  const body = cleanText(req.body.body, 500);
  const pinned = Boolean(req.body.pinned);

  if (!title || !body) {
    return res.status(400).json({ error: 'Notice title and message body are required.' });
  }

  const notice = {
    id: `nt-${crypto.randomUUID().slice(0, 8)}`,
    title,
    category,
    author,
    body,
    pinned,
    createdAt: new Date().toISOString(),
  };

  db.notices.unshift(notice);
  saveData();
  res.status(201).json(notice);
});

app.delete('/api/notices/:id', (req, res) => {
  const idx = db.notices.findIndex((n) => n.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Notice not found.' });
  db.notices.splice(idx, 1);
  saveData();
  res.json({ deleted: true });
});

// Smart IoT Sensors & Energy
app.get('/api/sensors', (req, res) => {
  res.json({
    sensors: db.sensors,
    energyHistory: db.energyHistory,
    lastSensorUpdate: db.lastSensorUpdate,
  });
});

app.post('/api/sensors/simulate', (req, res) => {
  db.sensors = db.sensors.map((sensor) => ({
    ...sensor,
    tempC: round1(clamp(sensor.tempC + (Math.random() - 0.5) * 1.4, 19.5, 27.5)),
    humidityPct: Math.round(clamp(sensor.humidityPct + (Math.random() - 0.5) * 6, 35, 68)),
    occupancyPct: Math.round(clamp(sensor.occupancyPct + (Math.random() - 0.5) * 18, 12, 98)),
    powerKw: round1(clamp(sensor.powerKw + (Math.random() - 0.48) * 9, 14, 88)),
    co2Ppm: Math.round(clamp(sensor.co2Ppm + (Math.random() - 0.48) * 120, 420, 1180)),
    solarKw: round1(clamp(sensor.solarKw + (Math.random() - 0.5) * 5, 6, 32)),
  }));

  const now = new Date();
  const label = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const gridKw = Math.round(db.sensors.reduce((sum, s) => sum + s.powerKw, 0));
  const solarKw = Math.round(db.sensors.reduce((sum, s) => sum + s.solarKw, 0));
  db.energyHistory = [...db.energyHistory.slice(-5), { label, gridKw, solarKw }];
  db.lastSensorUpdate = now.toISOString();
  saveData();

  res.json({
    sensors: db.sensors,
    energyHistory: db.energyHistory,
    lastSensorUpdate: db.lastSensorUpdate,
  });
});

// Transport & Parking
app.get('/api/transport', (req, res) => {
  res.json({ parking: db.parking, shuttles: db.shuttles });
});

app.patch('/api/parking/:id', (req, res) => {
  const lot = db.parking.find((p) => p.id === req.params.id);
  if (!lot) return res.status(404).json({ error: 'Parking lot not found.' });

  const delta = Number(req.body.delta);
  if (!Number.isFinite(delta)) {
    return res.status(400).json({ error: 'Delta must be a valid number.' });
  }
  lot.occupied = clamp(Math.round(lot.occupied + delta), 0, lot.total);
  saveData();
  res.json(lot);
});

// Unknown API routes return JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`CampusPulse server running at http://localhost:${PORT}`);
});
