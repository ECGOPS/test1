const WebSocket = require('ws');

console.log('🔗 Testing Local WebSocket Connection...');
console.log('URL: ws://localhost:8080');

const ws = new WebSocket('ws://localhost:8080?userId=test-user-001&region=Ashanti&district=Kumasi');

ws.on('open', function open() {
    console.log('✅ WebSocket connection established to local backend!');
    console.log('🌐 Local WebSocket server is running on port 8080');
    
    // Send a test chat message
    const testChatMessage = {
        type: 'chat_message',
        text: 'Test chat message from local test',
        sender: 'Test User',
        region: 'Ashanti',
        district: 'Kumasi'
    };
    
    ws.send(JSON.stringify(testChatMessage));
    console.log('📤 Sent test chat message:', testChatMessage);
    
    // Wait a bit and send a broadcast message
    setTimeout(() => {
        const testBroadcastMessage = {
            type: 'broadcast_message',
            title: 'Test Broadcast',
            message: 'This is a test broadcast message',
            priority: 'normal',
            createdBy: 'test-user-001',
            targetRegions: ['Ashanti'],
            targetDistricts: ['Kumasi']
        };
        
        ws.send(JSON.stringify(testBroadcastMessage));
        console.log('📢 Sent test broadcast message:', testBroadcastMessage);
    }, 1000);
    
    // Request initial messages
    setTimeout(() => {
        const initialMessagesRequest = {
            type: 'request_initial_messages'
        };
        
        ws.send(JSON.stringify(initialMessagesRequest));
        console.log('📥 Requested initial messages');
    }, 2000);
    
    // Request initial broadcasts
    setTimeout(() => {
        const initialBroadcastsRequest = {
            type: 'request_initial_broadcasts'
        };
        
        ws.send(JSON.stringify(initialBroadcastsRequest));
        console.log('📥 Requested initial broadcasts');
    }, 3000);
    
    // Close after 8 seconds
    setTimeout(() => {
        console.log('🔌 Closing connection...');
        ws.close();
    }, 8000);
});

ws.on('message', function message(data) {
    try {
        const parsed = JSON.parse(data);
        console.log('📨 Received from local backend:', parsed);
        
        // Handle different message types
        switch (parsed.type) {
            case 'connected':
                console.log('✅ Connection confirmed by server');
                break;
            case 'initial_messages':
                console.log(`📚 Received ${parsed.messages ? parsed.messages.length : 0} initial chat messages`);
                break;
            case 'initial_broadcasts':
                console.log(`📢 Received ${parsed.messages ? parsed.messages.length : 0} initial broadcast messages`);
                break;
            case 'chat_message':
                console.log('💬 Chat message echoed back:', parsed.text);
                break;
            case 'broadcast_message':
                console.log('📢 Broadcast message echoed back:', parsed.message);
                break;
            default:
                console.log('📨 Other message type:', parsed.type);
        }
    } catch (error) {
        console.log('📨 Received raw data:', data.toString());
    }
});

ws.on('close', function close(code, reason) {
    console.log(`🔌 Connection closed: Code ${code}, Reason: ${reason || 'None'}`);
    console.log('✅ Local WebSocket test complete!');
});

ws.on('error', function error(err) {
    console.error('❌ WebSocket error:', err.message);
    console.log('❌ Local WebSocket server might not be running');
    console.log('💡 Make sure to start the backend server first with: cd backend && node app.js');
});

// Timeout after 15 seconds
setTimeout(() => {
    if (ws.readyState === WebSocket.CONNECTING) {
        console.log('⏰ Connection timeout - Local WebSocket server might not be responding');
        console.log('💡 Make sure the backend is running on port 8080');
        ws.terminate();
    }
}, 15000);
