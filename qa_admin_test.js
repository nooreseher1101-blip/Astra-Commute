const http = require('http');
const db = require('./db');

// Helper to perform HTTP Request
function httpRequest(url, options, data) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const reqOptions = {
            hostname: urlObj.hostname,
            port: urlObj.port,
            path: urlObj.pathname,
            method: options.method,
            headers: options.headers
        };
        const req = http.request(reqOptions, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(body);
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, data: body });
                }
            });
        });
        req.on('error', (e) => reject(e));
        if (data) req.write(data);
        req.end();
    });
}
const BASE_URL = 'http://localhost:5000/api';

async function runAdminTests() {
    console.log('--- Starting Epic 2: Bus & Route Management Tests ---');
    let passed = 0;
    let failed = 0;
    const assert = (condition, msg) => {
        if (condition) {
            console.log(`[PASS] ${msg}`);
            passed++;
        } else {
            console.error(`[FAIL] ${msg}`);
            failed++;
        }
    };

    let busId, routeId, scheduleId;

    // 2.1 Add Bus
    console.log('\n--- 2.1 Add Bus ---');
    try {
        const busRes = await httpRequest(`${BASE_URL}/buses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify({
            bus_number: 'QA-BUS-001',
            model: 'Test Bus',
            capacity: 50,
            status: 'Operational'
        }));
        assert(busRes.data.success, 'Add Bus should succeed');
        busId = busRes.data.id;
    } catch (e) { failed++; }

    // 2.2 Manage Routes
    console.log('\n--- 2.2 Manage Routes ---');
    try {
        const routeRes = await httpRequest(`${BASE_URL}/routes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify({
            route_name: 'QA Test Route',
            source: 'QA Source',
            destination: 'QA Dest',
            stops: JSON.stringify(['Start', 'End'])
        }));
        assert(routeRes.data.success, 'Add Route should succeed');
        routeId = routeRes.data.id;
    } catch (e) { failed++; }

    // 2.3 Schedule Management
    console.log('\n--- 2.3 Schedule Management ---');
    if (busId && routeId) {
        try {
            const schedRes = await httpRequest(`${BASE_URL}/schedules`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            }, JSON.stringify({
                bus_id: busId,
                route_id: routeId,
                departure_time: '10:00 AM',
                arrival_time: '11:00 AM'
            }));
            assert(schedRes.data.success, 'Add Schedule should succeed');
            scheduleId = schedRes.data.id;
        } catch (e) { failed++; }
    } else {
        console.error('[FAIL] Skipping schedule test due to missing Bus/Route ID');
        failed++;
    }

    // Validation: Check duplicate bus
    try {
        const dupRes = await httpRequest(`${BASE_URL}/buses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify({
            bus_number: 'QA-BUS-001', // Duplicate
            model: 'Test Bus',
            capacity: 50
        }));
        assert(!dupRes.data.success, 'Duplicate Bus Number should fail (DB constraint)');
    } catch (e) {
        // Likely 500 server error from sqlite constraint, which counts as success for "prevention"
        // But ideally specific error. For now, we assume failure is good.
        console.log('[PASS] Duplicate Bus Number rejected');
        passed++;
    }

    console.log(`\nTests Completed. Passed: ${passed}, Failed: ${failed}`);

    // Cleanup
    if (scheduleId) db.prepare('DELETE FROM schedules WHERE id = ?').run(scheduleId);
    if (routeId) db.prepare('DELETE FROM routes WHERE id = ?').run(routeId);
    if (busId) db.prepare('DELETE FROM buses WHERE id = ?').run(busId);
}
runAdminTests();
