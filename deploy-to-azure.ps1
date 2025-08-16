# Azure App Service Deployment Script for NMS BACKEND (PowerShell)
# Replace these variables with your actual values

$RESOURCE_GROUP = "ECG-NMS-RG"
$APP_SERVICE_NAME = "nms-backend"
$APP_SERVICE_DISPLAY_NAME = "NMS BACKEND"
$LOCATION = "East US"

Write-Host "🚀 Starting Azure App Service deployment for NMS BACKEND..." -ForegroundColor Green

# 1. Create Resource Group (if it doesn't exist)
Write-Host "📦 Creating/Checking Resource Group..." -ForegroundColor Yellow
az group create --name $RESOURCE_GROUP --location $LOCATION

# 2. Create App Service Plan (Linux)
Write-Host "📋 Creating Linux App Service Plan..." -ForegroundColor Yellow
az appservice plan create `
  --name "nms-backend-plan" `
  --resource-group $RESOURCE_GROUP `
  --sku B1 `
  --is-linux `
  --location $LOCATION

# 3. Create App Service with Node.js runtime
Write-Host "🌐 Creating NMS BACKEND App Service..." -ForegroundColor Yellow
az webapp create `
  --resource-group $RESOURCE_GROUP `
  --plan "nms-backend-plan" `
  --name $APP_SERVICE_NAME `
  --runtime "NODE|18-lts" `
  --deployment-local-git

# 4. Configure environment variables
Write-Host "⚙️  Configuring environment variables..." -ForegroundColor Yellow
az webapp config appsettings set `
  --resource-group $RESOURCE_GROUP `
  --name $APP_SERVICE_NAME `
  --settings `
    NODE_ENV=production `
    PORT=3000 `
    AZURE_AD_AUDIENCE="your_azure_ad_audience" `
    AZURE_AD_TENANT_ID="your_azure_tenant_id" `
    AZURE_AD_CLIENT_ID="your_azure_client_id" `
    COSMOS_DB_ENDPOINT="your_cosmos_db_endpoint" `
    COSMOS_DB_KEY="your_cosmos_db_key" `
    COSMOS_DB_DATABASE="your_database_name" `
    FRONTEND_URL="https://your-coolify-domain.coolify.io" `
    NETLIFY_URL="https://your-netlify-domain.netlify.app"

# 5. Configure startup command for the backend
Write-Host "🔧 Configuring startup command..." -ForegroundColor Yellow
az webapp config set `
  --resource-group $RESOURCE_GROUP `
  --name $APP_SERVICE_NAME `
  --startup-file "npm start"

# 6. Get deployment URL
Write-Host "🔗 Getting deployment URL..." -ForegroundColor Yellow
$DEPLOYMENT_URL = az webapp deployment list-publishing-credentials --resource-group $RESOURCE_GROUP --name $APP_SERVICE_NAME --query publishingUserName --output tsv

Write-Host "✅ NMS BACKEND App Service created successfully!" -ForegroundColor Green
Write-Host "🌐 App Service URL: https://$APP_SERVICE_NAME.azurewebsites.net" -ForegroundColor Cyan
Write-Host "🔗 Git deployment URL: https://$DEPLOYMENT_URL@$APP_SERVICE_NAME.scm.azurewebsites.net/$APP_SERVICE_NAME.git" -ForegroundColor Cyan
Write-Host ""
Write-Host "📋 App Service Details:" -ForegroundColor White
Write-Host "   Name: $APP_SERVICE_DISPLAY_NAME" -ForegroundColor White
Write-Host "   URL: https://$APP_SERVICE_NAME.azurewebsites.net" -ForegroundColor White
Write-Host "   Resource Group: $RESOURCE_GROUP" -ForegroundColor White
Write-Host "   Platform: Linux" -ForegroundColor White
Write-Host "   Runtime: Node.js 18 LTS" -ForegroundColor White

Write-Host ""
Write-Host "📝 Next steps:" -ForegroundColor White
Write-Host "1. Update the environment variables with your actual values" -ForegroundColor White
Write-Host "2. Navigate to the backend directory: cd backend" -ForegroundColor White
Write-Host "3. Deploy your backend code using Git:" -ForegroundColor White
Write-Host "   git remote add azure https://$DEPLOYMENT_URL@$APP_SERVICE_NAME.scm.azurewebsites.net/$APP_SERVICE_NAME.git" -ForegroundColor White
Write-Host "   git push azure main" -ForegroundColor White
Write-Host "4. Test the deployment at: https://$APP_SERVICE_NAME.azurewebsites.net" -ForegroundColor White
