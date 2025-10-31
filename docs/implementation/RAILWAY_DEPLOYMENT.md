# Railway Deployment Guide

## Overview
This guide covers deploying the GroupBio Worker service to Railway.

## Required Environment Variables

Set these environment variables in your Railway project dashboard:

### Essential Variables
- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Your Supabase service role key (with bypass RLS permissions)

### Optional Variables
- `NODE_ENV` - Set to `production` (defaults to this in nixpacks.toml)
- `WORKER_PORT` - Custom port (Railway's `PORT` variable takes precedence)

## Deployment Steps

1. **Connect Repository**
   - Link your GitHub repository to Railway
   - Select the `parentlog` directory as the source

2. **Set Environment Variables**
   - Go to your Railway project dashboard
   - Add the required environment variables listed above

3. **Deploy**
   - Railway will automatically deploy using the configurations in:
     - `railway.json` - deployment settings
     - `nixpacks.toml` - build configuration

## Health Check
The worker service exposes a health check endpoint at `/health` that Railway uses to verify the deployment is successful.

## Troubleshooting

### Common Issues

1. **Health Check Failures**
   - Check that `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set correctly
   - Review the deployment logs for startup errors
   - The service may take 30-60 seconds to initialize WhatsApp connections

2. **Build Failures**
   - Ensure all dependencies are listed in `package.json`
   - Check that the monorepo structure is correctly handled by the build process

3. **Environment Variable Issues**
   - The worker will exit early if required environment variables are missing
   - Check the logs for "Missing required environment variables" messages

### Log Analysis
- Railway provides real-time logs in the dashboard
- Look for "Worker service initialization completed successfully" for successful startup
- Check for errors during the initialization of WhatsApp connections

## Configuration Files

- `railway.json` - Railway deployment configuration
- `nixpacks.toml` - Build and runtime configuration
- `apps/worker/package.json` - Dependencies and scripts

## Features Supported
- Health checks for Railway monitoring
- Graceful shutdown handling
- Robust error handling during startup
- Environment variable validation