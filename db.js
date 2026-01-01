const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new Database(dbPath, { verbose: console.log });

// Initialize database schema
const initDb = () => {
    // Users table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            password TEXT,
            name TEXT,
            role TEXT, -- 'student', 'admin', 'driver'
            email TEXT UNIQUE,
            student_id TEXT UNIQUE,
            license_number TEXT UNIQUE,
            is_verified INTEGER DEFAULT 1 -- Default 1 for students/admins, 0 for drivers (needs verification)
        )
    `).run();

    // Migration: Add email, license_number, and is_verified columns
    const tableInfo = db.pragma('table_info(users)');
    const hasEmail = tableInfo.some(column => column.name === 'email');
    const hasLicense = tableInfo.some(column => column.name === 'license_number');
    const hasVerified = tableInfo.some(column => column.name === 'is_verified');

    if (!hasEmail) {
        db.prepare('ALTER TABLE users ADD COLUMN email TEXT').run();
        db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)').run();
    }
    if (!hasLicense) {
        db.prepare('ALTER TABLE users ADD COLUMN license_number TEXT').run();
        db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_license_number ON users(license_number)').run();
    }
    if (!hasVerified) {
        db.prepare('ALTER TABLE users ADD COLUMN is_verified INTEGER DEFAULT 1').run();
        db.prepare("UPDATE users SET is_verified = 1 WHERE role != 'driver'").run();
    }

    // Buses table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS buses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bus_number TEXT UNIQUE,
            model TEXT,
            capacity INTEGER,
            status TEXT DEFAULT 'Operational', -- 'Operational', 'Maintenance', 'Delayed'
            driver_id INTEGER,
            route_id INTEGER,
            FOREIGN KEY (driver_id) REFERENCES users(id),
            FOREIGN KEY (route_id) REFERENCES routes(id)
        )
    `).run();

    // Migration for buses table
    const busTableInfo = db.pragma('table_info(buses)');
    const hasDriverId = busTableInfo.some(column => column.name === 'driver_id');
    const hasRouteId = busTableInfo.some(column => column.name === 'route_id');

    if (!hasDriverId) {
        db.prepare('ALTER TABLE buses ADD COLUMN driver_id INTEGER').run();
    }
    if (!hasRouteId) {
        db.prepare('ALTER TABLE buses ADD COLUMN route_id INTEGER').run();
    }

    // Routes table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS routes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            route_name TEXT,
            source TEXT,
            destination TEXT,
            stops TEXT -- JSON string of stops
        )
    `).run();

    // Schedules table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS schedules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bus_id INTEGER,
            route_id INTEGER,
            departure_time TEXT,
            arrival_time TEXT,
            available_seats INTEGER,
            FOREIGN KEY (bus_id) REFERENCES buses(id),
            FOREIGN KEY (route_id) REFERENCES routes(id)
        )
    `).run();

    const schedTableInfo = db.pragma('table_info(schedules)');
    const hasArrivalTime = schedTableInfo.some(column => column.name === 'arrival_time');
    const hasAvailableSeats = schedTableInfo.some(column => column.name === 'available_seats');

    if (!hasArrivalTime) {
        db.prepare('ALTER TABLE schedules ADD COLUMN arrival_time TEXT').run();
    }
    if (!hasAvailableSeats) {
        db.prepare('ALTER TABLE schedules ADD COLUMN available_seats INTEGER').run();
        // Update existing schedules to use bus capacity
        db.prepare(`
            UPDATE schedules 
            SET available_seats = (
                SELECT capacity FROM buses WHERE buses.id = schedules.bus_id
            )
            WHERE available_seats IS NULL
        `).run();
    }

    // Bookings table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT,
            schedule_id INTEGER,
            pickup_stop TEXT,
            seat_number TEXT,
            booking_time DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (schedule_id) REFERENCES schedules(id)
        )
    `).run();

    // Migration for bookings table
    const bookingTableInfo = db.pragma('table_info(bookings)');
    if (!bookingTableInfo.some(column => column.name === 'pickup_stop')) {
        db.prepare('ALTER TABLE bookings ADD COLUMN pickup_stop TEXT').run();
    }
    if (!bookingTableInfo.some(column => column.name === 'travel_date')) {
        db.prepare("ALTER TABLE bookings ADD COLUMN travel_date TEXT DEFAULT (date('now'))").run();
    }

    // Notifications table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_role TEXT, -- 'student', 'admin', 'driver' or 'all'
            message TEXT,
            type TEXT, -- 'delay', 'info', 'breakdown'
            is_read INTEGER DEFAULT 0,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `).run();

    // Driver Assignments table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            driver_id INTEGER,
            bus_id INTEGER,
            schedule_id INTEGER,
            current_location TEXT,
            current_stop_index INTEGER DEFAULT 0,
            last_update DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (driver_id) REFERENCES users(id),
            FOREIGN KEY (bus_id) REFERENCES buses(id),
            FOREIGN KEY (schedule_id) REFERENCES schedules(id)
        )
    `).run();

    // Migration for assignments table
    const assignTableInfo = db.pragma('table_info(assignments)');
    if (!assignTableInfo.some(column => column.name === 'current_stop_index')) {
        db.prepare('ALTER TABLE assignments ADD COLUMN current_stop_index INTEGER DEFAULT 0').run();
        db.prepare('ALTER TABLE assignments ADD COLUMN last_update DATETIME DEFAULT CURRENT_TIMESTAMP').run();
    }
    if (!assignTableInfo.some(column => column.name === 'latitude')) {
        db.prepare('ALTER TABLE assignments ADD COLUMN latitude REAL').run();
        db.prepare('ALTER TABLE assignments ADD COLUMN longitude REAL').run();
    }

    // Feedback table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS feedback (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT,
            category TEXT,
            comment TEXT,
            rating INTEGER,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `).run();

    // Alerts table
    db.prepare(`
        CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type TEXT, -- 'delay', 'breakdown', 'anomaly', 'maintenance'
            severity TEXT, -- 'high', 'medium', 'low'
            message TEXT,
            details TEXT,
            resolved INTEGER DEFAULT 0,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `).run();

    console.log('Database initialized successfully.');
};

// Seed initial data if tables are empty
const seedDb = () => {
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
    if (userCount === 0) {
        // Seed Users
        const insertUser = db.prepare('INSERT INTO users (email, password, name, role, student_id) VALUES (?, ?, ?, ?, ?)');
        insertUser.run('student@pucit.edu.pk', 'password', 'John Smith', 'student', 'STU-2024-001');
        insertUser.run('admin@system.com', 'password', 'Admin User', 'admin', null);
        insertUser.run('driver@system.com', 'password', 'Michael Johnson', 'driver', null);
        insertUser.run('driver2@system.com', 'password', 'Robert Davis', 'driver', null);

        // Seed Buses
        const insertBus = db.prepare('INSERT INTO buses (bus_number, model, capacity, status) VALUES (?, ?, ?, ?)');
        insertBus.run('B001', 'Volvo 9700', 45, 'Operational');
        insertBus.run('B003', 'Scania Touring', 50, 'Operational');
        insertBus.run('B004', 'MAN Lion Coach', 45, 'Operational');
        insertBus.run('B006', 'Mercedes-Benz Travego', 40, 'Operational');
        insertBus.run('B007', 'Volvo 9900', 45, 'Operational');
        insertBus.run('B002', 'Irizar i6', 45, 'Maintenance');

        // Seed Routes
        const insertRoute = db.prepare('INSERT INTO routes (route_name, source, destination, stops) VALUES (?, ?, ?, ?)');
        insertRoute.run('Main Campus Loop', 'Gate 1', 'Gate 1', JSON.stringify(['Gate 1', 'Library', 'Engineering', 'Cafeteria', 'Admin Building', 'Gate 1']));
        insertRoute.run('Residence Hall Route', 'Dorm A', 'Dorm C', JSON.stringify(['Dorm A', 'Dorm B', 'Dorm C', 'Campus Hub']));
        insertRoute.run('Sports Complex Express', 'Main Gate', 'Gym', JSON.stringify(['Main Gate', 'Auditiorium', 'Gym']));
        insertRoute.run('Library Shuttle', 'North Parking', 'Library', JSON.stringify(['North Parking', 'Library']));
        insertRoute.run('Medical Center Route', 'Campus Hub', 'Hospital', JSON.stringify(['Campus Hub', 'Science Wing', 'Hospital']));

        // Seed Schedules
        const insertSchedule = db.prepare('INSERT INTO schedules (bus_id, route_id, departure_time, available_seats) VALUES (?, ?, ?, ?)');
        insertSchedule.run(1, 1, '08:00 AM', 12); // B001, Main Campus Loop
        insertSchedule.run(2, 2, '08:15 AM', 8);  // B003, Residence Hall Route
        insertSchedule.run(3, 3, '08:30 AM', 0);  // B004, Sports Complex Express
        insertSchedule.run(4, 4, '09:00 AM', 22); // B006, Library Shuttle
        insertSchedule.run(5, 1, '09:30 AM', 35); // B007, Main Campus Loop
        insertSchedule.run(1, 5, '10:00 AM', 18); // B001, Medical Center Route

        // Seed Notifications
        const insertNotification = db.prepare('INSERT INTO notifications (user_role, message, type) VALUES (?, ?, ?)');
        insertNotification.run('student', 'Bus B003 is running 10 minutes late due to traffic', 'delay');
        insertNotification.run('student', 'Your booking for 08:00 AM has been confirmed', 'info');
        insertNotification.run('student', 'Bus B002 is temporarily out of service for maintenance', 'breakdown');
        insertNotification.run('student', 'New route added: Medical Center Express', 'info');

        // Seed Assignments
        const insertAssignment = db.prepare('INSERT INTO assignments (driver_id, bus_id, schedule_id, current_location) VALUES (?, ?, ?, ?)');
        insertAssignment.run(3, 1, 1, 'Engineering Building');

        console.log('Database seeded with exhaustive mock data.');
    }
};

initDb();
seedDb();

module.exports = db;
