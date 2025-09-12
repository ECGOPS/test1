# 📱 ECG NMS Offline Setup Guide

## Why You Need to Visit Online First

The app uses **Progressive Web App (PWA)** technology, which means:
- Resources are cached **after** first visit
- The app needs to "learn" what pages you use
- Caching happens in the background while you browse

## 🚀 Quick Setup (5 Minutes)

### Step 1: Initial Online Visit
1. **Open the app** while connected to internet
2. **Wait for caching** - you'll see console messages like:
   ```
   ✅ App is now ready to work offline!
   Service worker registered: [object ServiceWorkerRegistration]
   ```

### Step 2: Navigate Key Pages
Visit these pages to cache them for offline use:
- 🏠 **Dashboard** (`/dashboard`)
- 🔧 **Asset Management** (`/asset-management`)
- 📊 **Load Monitoring** (`/load-monitoring`)
- 📈 **Analytics** (`/analytics`)
- 👥 **User Management** (`/user-management`)
- ⚡ **Fault Management** (`/fault-management`)

### Step 3: Test Offline Mode
1. **Open DevTools** (F12)
2. **Go to Network tab**
3. **Check "Offline" checkbox**
4. **Navigate the app** - it should work!

## 🔧 Advanced Setup

### Option 1: Use the Setup Helper
Visit: `http://your-domain/prepare-offline.html`
- Automated cache checking
- Step-by-step guidance
- PWA installation helper

### Option 2: Manual Cache Verification
```javascript
// Open browser console and run:
caches.keys().then(names => {
  console.log('Available caches:', names);
  names.forEach(name => {
    caches.open(name).then(cache => {
      cache.keys().then(keys => {
        console.log(`${name}: ${keys.length} items`);
      });
    });
  });
});
```

## 📱 Install as PWA (Recommended)

### Desktop (Chrome/Edge):
1. Look for **install icon** in address bar
2. Click **"Install ECG NMS"**
3. App will open in its own window

### Mobile (Chrome/Safari):
1. Tap **"Add to Home Screen"** in browser menu
2. App icon will appear on home screen
3. Works like a native app!

## 🛠️ Troubleshooting

### App Won't Work Offline?
1. **Check if you visited online first**
2. **Clear browser cache** and try again
3. **Check console** for service worker errors
4. **Verify PWA is enabled** in browser settings

### Cache Not Working?
```javascript
// Clear all caches (run in console):
caches.keys().then(names => {
  names.forEach(name => caches.delete(name));
  location.reload();
});
```

### Service Worker Issues?
1. **Check DevTools > Application > Service Workers**
2. **Unregister** old service workers
3. **Refresh** the page

## 📊 What Gets Cached?

### ✅ Always Cached:
- App shell (main structure)
- Static assets (images, fonts, CSS, JS)
- Navigation routes
- Offline page

### 🔄 Cached on Visit:
- Page content
- API responses (with 1-day expiration)
- User data and forms

### ❌ Not Cached:
- Real-time data
- Live API calls
- External resources

## 🎯 Best Practices

1. **Visit all important pages** during initial setup
2. **Use the app regularly** to keep cache fresh
3. **Install as PWA** for best experience
4. **Check offline mode** before going to remote areas
5. **Keep app updated** for latest offline features

## 🔍 Monitoring Cache Status

The app automatically shows:
- ✅ **Green badge**: Online and cached
- 🟡 **Yellow badge**: Online, caching in progress
- 🔴 **Red badge**: Offline mode active
- ⚠️ **Warning**: Cache issues detected

---

**Need Help?** Check the browser console for detailed logs or contact the development team.
