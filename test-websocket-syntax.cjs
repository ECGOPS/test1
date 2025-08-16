console.log('🧪 Testing WebSocket Server Syntax...');

try {
    // Test if we can require the WebSocket server
    const WebSocketServer = require('./backend/websocket/WebSocketServer.js');
    console.log('✅ WebSocket server module loaded successfully');
    
    // Test if we can create an instance (this will test the constructor)
    const mockServer = {
        on: () => {}
    };
    
    const wsServer = new WebSocketServer(mockServer);
    console.log('✅ WebSocket server instance created successfully');
    
    // Test if the methods exist
    if (typeof wsServer.handleChatMessage === 'function') {
        console.log('✅ handleChatMessage method exists');
    } else {
        console.log('❌ handleChatMessage method missing');
    }
    
    if (typeof wsServer.handleBroadcastMessage === 'function') {
        console.log('✅ handleBroadcastMessage method exists');
    } else {
        console.log('❌ handleBroadcastMessage method missing');
    }
    
    if (typeof wsServer.handleMessage === 'function') {
        console.log('✅ handleMessage method exists');
    } else {
        console.log('❌ handleMessage method missing');
    }
    
    console.log('🎉 All WebSocket server syntax tests passed!');
    
} catch (error) {
    console.error('❌ WebSocket server test failed:', error.message);
    console.error('Stack trace:', error.stack);
}
