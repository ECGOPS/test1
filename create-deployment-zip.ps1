# Create Clean Deployment ZIP for NMS BACKEND
# This script creates a ZIP file with only the necessary files for Azure deployment

Write-Host "📦 Creating clean deployment ZIP for NMS BACKEND..." -ForegroundColor Green

# Navigate to backend directory
Set-Location "F:\backup\NMS 17\backend"

# Create a temporary directory for clean files
$tempDir = "F:\backup\NMS 17\deployment-temp"
if (Test-Path $tempDir) {
    Remove-Item $tempDir -Recurse -Force
}
New-Item -ItemType Directory -Path $tempDir

Write-Host "📋 Copying essential files..." -ForegroundColor Yellow

# Copy essential files (excluding node_modules and other unnecessary files)
Copy-Item "package.json" -Destination $tempDir
Copy-Item "package-lock.json" -Destination $tempDir -ErrorAction SilentlyContinue
Copy-Item "app.js" -Destination $tempDir
Copy-Item "index.js" -Destination $tempDir -ErrorAction SilentlyContinue
Copy-Item "auth.js" -Destination $tempDir -ErrorAction SilentlyContinue
Copy-Item "authMiddleware.js" -Destination $tempDir -ErrorAction SilentlyContinue
Copy-Item "roles.js" -Destination $tempDir -ErrorAction SilentlyContinue
Copy-Item "cosmosClient.js" -Destination $tempDir -ErrorAction SilentlyContinue
Copy-Item "migration.js" -Destination $tempDir -ErrorAction SilentlyContinue

# Copy websocket directory (NEW - for WebSocket functionality)
if (Test-Path "websocket") {
    Copy-Item "websocket" -Destination $tempDir -Recurse
    Write-Host "✅ Copied websocket directory" -ForegroundColor Green
} else {
    Write-Host "⚠️  Warning: websocket directory not found!" -ForegroundColor Yellow
}

# Copy routes directory
if (Test-Path "routes") {
    Copy-Item "routes" -Destination $tempDir -Recurse
}

# Copy any other .js files in root (but only from backend directory)
Get-ChildItem "*.js" | Where-Object { $_.Name -notin @("test-sms.js", "eslint.config.js", "postcss.config.js") } | Copy-Item -Destination $tempDir

# Copy any configuration files (but only from backend directory)
Copy-Item "*.config.js" -Destination $tempDir -ErrorAction SilentlyContinue
Copy-Item "*.json" -Destination $tempDir -ErrorAction SilentlyContinue

Write-Host "🗜️  Creating ZIP file..." -ForegroundColor Yellow

# Create ZIP file
$zipPath = "F:\backup\NMS 17\nms-backend-clean.zip"
if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}

Compress-Archive -Path "$tempDir\*" -DestinationPath $zipPath

# Clean up temporary directory
Remove-Item $tempDir -Recurse -Force

Write-Host "✅ Clean deployment ZIP created successfully!" -ForegroundColor Green
Write-Host "📁 ZIP Location: $zipPath" -ForegroundColor Cyan
Write-Host "📊 ZIP Size: $((Get-Item $zipPath).Length / 1MB) MB" -ForegroundColor Cyan

Write-Host ""
Write-Host "🚀 Ready to deploy to Azure!" -ForegroundColor Green
Write-Host "Next command: az webapp deployment source config-zip --resource-group ECG-NMS-RG --name nmsbackend --src `"$zipPath`""
