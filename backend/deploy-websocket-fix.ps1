# WebSocket Stability Fix Deployment Script
# This script deploys the enhanced WebSocket server to fix connection stability issues

param(
    [string]$ResourceGroupName = "ECG-NMS-RG-West",
    [string]$AppServiceName = "nmsbackend",
    [string]$DeploymentSlot = "production"
)

Write-Host "🔧 Starting WebSocket stability fix deployment..." -ForegroundColor Green

# Check if Azure CLI is installed
try {
    $azVersion = az version --output json | ConvertFrom-Json
    Write-Host "✅ Azure CLI version: $($azVersion.'azure-cli')" -ForegroundColor Green
} catch {
    Write-Host "❌ Azure CLI not found. Please install it first." -ForegroundColor Red
    exit 1
}

# Check if logged in to Azure
try {
    $account = az account show --output json | ConvertFrom-Json
    Write-Host "✅ Logged in as: $($account.user.name)" -ForegroundColor Green
} catch {
    Write-Host "❌ Not logged in to Azure. Please run 'az login' first." -ForegroundColor Red
    exit 1
}

# Create deployment package for WebSocket fix
Write-Host "📦 Creating WebSocket fix deployment package..." -ForegroundColor Yellow

# Remove existing package if it exists
if (Test-Path "websocket-fix.zip") {
    Remove-Item "websocket-fix.zip" -Force
}

# Create WebSocket fix deployment package
$compressParams = @{
    Path = @(
        "app.js",
        "startup.js", 
        "package.json",
        "web.config",
        "iisnode.yml",
        ".azure/config",
        "websocket/WebSocketServerEnhanced.js",
        "routes/",
        "auth.js",
        "authMiddleware.js",
        "cosmosClient.js",
        "roles.js"
    )
    CompressionLevel = "Optimal"
    DestinationPath = "websocket-fix.zip"
}

Compress-Archive @compressParams

Write-Host "✅ WebSocket fix package created: websocket-fix.zip" -ForegroundColor Green

# Deploy to Azure App Service
Write-Host "🚀 Deploying WebSocket fix to Azure App Service..." -ForegroundColor Yellow

try {
    if ($DeploymentSlot -eq "production") {
        az webapp deployment source config-zip `
            --resource-group $ResourceGroupName `
            --name $AppServiceName `
            --src "websocket-fix.zip"
    } else {
        az webapp deployment source config-zip `
            --resource-group $ResourceGroupName `
            --name $AppServiceName `
            --slot $DeploymentSlot `
            --src "websocket-fix.zip"
    }
    
    Write-Host "✅ WebSocket fix deployment completed successfully!" -ForegroundColor Green
    
    # Get the app URL
    $appUrl = az webapp show --resource-group $ResourceGroupName --name $AppServiceName --query "defaultHostName" --output tsv
    Write-Host "🌐 Your app is available at: https://$appUrl" -ForegroundColor Cyan
    
    # Test the health endpoint
    Write-Host "🔍 Testing health endpoint..." -ForegroundColor Yellow
    Start-Sleep -Seconds 15 # Wait for app to start with WebSocket improvements
    
    try {
        $healthResponse = Invoke-RestMethod -Uri "https://$appUrl/api/health" -Method Get -TimeoutSec 30
        Write-Host "✅ Health check passed: $($healthResponse.status)" -ForegroundColor Green
    } catch {
        Write-Host "⚠️ Health check failed. The app may still be starting up." -ForegroundColor Yellow
    }
    
} catch {
    Write-Host "❌ Deployment failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Clean up
Write-Host "🧹 Cleaning up..." -ForegroundColor Yellow
if (Test-Path "websocket-fix.zip") {
    Remove-Item "websocket-fix.zip" -Force
}

Write-Host "🎉 WebSocket stability fix deployment completed!" -ForegroundColor Green
Write-Host ""
Write-Host "🔧 WebSocket Improvements Deployed:" -ForegroundColor Cyan
Write-Host "✅ Enhanced WebSocket server with Azure App Service optimizations" -ForegroundColor White
Write-Host "✅ Connection persistence and reconnection handling" -ForegroundColor White
Write-Host "✅ Graceful shutdown handling for container lifecycle" -ForegroundColor White
Write-Host "✅ Ping/pong health monitoring" -ForegroundColor White
Write-Host "✅ Better error handling and logging" -ForegroundColor White
Write-Host ""
Write-Host "📱 Frontend Updates Needed:" -ForegroundColor Yellow
Write-Host "1. Update ChatBox.tsx to use WebSocketServiceEnhanced" -ForegroundColor White
Write-Host "2. Update BroadcastMessage.tsx to use WebSocketServiceEnhanced" -ForegroundColor White
Write-Host "3. Deploy frontend with enhanced WebSocket service" -ForegroundColor White
Write-Host ""
Write-Host "🔍 Monitor WebSocket stability:" -ForegroundColor Cyan
Write-Host "1. Check Azure App Service logs for WebSocket improvements" -ForegroundColor White
Write-Host "2. Test chat and broadcast functionality" -ForegroundColor White
Write-Host "3. Verify automatic reconnection works" -ForegroundColor White
