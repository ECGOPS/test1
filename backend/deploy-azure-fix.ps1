# Azure Deployment Fix Script
# This script ensures all dependencies are properly included

Write-Host "🔧 Starting Azure deployment fix..." -ForegroundColor Green

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Host "❌ Error: package.json not found. Please run this script from the backend directory." -ForegroundColor Red
    exit 1
}

# Clean previous builds
Write-Host "🧹 Cleaning previous builds..." -ForegroundColor Yellow
if (Test-Path "deployment-temp") {
    Remove-Item "deployment-temp" -Recurse -Force
}
if (Test-Path "nms-backend-fixed.zip") {
    Remove-Item "nms-backend-fixed.zip" -Force
}

# Create deployment directory
Write-Host "📁 Creating deployment directory..." -ForegroundColor Yellow
New-Item -ItemType Directory -Path "deployment-temp" -Force | Out-Null

# Copy source files
Write-Host "📋 Copying source files..." -ForegroundColor Yellow
Copy-Item "*.js" -Destination "deployment-temp/" -Force
Copy-Item "*.json" -Destination "deployment-temp/" -Force
Copy-Item "*.yml" -Destination "deployment-temp/" -Force
Copy-Item "*.yaml" -Destination "deployment-temp/" -Force
Copy-Item "*.config" -Destination "deployment-temp/" -Force
Copy-Item "*.md" -Destination "deployment-temp/" -Force

# Copy directories
Write-Host "📂 Copying directories..." -ForegroundColor Yellow
Copy-Item "routes" -Destination "deployment-temp/" -Recurse -Force
Copy-Item "websocket" -Destination "deployment-temp/" -Recurse -Force
Copy-Item "puse" -Destination "deployment-temp/" -Recurse -Force

# Copy node_modules (if it exists)
if (Test-Path "node_modules") {
    Write-Host "📦 Copying node_modules..." -ForegroundColor Yellow
    Copy-Item "node_modules" -Destination "deployment-temp/" -Recurse -Force
} else {
    Write-Host "⚠️  Warning: node_modules not found locally" -ForegroundColor Yellow
    Write-Host "   Dependencies will need to be installed on Azure" -ForegroundColor Yellow
}

# Create startup script for Azure
Write-Host "📝 Creating Azure startup script..." -ForegroundColor Yellow
$startupScript = @"
# Azure Startup Script
echo "🚀 Starting Azure deployment..."

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install --production
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install dependencies"
        exit 1
    fi
    echo "✅ Dependencies installed successfully"
else
    echo "✅ Dependencies already present"
fi

# Start the application
echo "🚀 Starting application..."
node app.js
"@

$startupScript | Out-File -FilePath "deployment-temp/startup.sh" -Encoding UTF8

# Create web.config for Azure
Write-Host "⚙️  Creating web.config..." -ForegroundColor Yellow
$webConfig = @"
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <handlers>
      <add name="iisnode" path="app.js" verb="*" modules="iisnode" />
    </handlers>
    <rewrite>
      <rules>
        <rule name="NodeInspector" patternSyntax="ECMAScript" stopProcessing="true">
          <match url="^app.js\/debug[\/]?" />
        </rule>
        <rule name="StaticContent">
          <action type="Rewrite" url="public{REQUEST_URI}"/>
        </rule>
        <rule name="DynamicContent">
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="True"/>
          </conditions>
          <action type="Rewrite" url="app.js"/>
        </rule>
      </rules>
    </rewrite>
    <security>
      <requestFiltering>
        <hiddenSegments>
          <remove segment="bin"/>
        </hiddenSegments>
      </requestFiltering>
    </security>
    <httpErrors existingResponse="PassThrough" />
  </system.webServer>
</configuration>
"@

$webConfig | Out-File -FilePath "deployment-temp/web.config" -Encoding UTF8

# Create package.json with production dependencies only
Write-Host "📋 Creating production package.json..." -ForegroundColor Yellow
if (Test-Path "package.json") {
    $packageJson = Get-Content "package.json" | ConvertFrom-Json
    
    # Remove dev dependencies for production
    if ($packageJson.PSObject.Properties.Name -contains "devDependencies") {
        $packageJson.PSObject.Properties.Remove("devDependencies")
    }
    
    # Add startup script
    if (-not $packageJson.PSObject.Properties.Name -contains "scripts") {
        $packageJson.scripts = @{}
    }
    $packageJson.scripts.start = "node app.js"
    $packageJson.scripts.postinstall = "echo 'Dependencies installed successfully'"
    
    $packageJson | ConvertTo-Json -Depth 10 | Out-File -FilePath "deployment-temp/package.json" -Encoding UTF8
}

# Create deployment zip
Write-Host "📦 Creating deployment zip..." -ForegroundColor Yellow
Compress-Archive -Path "deployment-temp\*" -DestinationPath "nms-backend-fixed.zip" -Force

# Clean up temp directory
Write-Host "🧹 Cleaning up..." -ForegroundColor Yellow
Remove-Item "deployment-temp" -Recurse -Force

# Show results
Write-Host "✅ Deployment package created successfully!" -ForegroundColor Green
Write-Host "📦 Package: nms-backend-fixed.zip" -ForegroundColor Cyan
Write-Host "📏 Size: $((Get-Item 'nms-backend-fixed.zip').Length / 1MB) MB" -ForegroundColor Cyan

Write-Host "🚀 Next steps:" -ForegroundColor Yellow
Write-Host "   1. Upload nms-backend-fixed.zip to Azure" -ForegroundColor White
Write-Host "   2. Azure will automatically run startup.sh" -ForegroundColor White
Write-Host "   3. Dependencies will be installed if needed" -ForegroundColor White

Write-Host "💡 Tip: Make sure your Azure App Service has Node.js 18+ installed" -ForegroundColor Cyan
