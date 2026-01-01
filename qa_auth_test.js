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

        if (data) {
            req.write(data);
        }
        req.end();
    });
}
const BASE_URL = 'http://localhost:5000/api/auth';

async function runAuthTests() {
    console.log('--- Starting Epic 1: Authentication Tests ---');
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

    // 1.1 Student Registration & Login
    console.log('\n--- 1.1 Student Login ---');
    const testStudent = {
        name: 'QA Student',
        email: 'qa_student@pucit.edu.pk',
        password: 'password123',
        role: 'student',
        studentId: 'QA-2024-001'
    };

    // Cleanup
    try { db.prepare('DELETE FROM users WHERE email = ?').run(testStudent.email); } catch (e) { }

    try {
        const regRes = await httpRequest(`${BASE_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify(testStudent));

        // Handle registration failure if user already exists (cleanup might have failed if file locked?)
        if (regRes.status === 400 && regRes.data.message === 'Email already registered') {
            console.log('[INFO] User already exists, proceeding to login test.');
        } else {
            assert(regRes.data.success, 'Student Registration should succeed');
        }

        const loginRes = await httpRequest(`${BASE_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify({ email: testStudent.email, password: testStudent.password }));
        assert(loginRes.data.success && loginRes.data.user.role === 'student', 'Student Login should succeed with correct role');
    } catch (e) { console.error('Error in student auth:', e); failed++; }

    // 1.1 Invalid Login
    try {
        const invRes = await httpRequest(`${BASE_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify({ email: testStudent.email, password: 'wrongpassword' }));
        assert(invRes.status === 401, 'Invalid password should return 401');
    } catch (e) { failed++; }

    // 1.2 Admin Login
    console.log('\n--- 1.2 Admin Login ---');
    try {
        const adminRes = await httpRequest(`${BASE_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify({ email: 'admin@system.com', password: 'password' }));
        assert(adminRes.data.success && adminRes.data.user.role === 'admin', 'Admin Login should succeed');
    } catch (e) { failed++; }

    // 1.3 Role Based Access & Validation
    console.log('\n--- 1.3 Role Validation ---');
    const badStudent = { ...testStudent, email: 'bad@gmail.com' };
    try {
        const badRes = await httpRequest(`${BASE_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, JSON.stringify(badStudent));
        assert((!badRes.data.success) && (badRes.status === 400 || badRes.status === 403), 'Student registration with non-pucit email should fail');
    } catch (e) { failed++; }

    console.log(`\nTests Completed. Passed: ${passed}, Failed: ${failed}`);
    try { db.prepare('DELETE FROM users WHERE email = ?').run(testStudent.email); } catch (e) { }
}

runAuthTests();
