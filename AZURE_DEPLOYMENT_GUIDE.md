# Azure App Service Deployment Guide

## Prerequisites
- Azure CLI installed and logged in
- Azure subscription with billing enabled
- Your backend code ready

## Step 1: Create Azure App Service

### Option A: Using Azure CLI (Recommended)

1. **Login to Azure:**
   ```bash
   az login
   ```

2. **Run the deployment script:**
   ```bash
   chmod +x deploy-to-azure.sh
   ./deploy-to-azure.sh
   ```

### Option B: Using Azure Portal

1. Go to [Azure Portal](https://portal.azure.com)
2. Click "Create a resource"
3. Search for "App Service"
4. Click "Create"
5. Fill in the details:
   - **Resource Group:** Create new: `ECG-NMS-RG`
   - **Name:** `ecg-nms-backend`
   - **Publish:** Code
   - **Runtime stack:** Node.js 18 LTS
   - **Operating System:** Linux
   - **Region:** Choose closest to your users
   - **App Service Plan:** Create new (Basic B1)

## Step 2: Configure Environment Variables

### In Azure Portal:
1. Go to your App Service
2. Navigate to "Settings" → "Configuration"
3. Add these Application Settings:

```env
NODE_ENV=production
PORT=3000
AZURE_AD_AUDIENCE=your_azure_ad_audience
AZURE_AD_TENANT_ID=your_azure_tenant_id
AZURE_AD_CLIENT_ID=your_azure_client_id
COSMOS_DB_ENDPOINT=your_cosmos_db_endpoint
COSMOS_DB_KEY=your_cosmos_db_key
COSMOS_DB_DATABASE=your_database_name
FRONTEND_URL=https://your-coolify-domain.coolify.io
NETLIFY_URL=https://your-netlify-domain.netlify.app
```

### Using Azure CLI:
```bash
az webapp config appsettings set \
  --resource-group ECG-NMS-RG \
  --name ecg-nms-backend \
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

## Step 3: Deploy Backend Code

### Option A: Using Git Deployment

1. **Get deployment credentials:**
   ```bash
   az webapp deployment list-publishing-credentials \
     --resource-group ECG-NMS-RG \
     --name ecg-nms-backend \
     --query publishingUserName \
     --output tsv
   ```

2. **Add Azure remote to your repository:**
   ```bash
   git remote add azure https://[username]@ecg-nms-backend.scm.azurewebsites.net/ecg-nms-backend.git
   ```

3. **Deploy to Azure:**
   ```bash
   git push azure master
   ```

### Option B: Using Azure Portal

1. Go to your App Service
2. Navigate to "Deployment Center"
3. Choose "GitHub" or "Local Git/FTPS credentials"
4. Follow the setup wizard

## Step 4: Test Deployment

1. **Check if the app is running:**
   ```bash
   curl https://ecg-nms-backend.azurewebsites.net/
   ```

2. **Check logs:**
   ```bash
   az webapp log tail --resource-group ECG-NMS-RG --name ecg-nms-backend
   ```

## Step 5: Update Frontend Configuration

Update your frontend environment variables to point to the new backend:

```env
VITE_API_BASE_URL=https://ecg-nms-backend.azurewebsites.net
```

## Troubleshooting

### Common Issues:

1. **App not starting:**
   - Check environment variables are set correctly
   - Verify Node.js version compatibility
   - Check application logs

2. **CORS errors:**
   - Ensure FRONTEND_URL and NETLIFY_URL are set correctly
   - Verify the frontend domain is in the CORS allowed list

3. **Authentication errors:**
   - Verify Azure AD configuration
   - Check JWT token validation
   - Ensure all required environment variables are set

### Useful Commands:

```bash
# View app logs
az webapp log tail --resource-group ECG-NMS-RG --name ecg-nms-backend

# Restart app
az webapp restart --resource-group ECG-NMS-RG --name ecg-nms-backend

# Check app status
az webapp show --resource-group ECG-NMS-RG --name ecg-nms-backend

# Update app settings
az webapp config appsettings set --resource-group ECG-NMS-RG --name ecg-nms-backend --settings NODE_ENV=production
```

## Cost Optimization

- Use Basic B1 plan for development/testing
- Consider scaling down during non-business hours
- Monitor usage in Azure Portal

## Security Best Practices

- Use Azure Key Vault for sensitive environment variables
- Enable HTTPS only
- Configure proper CORS settings
- Regular security updates
- Monitor application logs for suspicious activity

