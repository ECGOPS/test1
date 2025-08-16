const WebSocket = require('ws');

console.log('🔗 Testing Azure WebSocket Connection...');
console.log('URL: wss://ecg-nms-backend.azurewebsites.net');

const ws = new WebSocket('wss://ecg-nms-backend.azurewebsites.net?userId=test-verification&region=Ashanti&district=Kumasi');

ws.on('open', function open() {
    console.log('✅ WebSocket connection established to Azure!');
    console.log('🌐 WebSocket server is running on Azure');
    
    // Send a test message
    const testMessage = {
        type: 'chat_message',
        text: 'Verification test message',
        sender: 'Verification Bot',
        region: 'Ashanti',
        district: 'Kumasi'
    };
    
    ws.send(JSON.stringify(testMessage));
    console.log('📤 Sent test message:', testMessage);
    
    // Close after 5 seconds
    setTimeout(() => {
        console.log('🔌 Closing connection...');
        ws.close();
    }, 5000);
});

ws.on('message', function message(data) {
    try {
        const parsed = JSON.parse(data);
        console.log('📨 Received from Azure:', parsed);
    } catch (error) {
        console.log('📨 Received raw data:', data.toString());
    }
});

ws.on('close', function close(code, reason) {
    console.log(`🔌 Connection closed: Code ${code}, Reason: ${reason || 'None'}`);
    console.log('✅ Verification complete!');
});

ws.on('error', function error(err) {
    console.error('❌ WebSocket error:', err.message);
    console.log('❌ WebSocket server might not be running on Azure');
});

// Timeout after 10 seconds
setTimeout(() => {
    if (ws.readyState === WebSocket.CONNECTING) {
        console.log('⏰ Connection timeout - WebSocket server might not be responding');
        ws.terminate();
    }
}, 10000);
