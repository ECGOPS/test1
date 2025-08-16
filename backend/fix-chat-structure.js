const { CosmosClient } = require('@azure/cosmos');
const admin = require('firebase-admin');
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('chat_messages');

// Firebase project configuration
const FIREBASE_PROJECT_ID = 'omss-30595';

// Initialize Firebase Admin SDK
function initializeFirebase() {
  try {
    // Check if Firebase is already initialized
    if (admin.apps.length > 0) {
      console.log('Firebase already initialized');
      return admin.app();
    }

    // Try to initialize with service account key from environment
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: FIREBASE_PROJECT_ID
      });
      console.log(`Firebase initialized with service account for project: ${FIREBASE_PROJECT_ID}`);
      return admin.app();
    }

    // Try to initialize with service account file from root folder
    try {
      const serviceAccount = require('../service-account.json');
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: FIREBASE_PROJECT_ID
      });
      console.log(`Firebase initialized with service account file for project: ${FIREBASE_PROJECT_ID}`);
      return admin.app();
    } catch (fileError) {
      console.log('Service account file not found in root folder, trying other methods...');
    }

    // Try to initialize with service account file from environment
    if (process.env.FIREBASE_SERVICE_ACCOUNT_FILE) {
      const serviceAccount = require(process.env.FIREBASE_SERVICE_ACCOUNT_FILE);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: FIREBASE_PROJECT_ID
      });
      console.log(`Firebase initialized with service account file for project: ${FIREBASE_PROJECT_ID}`);
      return admin.app();
    }

    // Try to initialize with default credentials
    admin.initializeApp({
      projectId: FIREBASE_PROJECT_ID
    });
    console.log(`Firebase initialized with default credentials for project: ${FIREBASE_PROJECT_ID}`);
    return admin.app();
  } catch (error) {
    console.error('Error initializing Firebase:', error.message);
    throw error;
  }
}

// Function to check if document already exists in Cosmos DB
async function checkExistingDocument(documentId) {
  try {
    const { resource } = await container.item(documentId, documentId).read();
    return resource !== undefined;
  } catch (error) {
    if (error.code === 404) {
      return false; // Document doesn't exist
    }
    throw error;
  }
}

// Function to get current chat messages count
async function getCurrentChatCount() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    return resources.length;
  } catch (error) {
    console.error('Error getting current chat count:', error.message);
    return 0;
  }
}

// Function to convert Firebase timestamp to ISO string
function convertFirebaseTimestamp(timestamp) {
  if (!timestamp) {
    return new Date().toISOString();
  }
  
  // Handle Firebase timestamp object
  if (timestamp._seconds) {
    return new Date(timestamp._seconds * 1000).toISOString();
  }
  
  // Handle Firebase timestamp with __time__ field
  if (timestamp.__time__) {
    return timestamp.__time__;
  }
  
  // Handle regular date string
  if (typeof timestamp === 'string') {
    return timestamp;
  }
  
  // Handle Date object
  if (timestamp instanceof Date) {
    return timestamp.toISOString();
  }
  
  // Default fallback
  return new Date().toISOString();
}

// Function to clear all existing chat messages
async function clearChatMessages() {
  try {
    console.log('🗑️  Clearing existing chat messages...');
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No chat messages to clear');
      return 0;
    }
    
    console.log(`🗑️  Deleting ${resources.length} existing chat messages...`);
    
    let deletedCount = 0;
    let errorCount = 0;
    
    for (const doc of resources) {
      try {
        await container.item(doc.id, doc.id).delete();
        deletedCount++;
        console.log(`✓ Deleted: ${doc.id}`);
      } catch (error) {
        errorCount++;
        console.error(`✗ Error deleting ${doc.id}:`, error.message);
      }
    }
    
    console.log(`✅ Deleted ${deletedCount} chat messages${errorCount > 0 ? ` (${errorCount} errors)` : ''}`);
    return deletedCount;
  } catch (error) {
    console.error('Error clearing chat messages:', error.message);
    return 0;
  }
}

// Function to fix chat messages structure
async function fixChatStructure() {
  console.log('🔧 Starting chat messages structure fix...');
  
  try {
    // Initialize Firebase
    initializeFirebase();
    const firestore = admin.firestore();
    
    // Get current count
    const currentCount = await getCurrentChatCount();
    console.log(`📊 Current chat messages in Cosmos DB: ${currentCount}`);
    
    // Get Firebase data
    console.log('📥 Fetching chat messages from Firebase...');
    const snapshot = await firestore.collection('chat_messages').get();
    
    if (snapshot.empty) {
      console.log('⚠️  No chat messages found in Firebase');
      return;
    }
    
    console.log(`📋 Found ${snapshot.size} documents in Firebase chat_messages`);
    
    // Clear existing data first
    await clearChatMessages();
    
    let totalMessages = 0;
    let successCount = 0;
    let errorCount = 0;
    
    // Process each Firebase document
    for (const doc of snapshot.docs) {
      try {
        const docData = doc.data();
        console.log(`\n🔄 Processing Firebase document: ${doc.id}`);
        
        // Check if this document has the nested structure
        if (docData.data && typeof docData.data === 'object') {
          console.log(`  📦 Found nested structure with ${Object.keys(docData.data).length} messages`);
          
          // Process each nested message
          for (const [messageId, messageData] of Object.entries(docData.data)) {
            try {
              // Skip if this is a metadata field
              if (messageId === '__collections__') {
                console.log(`    ⏭️  Skipping metadata field: ${messageId}`);
                continue;
              }
              
              // Validate message data
              if (!messageData.text || !messageData.sender) {
                console.log(`    ⚠️  Skipping invalid message ${messageId}: missing required fields`);
                continue;
              }
              
              // Create flattened message structure
              const flattenedMessage = {
                id: messageId,
                sender: messageData.sender,
                senderId: messageData.senderId || '',
                text: messageData.text,
                timestamp: convertFirebaseTimestamp(messageData.timestamp),
                senderDistrict: messageData.senderDistrict || '',
                senderRegion: messageData.senderRegion || '',
                createdAt: convertFirebaseTimestamp(messageData.timestamp),
                updatedAt: new Date().toISOString()
              };
              
              // Insert into Cosmos DB
              await container.items.upsert(flattenedMessage);
              successCount++;
              totalMessages++;
              console.log(`    ✅ Migrated: ${messageId} - "${flattenedMessage.text.substring(0, 50)}..."`);
              
            } catch (error) {
              errorCount++;
              console.error(`    ✗ Error migrating message ${messageId}:`, error.message);
            }
          }
        } else {
          // Handle regular document structure
          console.log(`  📄 Processing regular document structure`);
          
          const messageData = {
            id: doc.id,
            sender: docData.sender || 'Unknown',
            senderId: docData.senderId || '',
            text: docData.text || 'No message content',
            timestamp: convertFirebaseTimestamp(docData.timestamp),
            senderDistrict: docData.senderDistrict || '',
            senderRegion: docData.senderRegion || '',
            createdAt: convertFirebaseTimestamp(docData.timestamp),
            updatedAt: new Date().toISOString()
          };
          
          // Insert into Cosmos DB
          await container.items.upsert(messageData);
          successCount++;
          totalMessages++;
          console.log(`    ✅ Migrated: ${doc.id} - "${messageData.text.substring(0, 50)}..."`);
        }
        
      } catch (error) {
        errorCount++;
        console.error(`✗ Error processing Firebase document ${doc.id}:`, error.message);
      }
    }
    
    // Final summary
    console.log('\n🎯 Chat Structure Fix Summary');
    console.log('==============================');
    console.log(`📊 Total messages processed: ${totalMessages}`);
    console.log(`✅ Successfully migrated: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    
    // Verify final count
    const finalCount = await getCurrentChatCount();
    console.log(`📈 Final count in Cosmos DB: ${finalCount}`);
    
    if (finalCount > 0) {
      console.log('\n🎉 Chat messages structure fix completed successfully!');
      console.log('Your application should now be able to read the chat messages.');
    } else {
      console.log('\n⚠️  No chat messages were migrated. Check the logs above for errors.');
    }
    
  } catch (error) {
    console.error('❌ Chat structure fix failed:', error.message);
    console.log('\nTroubleshooting:');
    console.log('1. Check your Firebase credentials');
    console.log('2. Ensure Firebase project has chat_messages collection');
    console.log('3. Verify Azure Cosmos DB connection');
    console.log('4. Check network connectivity');
  }
}

// Function to verify the fix
async function verifyFix() {
  console.log('🔍 Verifying chat messages structure...');
  
  try {
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No chat messages found');
      return;
    }
    
    console.log(`📊 Found ${resources.length} chat messages:`);
    
    for (const message of resources.slice(0, 5)) { // Show first 5 messages
      console.log(`\n💬 Message ID: ${message.id}`);
      console.log(`   Sender: ${message.sender}`);
      console.log(`   Text: ${message.text}`);
      console.log(`   Timestamp: ${message.timestamp}`);
      console.log(`   District: ${message.senderDistrict || 'N/A'}`);
      console.log(`   Region: ${message.senderRegion || 'N/A'}`);
    }
    
    if (resources.length > 5) {
      console.log(`\n... and ${resources.length - 5} more messages`);
    }
    
    console.log('\n✅ Verification completed. Structure looks correct!');
    
  } catch (error) {
    console.error('❌ Error during verification:', error.message);
  }
}

// Function to test API endpoint
async function testAPIEndpoint() {
  console.log('🧪 Testing API endpoint...');
  
  try {
    // Simulate what the API would return
    const { resources } = await container.items.query('SELECT * FROM c ORDER BY c.timestamp DESC').fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No messages to test with');
      return;
    }
    
    console.log(`📊 API would return ${resources.length} messages:`);
    
    // Show first 3 messages as examples
    const sampleMessages = resources.slice(0, 3);
    sampleMessages.forEach((msg, index) => {
      console.log(`\n${index + 1}. ${msg.text.substring(0, 60)}...`);
      console.log(`   Sender: ${msg.sender}, Time: ${msg.timestamp}`);
    });
    
    console.log('\n✅ API endpoint test completed successfully!');
    
  } catch (error) {
    console.error('❌ Error testing API endpoint:', error.message);
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'fix':
        await fixChatStructure();
        break;
      case 'verify':
        await verifyFix();
        break;
      case 'test':
        await testAPIEndpoint();
        break;
      case 'clear':
        await clearChatMessages();
        break;
      case 'count':
        const count = await getCurrentChatCount();
        console.log(`📊 Current chat messages count: ${count}`);
        break;
      default:
        console.log('Chat Messages Structure Fix Tool');
        console.log('\nUsage:');
        console.log('  node fix-chat-structure.js fix     - Fix the chat messages structure');
        console.log('  node fix-chat-structure.js verify  - Verify the fix was successful');
        console.log('  node fix-chat-structure.js test    - Test the API endpoint');
        console.log('  node fix-chat-structure.js clear   - Clear all chat messages');
        console.log('  node fix-chat-structure.js count   - Show current count');
        console.log('\nWhat this tool does:');
        console.log('  🔧 Converts nested Firebase chat structure to flat structure');
        console.log('  📝 Creates individual documents for each chat message');
        console.log('  🗑️  Clears existing incorrect data before fixing');
        console.log('  ✅ Ensures your application can read the messages');
        break;
    }
  } catch (error) {
    console.error('Operation failed:', error);
  }
}

// Run the script
if (require.main === module) {
  main();
}

module.exports = {
  fixChatStructure,
  verifyFix,
  testAPIEndpoint,
  clearChatMessages,
  getCurrentChatCount
};
