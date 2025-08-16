#!/bin/bash

# Azure App Service Deployment Script for NMS BACKEND
# Replace these variables with your actual values

RESOURCE_GROUP="ECG-NMS-RG"
APP_SERVICE_NAME="nms-backend"
APP_SERVICE_DISPLAY_NAME="NMS BACKEND"
LOCATION="East US"

echo "🚀 Starting Azure App Service deployment for NMS BACKEND..."

# 1. Create Resource Group (if it doesn't exist)
echo "📦 Creating/Checking Resource Group..."
az group create --name $RESOURCE_GROUP --location $LOCATION

# 2. Create App Service Plan (Linux)
echo "📋 Creating Linux App Service Plan..."
az appservice plan create \
  --name "nms-backend-plan" \
  --resource-group $RESOURCE_GROUP \
  --sku B1 \
  --is-linux \
  --location $LOCATION

# 3. Create App Service with Node.js runtime
echo "🌐 Creating NMS BACKEND App Service..."
az webapp create \
  --resource-group $RESOURCE_GROUP \
  --plan "nms-backend-plan" \
  --name $APP_SERVICE_NAME \
  --runtime "NODE|18-lts" \
  --deployment-local-git

# 4. Configure environment variables
echo "⚙️  Configuring environment variables..."
az webapp config appsettings set \
  --resource-group $RESOURCE_GROUP \
  --name $APP_SERVICE_NAME \
  --settings \
    NODE_ENV=production \
    PORT=3000 \
    AZURE_AD_AUDIENCE="your_azure_ad_audience" \
    AZURE_AD_TENANT_ID="your_azure_tenant_id" \
    AZURE_AD_CLIENT_ID="your_azure_client_id" \
    COSMOS_DB_ENDPOINT="your_cosmos_db_endpoint" \
    COSMOS_DB_KEY="your_cosmos_db_key" \
    COSMOS_DB_DATABASE="your_database_name" \
    FRONTEND_URL="https://your-coolify-domain.coolify.io" \
    NETLIFY_URL="https://your-netlify-domain.netlify.app"

# 5. Configure startup command for the backend
echo "🔧 Configuring startup command..."
az webapp config set \
  --resource-group $RESOURCE_GROUP \
  --name $APP_SERVICE_NAME \
  --startup-file "npm start"

# 6. Get deployment URL
echo "🔗 Getting deployment URL..."
DEPLOYMENT_URL=$(az webapp deployment list-publishing-credentials --resource-group $RESOURCE_GROUP --name $APP_SERVICE_NAME --query publishingUserName --output tsv)

echo "✅ NMS BACKEND App Service created successfully!"
echo "🌐 App Service URL: https://$APP_SERVICE_NAME.azurewebsites.net"
echo "🔗 Git deployment URL: https://$DEPLOYMENT_URL@$APP_SERVICE_NAME.scm.azurewebsites.net/$APP_SERVICE_NAME.git"
echo ""
echo "📋 App Service Details:"
echo "   Name: $APP_SERVICE_DISPLAY_NAME"
echo "   URL: https://$APP_SERVICE_NAME.azurewebsites.net"
echo "   Resource Group: $RESOURCE_GROUP"
echo "   Platform: Linux"
echo "   Runtime: Node.js 18 LTS"

echo ""
echo "📝 Next steps:"
echo "1. Update the environment variables with your actual values"
echo "2. Navigate to the backend directory: cd backend"
echo "3. Deploy your backend code using Git:"
echo "   git remote add azure https://$DEPLOYMENT_URL@$APP_SERVICE_NAME.scm.azurewebsites.net/$APP_SERVICE_NAME.git"
echo "   git push azure main"
echo "4. Test the deployment at: https://$APP_SERVICE_NAME.azurewebsites.net"
