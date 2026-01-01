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

async function runMiscTests() {
    console.log('--- Starting Epic 5, 6, 7, 8: Misc Features Tests ---');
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

    // Epic 5: Tracking
    console.log('\n--- 5.1 Tracking API ---');
    try {
        const res = await httpRequest(`${BASE_URL}/buses/tracking`, { method: 'GET' });
        assert(Array.isArray(res.data), 'Tracking API returns array');
        if (res.data.length > 0) {
            assert(res.data[0].currentLocation, 'Tracking data includes location');
        } else {
            console.log('[INFO] No active tracking data (acceptable if empty)');
        }
    } catch (e) { failed++; }

    // Epic 6: Notifications
    console.log('\n--- 6.1 Notifications API ---');
    try {
        const res = await httpRequest(`${BASE_URL}/notifications/student`, { method: 'GET' });
        assert(Array.isArray(res.data), 'Notifications API returns array');
        // Mark as read
        if (res.data.length > 0) {
            const notifId = res.data[0].id;
            const readRes = await httpRequest(`${BASE_URL}/notifications/${notifId}/read`, { method: 'PUT' });
            assert(readRes.data.success, 'Mark notification read succeeds');
        }
    } catch (e) { failed++; }

    // Epic 7: Feedback
    console.log('\n--- 7.1 Feedback Submission ---');
    try {
        // Test Rating Only
        const rateRes = await httpRequest(`${BASE_URL}/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify({ studentId: 'QA-STU', rating: 5, category: '', comment: '' }));
        assert(rateRes.data.success, 'Feedback with Rating only succeeds');

        // Test Comment Only
        const comRes = await httpRequest(`${BASE_URL}/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify({ studentId: 'QA-STU', rating: 0, category: 'Other', comment: 'Just a comment' }));
        assert(comRes.data.success, 'Feedback with Comment only succeeds');

    } catch (e) { failed++; }

    // Epic 8: Analytics
    console.log('\n--- 8.1 Analytics API ---');
    try {
        const statsRes = await httpRequest(`${BASE_URL}/admin/stats`, { method: 'GET' });
        assert(typeof statsRes.data.busCount === 'number', 'Stats returns valid counts');

        const actRes = await httpRequest(`${BASE_URL}/admin/activity`, { method: 'GET' });
        assert(Array.isArray(actRes.data), 'Activity log returns array');
    } catch (e) { failed++; }

    console.log(`\nTests Completed. Passed: ${passed}, Failed: ${failed}`);
}

runMiscTests();
