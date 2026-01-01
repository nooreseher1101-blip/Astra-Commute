const http = require('http');
const db = require('./db');

function httpRequest(url, options, data) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const reqOptions = {
            hostname: urlObj.hostname,
            port: urlObj.port,
            path: urlObj.pathname,
            method: options.method,
            headers: { 'Content-Type': 'application/json', ...options.headers }
        };
        const req = http.request(reqOptions, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, data: JSON.parse(body) }); }
                catch (e) { resolve({ status: res.statusCode, data: body }); }
            });
        });
        req.on('error', reject);
        if (data) req.write(data);
        req.end();
    });
}

const BASE_URL = 'http://localhost:5000/api';

async function verifyFixes() {
    console.log('--- Verifying Admin Features & Fixes ---');

    // 1. Verify Arrival Time Persistence
    console.log('\n1. Verifying Arrival Time Edit...');
    try {
        const busId = db.prepare("INSERT INTO buses (bus_number, model, capacity) VALUES (?, ?, ?)").run('VERIFY-BUS', 'Fix Model', 50).lastInsertRowid;
        const routeId = db.prepare("INSERT INTO routes (route_name, source, destination) VALUES (?, ?, ?)").run('VERIFY-ROUTE', 'A', 'B').lastInsertRowid;
        const schedId = db.prepare("INSERT INTO schedules (bus_id, route_id, departure_time, arrival_time) VALUES (?, ?, ?, ?)").run(busId, routeId, '10:00 AM', '11:00 AM').lastInsertRowid;

        const updateRes = await httpRequest(`${BASE_URL}/schedules/${schedId}`, {
            method: 'PUT'
        }, JSON.stringify({
            bus_id: busId,
            route_id: routeId,
            departure_time: '10:00 AM',
            arrival_time: '11:30 AM' // Updated
        }));

        const updatedSched = db.prepare("SELECT arrival_time FROM schedules WHERE id = ?").get(schedId);
        if (updatedSched.arrival_time === '11:30 AM') {
            console.log('[PASS] Arrival Time updated successfully.');
        } else {
            console.error(`[FAIL] Arrival Time not updated. Got: ${updatedSched.arrival_time}`);
        }

        // 2. Verify Bus Assignments
        console.log('\n2. Verifying Bus Assignment Fields...');
        const driverId = db.prepare("INSERT INTO users (name, role, email, is_verified) VALUES (?, ?, ?, ?)").run('Test Driver', 'driver', 'test-driver@bus.com', 1).lastInsertRowid;

        const busUpdateRes = await httpRequest(`${BASE_URL}/buses/${busId}`, {
            method: 'PUT'
        }, JSON.stringify({
            bus_number: 'VERIFY-BUS',
            model: 'Fix Model',
            capacity: 50,
            status: 'Operational',
            driver_id: driverId,
            route_id: routeId
        }));

        const updatedBus = db.prepare("SELECT driver_id, route_id FROM buses WHERE id = ?").get(busId);
        if (updatedBus.driver_id === driverId && updatedBus.route_id === routeId) {
            console.log('[PASS] Driver and Route assigned to bus successfully.');
        } else {
            console.error('[FAIL] Bus assignments failed.');
        }

        // Cleanup
        db.prepare('DELETE FROM schedules WHERE id = ?').run(schedId);
        db.prepare('DELETE FROM routes WHERE id = ?').run(routeId);
        db.prepare('DELETE FROM buses WHERE id = ?').run(busId);
        db.prepare('DELETE FROM users WHERE id = ?').run(driverId);

    } catch (e) { console.error('Verification failed:', e); }
}

verifyFixes();
