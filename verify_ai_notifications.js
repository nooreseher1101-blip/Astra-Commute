// Using native fetch available in Node.js 18+

// Since node-fetch might not be installed, I'll use a simple script that can be run with node
// and assume the server is running.

async function testAINotifications() {
    console.log('--- Testing AI Notification System ---');
    try {
        const response = await fetch('http://localhost:5000/api/ai/process-delays', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });

        const data = await response.json();
        console.log('AI Response:', JSON.stringify(data, null, 2));

        if (data.success) {
            console.log('\n--- Checking Notifications in DB ---');
            const dbResponse = await fetch('http://localhost:5000/api/notifications');
            const notifications = await dbResponse.json();

            const aiNotifications = notifications.filter(n => n.type === 'delay' && n.message.includes('Bus'));
            console.log(`Found ${aiNotifications.length} AI notifications:`);
            aiNotifications.slice(0, 3).forEach(n => console.log(`- ${n.message}`));
        }
    } catch (err) {
        console.error('Test Failed:', err.message);
        console.log('Make sure the server is running on http://localhost:5000');
    }
}

testAINotifications();
