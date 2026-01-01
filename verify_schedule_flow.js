const db = require('./db');

// 1. Create a Test Bus
const busResult = db.prepare("INSERT INTO buses (bus_number, model, capacity, status) VALUES (?, ?, ?, ?)").run('TEST-BUS-999', 'Test Model', 50, 'Operational');
const busId = busResult.lastInsertRowid;
console.log(`Created Bus ID: ${busId}`);

// 2. Create a Test Route
const routeResult = db.prepare("INSERT INTO routes (route_name, source, destination, stops) VALUES (?, ?, ?, ?)").run('Test Route', 'A', 'B', '["A", "B"]');
const routeId = routeResult.lastInsertRowid;
console.log(`Created Route ID: ${routeId}`);

// 3. Create a Schedule (Simulating Admin action)
// Note: Logic in route POST handles capacity lookup, but here we do raw Insert
const scheduleResult = db.prepare("INSERT INTO schedules (bus_id, route_id, departure_time, available_seats) VALUES (?, ?, ?, ?)").run(busId, routeId, '12:00 PM', 50);
const scheduleId = scheduleResult.lastInsertRowid;
console.log(`Created Schedule ID: ${scheduleId}`);

// 4. Verify Student API Query (Logic from buses.js /schedules)
const studentView = db.prepare(`
    SELECT s.id, b.bus_number as busNumber, r.route_name as route, s.departure_time as departureTime
    FROM schedules s
    JOIN buses b ON s.bus_id = b.id
    JOIN routes r ON s.route_id = r.id
    WHERE s.id = ?
`).get(scheduleId);

console.log('Student View Result:', studentView);

if (studentView && studentView.busNumber === 'TEST-BUS-999') {
    console.log('Verification SUCCESS: Schedule is visible to students.');
} else {
    console.error('Verification FAILED: Schedule not found in student view.');
}

// Cleanup
db.prepare('DELETE FROM schedules WHERE id = ?').run(scheduleId);
db.prepare('DELETE FROM routes WHERE id = ?').run(routeId);
db.prepare('DELETE FROM buses WHERE id = ?').run(busId);
