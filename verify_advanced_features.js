const http = require('http');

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

async function verifyAdvancedFeatures() {
    console.log('--- Verifying Advanced Tracking & Stop Features ---');

    try {
        // 1. Verify Schedules include Stops
        console.log('\n1. Verifying Schedules with Stops...');
        const schedRes = await httpRequest(`${BASE_URL}/buses/schedules`, { method: 'GET' });
        if (schedRes.status === 200 && Array.isArray(schedRes.data) && schedRes.data[0].stops) {
            console.log('[PASS] Schedules now include stops.');
        } else {
            console.error('[FAIL] Schedules missing stops column.');
        }

        // 2. Verify Booking with Pickup Stop
        console.log('\n2. Verifying Booking with Pickup Stop...');
        const studentId = 'STU-VERIFY';
        const scheduleId = schedRes.data[0].id;
        const pickupStop = schedRes.data[0].stops[0];

        const bookingRes = await httpRequest(`${BASE_URL}/bookings`, {
            method: 'POST'
        }, JSON.stringify({ studentId, scheduleId, pickupStop }));

        if (bookingRes.status === 200 && bookingRes.data.success) {
            console.log('[PASS] Booking with pickup stop successful.');
        } else {
            console.error('[FAIL] Booking failed:', bookingRes.data);
        }

        // 3. Verify GPS Simulation
        console.log('\n3. Verifying GPS Simulation...');
        const trackingRes = await httpRequest(`${BASE_URL}/buses/tracking`, { method: 'GET' });
        if (trackingRes.data.length > 0) {
            const busId = trackingRes.data[0].busId;
            const simRes = await httpRequest(`${BASE_URL}/buses/simulate-gps`, {
                method: 'POST'
            }, JSON.stringify({ busId }));

            if (simRes.status === 200 && simRes.data.success) {
                console.log(`[PASS] GPS Simulation moved bus to: ${simRes.data.currentLocation}`);
            } else {
                console.error('[FAIL] GPS Simulation failed.');
            }
        } else {
            console.log('[SKIP] No operational buses for tracking simulation.');
        }

    } catch (e) {
        console.error('Verification failed:', e);
    }
}

verifyAdvancedFeatures();
