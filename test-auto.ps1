# Simple Auto-Detect Photo Serve Test
Write-Host "🚀 Auto-Detect Photo Serve Test Starting..." -ForegroundColor Green

# Auto-detect backend URL
$backendUrl = "http://localhost:3000"
if ($env:AZURE_WEBSITE_HOSTNAME) {
    $backendUrl = "https://$env:AZURE_WEBSITE_HOSTNAME"
    Write-Host "🌐 Detected Azure environment" -ForegroundColor Yellow
} elseif ($env:BACKEND_URL) {
    $backendUrl = $env:BACKEND_URL
    Write-Host "🔧 Using BACKEND_URL from environment" -ForegroundColor Yellow
} else {
    Write-Host "🏠 Using localhost (default)" -ForegroundColor Yellow
}

Write-Host "Backend URL: $backendUrl`n" -ForegroundColor Cyan

# Test backend health
Write-Host "🔍 Testing backend health..." -ForegroundColor Cyan
try {
    $response = Invoke-RestMethod -Uri "$backendUrl/api/photos/test" -Method Get
    Write-Host "✅ Backend healthy! Found $($response.blobCount) blobs in $($response.container)" -ForegroundColor Green
} catch {
    Write-Host "❌ Health check failed: $($_.Exception.Message)" -ForegroundColor Red
}

# Test photo serve endpoint
Write-Host "`n🔍 Testing photo serve endpoint..." -ForegroundColor Cyan
$testPath = "/api/photos/serve/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg"

try {
    $response = Invoke-WebRequest -Uri "$backendUrl$testPath" -Method Get
    Write-Host "✅ Photo serve working! Status: $($response.StatusCode)" -ForegroundColor Green
    Write-Host "Content-Type: $($response.Headers.'Content-Type')" -ForegroundColor White
    Write-Host "Response size: $($response.Content.Length) characters" -ForegroundColor White
} catch {
    Write-Host "❌ Photo serve failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`n✅ Tests completed!" -ForegroundColor Green
