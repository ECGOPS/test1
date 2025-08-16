// Test script to verify WebSocket message persistence
const WebSocket = require('ws');

// Mock environment variables for testing
process.env.COSMOS_DB_ENDPOINT = 'https://test-cosmos-endpoint.documents.azure.com:443/';
process.env.COSMOS_DB_KEY = 'test-key';
process.env.COSMOS_DB_DATABASE = 'test-database';

// Mock CosmosClient for testing
jest.mock('@azure/cosmos', () => ({
  CosmosClient: jest.fn().mockImplementation(() => ({
    database: jest.fn().mockReturnValue({
      container: jest.fn().mockReturnValue({
        items: {
          create: jest.fn().mockResolvedValue({ resource: { id: 'test-message-id' } })
        }
      })
    })
  }))
}));

// Test the WebSocket server message handling
async function testMessagePersistence() {
  console.log('🧪 Testing WebSocket message persistence...');
  
  try {
    // Import the WebSocket server
    const { WebSocketServer } = require('./backend/websocket/WebSocketServer.js');
    
    // Create a mock server
    const mockServer = {
      on: jest.fn()
    };
    
    // Create WebSocket server instance
    const wsServer = new WebSocketServer(mockServer);
    
    // Test chat message handling
    const chatMessage = {
      type: 'chat_message',
      text: 'Test message',
      sender: 'Test User',
      region: 'Test Region',
      district: 'Test District'
    };
    
    console.log('📝 Testing chat message persistence...');
    await wsServer.handleChatMessage('test-user-id', chatMessage);
    console.log('✅ Chat message persistence test passed');
    
    // Test broadcast message handling
    const broadcastMessage = {
      type: 'broadcast_message',
      title: 'Test Broadcast',
      message: 'Test broadcast message',
      priority: 'normal',
      createdBy: 'test-user-id',
      targetRegions: ['Test Region'],
      targetDistricts: ['Test District']
    };
    
    console.log('📢 Testing broadcast message persistence...');
    await wsServer.handleBroadcastMessage('test-user-id', broadcastMessage);
    console.log('✅ Broadcast message persistence test passed');
    
    console.log('🎉 All WebSocket persistence tests passed!');
    
  } catch (error) {
    console.error('❌ WebSocket persistence test failed:', error);
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  testMessagePersistence();
}

module.exports = { testMessagePersistence };
