# PowerShell Test Script for Photo Serve Endpoint
# This script tests the backend photo serve functionality

param(
    [string]$BackendUrl = "http://localhost:3000"
)

Write-Host "🚀 Photo Serve Test Script Starting..." -ForegroundColor Green
Write-Host "Backend URL: $BackendUrl" -ForegroundColor Yellow
Write-Host ""

# Test 1: Backend Health Check
Write-Host "🔍 Test 1: Backend Health Check" -ForegroundColor Cyan
try {
    $response = Invoke-RestMethod -Uri "$BackendUrl/api/photos/test" -Method Get
    Write-Host "✅ Backend is healthy! Found $($response.blobCount) blobs in container '$($response.container)'" -ForegroundColor Green
    
    if ($response.blobs -and $response.blobs.Count -gt 0) {
        Write-Host "`nSample blobs:" -ForegroundColor Yellow
        $response.blobs | Select-Object -First 5 | ForEach-Object { 
            Write-Host "  $($_.name) ($($_.size) bytes)" -ForegroundColor White
        }
    }
} catch {
    Write-Host "❌ Backend health check failed: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 2: Test Photo Serve Endpoint
Write-Host "🔍 Test 2: Photo Serve Endpoint Test" -ForegroundColor Cyan
$testImageUrl = "https://faultmasterstorage.blob.core.windows.net/uploads/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0/images[1754779287545]-2025-08-09-22-41-27-545-.jpg"

try {
    # Parse the URL to create the photo serve path
    $uri = [System.Uri]$testImageUrl
    $pathParts = $uri.AbsolutePath.Split('/') | Where-Object { $_ -ne "" }
    
    Write-Host "URL Path Parts: $($pathParts -join ', ')" -ForegroundColor Yellow
    
    $container = $pathParts[0]  # 'uploads'
    $subContainer = $pathParts[1]  # 'overhead-inspections'
    $blobPath = $pathParts[2..($pathParts.Length-1)] -join '/'
    
    $photoServePath = "/api/photos/serve/$subContainer/$blobPath"
    
    Write-Host "Container: $container" -ForegroundColor White
    Write-Host "Sub-Container: $subContainer" -ForegroundColor White
    Write-Host "Blob Path: $blobPath" -ForegroundColor White
    Write-Host "Photo Serve URL: $photoServePath" -ForegroundColor White
    Write-Host "Expected Azure Path: $container/$subContainer/$blobPath" -ForegroundColor White
    
    # Test the photo serve endpoint
    Write-Host "`nTesting photo serve endpoint..." -ForegroundColor Yellow
    $photoResponse = Invoke-WebRequest -Uri "$BackendUrl$photoServePath" -Method Get
    
    Write-Host "Status: $($photoResponse.StatusCode)" -ForegroundColor White
    Write-Host "Content-Type: $($photoResponse.Headers.'Content-Type')" -ForegroundColor White
    Write-Host "Content-Length: $($photoResponse.Headers.'Content-Length')" -ForegroundColor White
    
    if ($photoResponse.StatusCode -eq 200) {
        Write-Host "✅ Photo serve endpoint working!" -ForegroundColor Green
        Write-Host "Response size: $($photoResponse.Content.Length) characters" -ForegroundColor White
        
        # Check if response looks like an image
        if ($photoResponse.Content.StartsWith("PNG") -or $photoResponse.Content.StartsWith("JFIF") -or $photoResponse.Content.StartsWith("GIF8")) {
            Write-Host "✅ Response appears to be image data" -ForegroundColor Green
        } else {
            Write-Host "⚠️ Response may not be image data" -ForegroundColor Yellow
            Write-Host "First 100 characters: $($photoResponse.Content.Substring(0, [Math]::Min(100, $photoResponse.Content.Length)))" -ForegroundColor White
        }
    } else {
        Write-Host "❌ Photo serve failed: $($photoResponse.StatusCode)" -ForegroundColor Red
        Write-Host "Response: $($photoResponse.Content)" -ForegroundColor White
    }
    
} catch {
    Write-Host "❌ Photo serve test error: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 3: Test Photo Serve with HEAD request
Write-Host "🔍 Test 3: Photo Serve HEAD Request Test" -ForegroundColor Cyan
try {
    $headResponse = Invoke-WebRequest -Uri "$BackendUrl$photoServePath" -Method Head
    
    Write-Host "Status: $($headResponse.StatusCode)" -ForegroundColor White
    Write-Host "Content-Type: $($headResponse.Headers.'Content-Type')" -ForegroundColor White
    Write-Host "Content-Length: $($headResponse.Headers.'Content-Length')" -ForegroundColor White
    
    if ($headResponse.StatusCode -eq 200) {
        Write-Host "✅ Photo serve HEAD request successful!" -ForegroundColor Green
    } else {
        Write-Host "❌ Photo serve HEAD request failed: $($headResponse.StatusCode)" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Photo serve HEAD test error: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

Write-Host "=" * 60 -ForegroundColor Gray
Write-Host "✅ All tests completed!" -ForegroundColor Green
Write-Host "=" * 60 -ForegroundColor Gray
