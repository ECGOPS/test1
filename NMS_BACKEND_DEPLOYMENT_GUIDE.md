# NMS BACKEND Deployment Guide

This guide will help you deploy the NMS BACKEND to Azure App Service with a Linux server.

## Prerequisites

1. **Azure CLI** installed and configured
2. **Git** installed
3. **Node.js** (for local testing)
4. Azure subscription with appropriate permissions

## Quick Deployment

### Option 1: Using Bash Script (Linux/macOS/WSL)

```bash
# Make the script executable
chmod +x deploy-to-azure.sh

# Run the deployment script
./deploy-to-azure.sh
```

### Option 2: Using PowerShell Script (Windows)

```powershell
# Run the deployment script
.\deploy-to-azure.ps1
```

## Manual Deployment Steps

If you prefer to run the commands manually:

### 1. Create Resource Group

```bash
az group create --name "ECG-NMS-RG" --location "East US"
```

### 2. Create App Service Plan (Linux)

```bash
az appservice plan create \
  --name "nms-backend-plan" \
  --resource-group "ECG-NMS-RG" \
  --sku B1 \
  --is-linux \
  --location "East US"
```

### 3. Create App Service

```bash
az webapp create \
  --resource-group "ECG-NMS-RG" \
  --plan "nms-backend-plan" \
  --name "nms-backend" \
  --runtime "NODE|18-lts" \
  --deployment-local-git
```

### 4. Configure Environment Variables

```bash
az webapp config appsettings set \
  --resource-group "ECG-NMS-RG" \
  --name "nms-backend" \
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
```

### 5. Configure Startup Command

```bash
az webapp config set \
  --resource-group "ECG-NMS-RG" \
  --name "nms-backend" \
  --startup-file "npm start"
```

## Deploying the Backend Code

### 1. Navigate to Backend Directory

```bash
cd backend
```

### 2. Initialize Git (if not already done)

```bash
git init
git add .
git commit -m "Initial backend commit"
```

### 3. Add Azure Remote and Deploy

```bash
# Get the deployment URL
DEPLOYMENT_URL=$(az webapp deployment list-publishing-credentials --resource-group "ECG-NMS-RG" --name "nms-backend" --query publishingUserName --output tsv)

# Add Azure remote
git remote add azure https://$DEPLOYMENT_URL@nms-backend.scm.azurewebsites.net/nms-backend.git

# Deploy to Azure
git push azure main
```

## App Service Details

- **Name**: NMS BACKEND
- **URL**: https://nms-backend.azurewebsites.net
- **Resource Group**: ECG-NMS-RG
- **Platform**: Linux
- **Runtime**: Node.js 18 LTS
- **Plan**: nms-backend-plan (B1)

## Environment Variables

Make sure to update these environment variables with your actual values:

- `AZURE_AD_AUDIENCE`: Your Azure AD application audience
- `AZURE_AD_TENANT_ID`: Your Azure AD tenant ID
- `AZURE_AD_CLIENT_ID`: Your Azure AD client ID
- `COSMOS_DB_ENDPOINT`: Your Cosmos DB endpoint
- `COSMOS_DB_KEY`: Your Cosmos DB access key
- `COSMOS_DB_DATABASE`: Your database name
- `FRONTEND_URL`: Your frontend application URL
- `NETLIFY_URL`: Your Netlify deployment URL

## Testing the Deployment

1. **Check App Service Status**:
   ```bash
   az webapp show --resource-group "ECG-NMS-RG" --name "nms-backend"
   ```

2. **View Logs**:
   ```bash
   az webapp log tail --resource-group "ECG-NMS-RG" --name "nms-backend"
   ```

3. **Test the API**:
   ```bash
   curl https://nms-backend.azurewebsites.net/health
   ```

## Troubleshooting

### Common Issues

1. **Deployment Fails**: Check if all dependencies are in `package.json`
2. **App Won't Start**: Verify the startup command is correct (`npm start`)
3. **Environment Variables**: Ensure all required variables are set
4. **Port Issues**: The app should listen on the port specified by the `PORT` environment variable

### Useful Commands

```bash
# Restart the app service
az webapp restart --resource-group "ECG-NMS-RG" --name "nms-backend"

# View app settings
az webapp config appsettings list --resource-group "ECG-NMS-RG" --name "nms-backend"

# Update app settings
az webapp config appsettings set --resource-group "ECG-NMS-RG" --name "nms-backend" --settings KEY=VALUE

# View deployment slots
az webapp deployment slot list --resource-group "ECG-NMS-RG" --name "nms-backend"
```

## Cost Optimization

- The current plan is B1 (Basic tier)
- Consider scaling down to F1 (Free tier) for development
- Monitor usage in Azure Portal to optimize costs

## Security Considerations

1. **Environment Variables**: Never commit sensitive values to Git
2. **HTTPS**: App Service automatically provides HTTPS
3. **Authentication**: Configure Azure AD authentication as needed
4. **CORS**: Configure CORS settings for your frontend domains

## Next Steps

1. Set up continuous deployment from your Git repository
2. Configure custom domain (if needed)
3. Set up monitoring and alerting
4. Configure backup and disaster recovery
5. Set up staging environments

## Support

For issues with the deployment:
1. Check the Azure App Service logs
2. Verify all environment variables are set correctly
3. Ensure the backend code is compatible with Node.js 18
4. Contact your Azure administrator for permission issues
