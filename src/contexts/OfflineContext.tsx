import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { offlineStorageCompat, OfflineInspection, OfflinePhoto } from '@/utils/offlineStorage';
import { useAzureADAuth } from './AzureADAuthContext';
import { apiRequest } from '@/lib/api';

// Offline context interface
interface OfflineContextType {
  // Initialization status
  isInitialized: boolean;
  
  // Offline status
  isOnline: boolean;
  isOffline: boolean;
  
  // Sync status
  isSyncing: boolean;
  syncProgress: number;
  lastSyncAttempt: number | null;
  
  // Offline data counts
  pendingInspections: number;
  pendingPhotos: number;
  totalOfflineItems: number;
  
  // Offline actions
  saveInspectionOffline: (inspectionData: any) => Promise<string>;
  savePhotoOffline: (
    inspectionOfflineId: string,
    photoData: string,
    filename: string,
    type: 'before' | 'after' | 'correction',
    mimeType?: string
  ) => Promise<string>;
  
  // Sync actions
  startSync: () => Promise<void>;
  getOfflineInspections: () => Promise<OfflineInspection[]>;
  getOfflinePhotos: (inspectionId: string) => Promise<OfflinePhoto[]>;
  
  // Utility functions
  checkOnlineStatus: () => boolean;
  getSyncStats: () => Promise<void>;
  forceSetOnlineStatus: (status: boolean) => void;
  toggleNetworkCheck: () => boolean;
  isNetworkCheckDisabled: boolean;
  
  // Feeder data management
  preloadFeederData: () => Promise<void>;
  getCachedFeederData: (regionId: string) => Promise<any[] | null>;
}

// Create the context
const OfflineContext = createContext<OfflineContextType | undefined>(undefined);

// Offline context provider props
interface OfflineProviderProps {
  children: ReactNode;
}

// Offline context provider
export const OfflineProvider: React.FC<OfflineProviderProps> = ({ children }) => {
  // Get auth context for API calls
  const { user } = useAzureADAuth();
  
  // State variables
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [lastSyncAttempt, setLastSyncAttempt] = useState<number | null>(null);
  const [pendingInspections, setPendingInspections] = useState(0);
  const [pendingPhotos, setPendingPhotos] = useState(0);
  const [totalOfflineItems, setTotalOfflineItems] = useState(0);
  const [isNetworkCheckDisabled, setIsNetworkCheckDisabled] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize offline storage
  useEffect(() => {
    const initializeOfflineStorage = async () => {
      try {
        console.log('[OfflineContext] Starting offline storage initialization...');
        
        // Initialize with retry mechanism and recovery
        let retries = 0;
        const maxRetries = 3; // Reduced retries since recovery is built into offlineStorage
        
        while (retries < maxRetries) {
          try {
            await offlineStorageCompat.initialize();
            console.log('[OfflineContext] Database initialization successful');
            break;
          } catch (error) {
            retries++;
            console.warn(`[OfflineContext] Initialization attempt ${retries} failed:`, error);
            
            if (retries >= maxRetries) {
              throw error;
            }
            
            // Wait before retrying
            const waitTime = 500;
            console.log(`[OfflineContext] Waiting ${waitTime}ms before retry ${retries + 1}...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          }
        }
        
        // Add a small delay to ensure database is fully ready
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Verify database is truly ready by testing a simple operation
        try {
          await offlineStorageCompat.getSyncStats();
          console.log('[OfflineContext] Database connection verified successfully');
        } catch (verifyError) {
          console.error('[OfflineContext] Database verification failed:', verifyError);
          throw new Error('Database verification failed');
        }
        
        setIsInitialized(true);
        console.log('[OfflineContext] Offline storage initialized successfully');
        
        // Load initial stats after initialization
        try {
          const stats = await offlineStorageCompat.getSyncStats();
          setPendingInspections(stats.pendingInspections);
          setPendingPhotos(stats.pendingPhotos);
          setTotalOfflineItems(stats.totalOfflineItems);
          setLastSyncAttempt(stats.lastSyncAttempt);
          
          console.log('[OfflineContext] Initial sync stats loaded:', {
            pendingInspections: stats.pendingInspections,
            pendingPhotos: stats.pendingPhotos,
            totalOfflineItems: stats.totalOfflineItems,
            syncQueueCount: stats.syncQueueCount,
            lastSyncAttempt: stats.lastSyncAttempt,
          });
        } catch (statsError) {
          console.error('[OfflineContext] Failed to load initial sync stats:', statsError);
        }
      } catch (error) {
        console.error('[OfflineContext] Failed to initialize offline storage after all retries:', error);
        
        // Log the error but don't block the app - set initialized to true
        console.warn('[OfflineContext] Offline storage initialization failed, but app will continue without offline functionality');
        console.warn('[OfflineContext] Users can still use the app online, but offline features will be disabled');
        
        // Set initialized to true to prevent infinite retries and allow app to continue
        setIsInitialized(true);
      }
    };

    initializeOfflineStorage();
  }, []);

  // Enhanced network detection with real connectivity check
  useEffect(() => {
    // Don't start network detection until initialized
    if (!isInitialized) {
      return;
    }
    
    let intervalId: NodeJS.Timeout;
    
    // Function to check real network connectivity
    const checkRealNetworkStatus = async () => {
      // Skip network check if disabled for testing
      if (isNetworkCheckDisabled) {
        console.log('[OfflineContext] Network check disabled for testing');
        return;
      }

      try {
        // Try to fetch a small resource to test real connectivity
        const response = await fetch('/favicon.ico', { 
          method: 'HEAD',
          cache: 'no-cache',
          signal: AbortSignal.timeout(3000) // 3 second timeout
        });
        
        if (response.ok && isOnline === false) {
          setIsOnline(true);
          console.log('[OfflineContext] Real network connection detected');
          
                     // Auto-sync when coming back online
           if (pendingInspections > 0 || pendingPhotos > 0) {
             startSync();
           }
           
           // Preload feeder data for offline use
           preloadFeederData();
        }
      } catch (error) {
        if (isOnline === true) {
          setIsOnline(false);
          console.log('[OfflineContext] Real network connection lost');
        }
      }
    };

    const handleOnline = () => {
      setIsOnline(true);
      console.log('[OfflineContext] Browser reports online');
      // Verify with real network check
      checkRealNetworkStatus();
    };

    const handleOffline = () => {
      setIsOnline(false);
      console.log('[OfflineContext] Browser reports offline');
    };

    // Add event listeners
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Set up periodic real network checks (every 5 seconds)
    intervalId = setInterval(checkRealNetworkStatus, 5000);

    // Initial check
    checkRealNetworkStatus();

    // Cleanup
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (intervalId) clearInterval(intervalId);
    };
      }, [pendingInspections, pendingPhotos, isOnline, isInitialized]);

  // Check online status with real network test
  const checkOnlineStatus = useCallback(async () => {
    if (!isInitialized) {
      console.log('[OfflineContext] Skipping checkOnlineStatus - not initialized yet');
      return navigator.onLine;
    }
    
    try {
      const response = await fetch('/favicon.ico', { 
        method: 'HEAD',
        cache: 'no-cache',
        signal: AbortSignal.timeout(3000)
      });
      const isActuallyOnline = response.ok;
      
      if (isActuallyOnline !== isOnline) {
        setIsOnline(isActuallyOnline);
        console.log('[OfflineContext] Manual network check:', isActuallyOnline ? 'Online' : 'Offline');
      }
      
      return isActuallyOnline;
    } catch (error) {
      if (isOnline) {
        setIsOnline(false);
        console.log('[OfflineContext] Manual network check: Offline');
      }
      return false;
    }
  }, [isOnline, isInitialized]);

  // Force set online status (for testing purposes)
  const forceSetOnlineStatus = useCallback((status: boolean) => {
    if (!isInitialized) {
      console.log('[OfflineContext] Skipping forceSetOnlineStatus - not initialized yet');
      return;
    }
    
    setIsOnline(status);
    console.log('[OfflineContext] Force setting online status to:', status);
  }, [isInitialized]);

  // Toggle network check for testing
  const toggleNetworkCheck = useCallback(() => {
    if (!isInitialized) {
      console.log('[OfflineContext] Skipping toggleNetworkCheck - not initialized yet');
      return false;
    }
    
    setIsNetworkCheckDisabled(prev => !prev);
    console.log('[OfflineContext] Network check toggled:', !isNetworkCheckDisabled);
    return !isNetworkCheckDisabled;
  }, [isNetworkCheckDisabled, isInitialized]);

  // Get sync statistics
  const getSyncStats = useCallback(async () => {
    if (!isInitialized) {
      console.log('[OfflineContext] Skipping getSyncStats - not initialized yet');
      return;
    }
    
          try {
        const stats = await offlineStorageCompat.getSyncStats();
        setPendingInspections(stats.pendingInspections);
        setPendingPhotos(stats.pendingPhotos);
        setTotalOfflineItems(stats.totalOfflineItems);
        setLastSyncAttempt(stats.lastSyncAttempt);
        
        console.log('[OfflineContext] Sync stats updated:', {
          pendingInspections: stats.pendingInspections,
          pendingPhotos: stats.pendingPhotos,
          totalOfflineItems: stats.totalOfflineItems,
          syncQueueCount: stats.syncQueueCount,
          lastSyncAttempt: stats.lastSyncAttempt,
        });
      } catch (error) {
        console.error('[OfflineContext] Failed to get sync stats:', error);
      }
  }, [isInitialized]);

  // Save inspection offline
  const saveInspectionOffline = useCallback(async (inspectionData: any): Promise<string> => {
    if (!isInitialized) {
      throw new Error('Offline storage not initialized yet');
    }
    
          try {
        const offlineId = await offlineStorageCompat.saveInspectionOffline(inspectionData);
        await getSyncStats(); // Update stats
        console.log('[OfflineContext] Inspection saved offline:', offlineId);
        return offlineId;
      } catch (error) {
        console.error('[OfflineContext] Failed to save inspection offline:', error);
        throw error;
      }
  }, [getSyncStats, isInitialized]);

  // Save photo offline
  const savePhotoOffline = useCallback(async (
    inspectionOfflineId: string,
    photoData: string,
    filename: string,
    type: 'before' | 'after' | 'correction',
    mimeType: string = 'image/jpeg'
  ): Promise<string> => {
    if (!isInitialized) {
      throw new Error('Offline storage not initialized yet');
    }
    
          try {
        const offlineId = await offlineStorageCompat.savePhotoOffline(
          inspectionOfflineId,
          photoData,
          filename,
          type,
          mimeType
        );
        await getSyncStats(); // Update stats
        console.log('[OfflineContext] Photo saved offline:', offlineId);
        return offlineId;
      } catch (error) {
        console.error('[OfflineContext] Failed to save photo offline:', error);
        throw error;
      }
  }, [getSyncStats, isInitialized]);

  // Get offline inspections
  const getOfflineInspections = useCallback(async (): Promise<OfflineInspection[]> => {
    if (!isInitialized) {
      console.log('[OfflineContext] Skipping getOfflineInspections - not initialized yet');
      return [];
    }
    
    try {
      // Check database status first
      const status = offlineStorageCompat.getStatus();
      console.log('[OfflineContext] Database status:', status);
      
      if (!status.isReady) {
        console.log('[OfflineContext] Database not ready, attempting to initialize...');
        try {
          await offlineStorageCompat.initialize();
        } catch (initError) {
          console.warn('[OfflineContext] Failed to initialize database for getOfflineInspections:', initError);
          return []; // Return empty array if database is not available
        }
      }
      
      // Try to get offline inspections
      try {
        const result = await offlineStorageCompat.getAllOfflineInspections();
        console.log('[OfflineContext] getOfflineInspections successful, found', result.length, 'inspections');
        return result;
      } catch (error) {
        console.warn('[OfflineContext] getOfflineInspections failed, returning empty array:', error);
        return []; // Return empty array if operation fails
      }
    } catch (error) {
      console.error('[OfflineContext] Failed to get offline inspections:', error);
      return []; // Always return empty array instead of throwing
    }
  }, [isInitialized]);

  // Get offline photos
  const getOfflinePhotos = useCallback(async (inspectionId: string): Promise<OfflinePhoto[]> => {
    if (!isInitialized) {
      console.log('[OfflineContext] Skipping getOfflinePhotos - not initialized yet');
      return [];
    }
    
    try {
      return await offlineStorageCompat.getPhotosByInspectionId(inspectionId);
    } catch (error) {
      console.error('[OfflineContext] Failed to get offline photos:', error);
      return [];
    }
  }, [isInitialized]);

  // Start sync process
  const startSync = useCallback(async () => {
    if (!isInitialized) {
      console.log('[OfflineContext] Cannot start sync - not initialized yet');
      return;
    }
    
    if (isSyncing || !isOnline) {
      console.log('[OfflineContext] Sync already in progress or offline');
      return;
    }

    setIsSyncing(true);
    setSyncProgress(0);

    try {
      console.log('[OfflineContext] Starting sync process...');
      
      // Get sync stats
      const stats = await offlineStorageCompat.getSyncStats();
      const totalItems = stats.pendingInspections + stats.pendingPhotos;
      
      console.log('[OfflineContext] Starting sync with stats:', {
        pendingInspections: stats.pendingInspections,
        pendingPhotos: stats.pendingPhotos,
        syncQueueCount: stats.syncQueueCount,
        totalItems,
      });
      
      if (totalItems === 0) {
        console.log('[OfflineContext] No items to sync');
        setSyncProgress(100);
        setIsSyncing(false);
        return;
      }

      let processedItems = 0;

      // Process sync queue
      let queueIterations = 0;
      while (true) {
        const syncItem = await offlineStorageCompat.getNextSyncItem();
        queueIterations++;
        
        console.log(`[OfflineContext] Sync queue iteration ${queueIterations}:`, syncItem);
        
        if (!syncItem) {
          console.log('[OfflineContext] No more sync items in queue');
          break; // No more items to sync
        }

        try {
          if (syncItem.type === 'inspection') {
            // Sync inspection
            await syncInspection(syncItem.offlineId);
          } else if (syncItem.type === 'photo') {
            // Sync photo
            await syncPhoto(syncItem.offlineId);
          }

          // Remove from sync queue
          await offlineStorageCompat.removeFromSyncQueue(syncItem.id);
          processedItems++;
          
          // Update progress
          const progress = Math.round((processedItems / totalItems) * 100);
          setSyncProgress(progress);

        } catch (error) {
          console.error('[OfflineContext] Sync failed for item:', syncItem.offlineId, error);
          
          // Update sync status to failed
          if (syncItem.type === 'inspection') {
            await offlineStorageCompat.updateInspectionSyncStatus(
              syncItem.offlineId,
              'failed',
              undefined,
              error instanceof Error ? error.message : 'Unknown error'
            );
          } else if (syncItem.type === 'photo') {
            await offlineStorageCompat.updatePhotoSyncStatus(
              syncItem.offlineId,
              'failed'
            );
          }
        }
      }

      // Update sync stats
      await getSyncStats();
      setLastSyncAttempt(Date.now());
      
      console.log('[OfflineContext] Sync completed. Processed items:', processedItems);
      
    } catch (error) {
      console.error('[OfflineContext] Sync process failed:', error);
    } finally {
      setIsSyncing(false);
      setSyncProgress(0);
    }
  }, [isSyncing, isOnline, getSyncStats, isInitialized]);

  // Sync inspection
  const syncInspection = async (offlineId: string) => {
    if (!isInitialized) {
      throw new Error('Offline storage not initialized yet');
    }
    
    try {
      const inspection = await offlineStorageCompat.getInspectionByOfflineId(offlineId);
      if (!inspection) {
        throw new Error('Inspection not found');
      }

      console.log('[OfflineContext] Syncing inspection:', offlineId);
      console.log('[OfflineContext] Inspection data to sync:', inspection.data);
      
      // Make real API call to sync inspection using apiRequest utility
      const result = await apiRequest('/api/inspections', {
        method: 'POST',
        body: JSON.stringify(inspection.data)
      });

      console.log('[OfflineContext] Inspection synced successfully:', result);

      // Update sync status with real server ID
      await offlineStorageCompat.updateInspectionSyncStatus(
        offlineId,
        'synced',
        result.id || result._id // Real server ID
      );

      // Remove from offline storage after successful sync
      await offlineStorageCompat.deleteInspection(offlineId);

    } catch (error) {
      console.error('[OfflineContext] Failed to sync inspection:', offlineId, error);
      throw error;
    }
  };

  // Sync photo
  const syncPhoto = async (offlineId: string) => {
    if (!isInitialized) {
      throw new Error('Offline storage not initialized yet');
    }
    
    try {
      const photo = await offlineStorageCompat.getPhotoByOfflineId(offlineId);
      if (!photo) {
        throw new Error('Photo not found');
      }

      console.log('[OfflineContext] Syncing photo:', offlineId);
      
      // Make real API call to sync photo
      const formData = new FormData();
      formData.append('photo', dataURLtoBlob(photo.data), photo.filename);
      formData.append('assetId', photo.inspectionId);
      formData.append('photoType', 'overhead-inspection');
      
      // Use apiRequest for consistency, but handle FormData specially
      const result = await apiRequest('/api/photos/upload-file', {
        method: 'POST',
        body: formData
      });

      console.log('[OfflineContext] Photo synced successfully:', result);

      // Update sync status with real server ID
      await offlineStorageCompat.updatePhotoSyncStatus(
        offlineId,
        'synced',
        result.id || result._id // Real server ID
      );

      // Remove from offline storage after successful sync
      await offlineStorageCompat.deletePhoto(offlineId);

    } catch (error) {
      console.error('[OfflineContext] Failed to sync photo:', offlineId, error);
      throw error;
    }
  };

  // Helper function to convert data URL to blob
  const dataURLtoBlob = (dataURL: string): Blob => {
    if (!isInitialized) {
      throw new Error('Offline storage not initialized yet');
    }
    
    const arr = dataURL.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  };

  // Preload feeder data for offline use
  const preloadFeederData = useCallback(async () => {
    if (!isInitialized) {
      console.log('[OfflineContext] Cannot preload feeder data - not initialized yet');
      throw new Error('Offline storage not initialized');
    }
    
    if (!isOnline) {
      console.log('[OfflineContext] Cannot preload feeder data while offline');
      throw new Error('Cannot preload while offline');
    }

    try {
      console.log('[OfflineContext] Preloading feeder data for offline use...');
      console.log('[OfflineContext] isInitialized:', isInitialized);
      console.log('[OfflineContext] isOnline:', isOnline);
      
      // Import FeederService dynamically to avoid circular dependencies
      console.log('[OfflineContext] Importing FeederService...');
      const { FeederService } = await import('@/services/FeederService');
      console.log('[OfflineContext] FeederService imported successfully');
      
      const feederService = FeederService.getInstance();
      console.log('[OfflineContext] FeederService instance created');
      
      // Fetch all feeders to cache them
      console.log('[OfflineContext] Calling feederService.getAllFeeders()...');
      const allFeeders = await feederService.getAllFeeders();
      console.log('[OfflineContext] Preloaded feeder data:', allFeeders.length, 'feeders');
      
      // Clean up expired data
      console.log('[OfflineContext] Cleaning up expired feeder data...');
      await offlineStorageCompat.cleanupExpiredFeederData();
      console.log('[OfflineContext] Cleanup completed');
      
    } catch (error) {
      console.error('[OfflineContext] Failed to preload feeder data:', error);
      console.error('[OfflineContext] Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
      throw error; // Re-throw the error so the calling code knows it failed
    }
  }, [isOnline, isInitialized]);

  // Get cached feeder data for a region
  const getCachedFeederData = useCallback(async (regionId: string) => {
    if (!isInitialized) {
      console.log('[OfflineContext] Skipping getCachedFeederData - not initialized yet');
      return null;
    }
    
    try {
      return await offlineStorageCompat.getFeederData(regionId);
    } catch (error) {
      console.error('[OfflineContext] Failed to get cached feeder data:', error);
      return null;
    }
  }, [isInitialized]);

  // Context value
  const value: OfflineContextType = {
    isInitialized,
    isOnline,
    isOffline: !isOnline,
    isSyncing,
    syncProgress,
    lastSyncAttempt,
    pendingInspections,
    pendingPhotos,
    totalOfflineItems,
    saveInspectionOffline,
    savePhotoOffline,
    startSync,
    getOfflineInspections,
    getOfflinePhotos,
    checkOnlineStatus,
    getSyncStats,
    forceSetOnlineStatus,
    toggleNetworkCheck,
    isNetworkCheckDisabled,
    preloadFeederData,
    getCachedFeederData,
  };

  return (
    <OfflineContext.Provider value={value}>
      {children}
    </OfflineContext.Provider>
  );
};

// Custom hook to use offline context
export const useOffline = (): OfflineContextType => {
  const context = useContext(OfflineContext);
  if (context === undefined) {
    throw new Error('useOffline must be used within an OfflineProvider');
  }
  return context;
};
