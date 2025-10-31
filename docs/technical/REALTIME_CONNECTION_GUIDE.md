# Realtime Connection Guide

## Multiple Session Support

PocketPoppins supports **simultaneous sessions** across different environments (localhost, Vercel production, staging, etc.). Each session maintains its own authentication state and can receive real-time updates independently.

### How It Works

1. **Authentication**: Each browser session stores auth cookies for its specific domain (localhost vs vercel.app)
2. **Database**: All sessions connect to the same Supabase database
3. **Real-time**: Each session establishes independent real-time subscriptions filtered by `user_id`
4. **Worker**: One shared worker on Railway handles WhatsApp messages for all users

### Expected Behavior

✅ **What SHOULD work:**
- Log in on localhost and Vercel simultaneously
- Both sessions see the same messages from the database
- Both sessions receive real-time updates when new messages arrive
- Independent UI state (scroll position, filters, etc.)

❌ **What WON'T work:**
- Synchronized UI state between sessions (different browsers/tabs manage their own state)
- Sharing the same realtime connection (each gets its own)

## Troubleshooting Connection Issues

### Check Connection Status

Look for the connection indicator in the UI:
- 🟢 **Green pulsing dot**: Connected and receiving real-time updates
- 🟡 **Yellow pulsing dot**: Connecting...
- 🔴 **Red dot**: Connection error

Hover over the status text to see detailed information including:
- Current connection status
- Number of reconnection attempts

### Common Issues

#### 1. "Connection Error" or "Timed Out"

**Cause**: Network issues, firewall blocking WebSocket connections, or Supabase service interruption

**Solution**:
- Check your network connection
- Verify Supabase service status
- Click "Reconnect" button (appears after 5 failed attempts)
- Check browser console for detailed error messages (prefixed with `[MessagesView]` or `[Timeline]`)

#### 2. Only One Session Works at a Time

**Cause**: Likely hitting Supabase realtime connection limits (free tier limits concurrent connections)

**Solution**:
- Upgrade Supabase plan for more concurrent connections
- Use localhost for development, Vercel for production/testing
- Check Supabase dashboard for connection usage metrics

#### 3. Not Receiving Real-time Updates

**Cause**:
- RLS policies blocking access
- Subscription filter mismatch
- Connection dropped silently

**Solution**:
- Check browser console for `[MessagesView]` or `[Timeline]` logs
- Verify RLS policies allow your user to read messages
- Click "Refresh" to manually fetch latest data
- Wait for automatic reconnection (exponential backoff: 3s, 4.5s, 6.75s...)

#### 4. Different Environment Variables

**Cause**: Localhost and Vercel pointing to different Supabase projects

**Solution**:
- Verify `NEXT_PUBLIC_SUPABASE_URL` matches across environments
- Check `NEXT_PUBLIC_SUPABASE_ANON_KEY` is the same
- Ensure both use the same Supabase project

### Debugging Tools

#### Browser Console Logs

Each component logs detailed connection information:

```javascript
// Connection attempt
[MessagesView] Attempting to connect to realtime...
{userId: "abc123", attempt: 1, timestamp: "2025-01-15T10:30:00.000Z"}

// Successful connection
[MessagesView] Successfully subscribed to realtime updates

// Connection failure
[MessagesView] Realtime connection failed: CHANNEL_ERROR

// Reconnection scheduled
[MessagesView] Scheduling reconnect in 4500ms...
```

#### Network Tab

Check WebSocket connections:
1. Open browser DevTools → Network tab
2. Filter by "WS" (WebSocket)
3. Look for connections to Supabase realtime endpoint
4. Check connection status and frames

## Automatic Reconnection

The app automatically attempts to reconnect when:
- Connection is lost
- Timeout occurs
- Channel error happens

**Reconnection strategy:**
- Exponential backoff: 3s → 4.5s → 6.75s → 10.125s → 15.1875s
- Maximum 5 automatic attempts
- After 5 failures, manual "Reconnect" button appears

## Environment Configuration

### Required Variables

Both localhost and production MUST have:

```env
# Supabase Connection
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Worker URL (shared across all environments)
WORKER_URL=https://groupbioworker-production.up.railway.app
```

### Vercel Configuration

Ensure environment variables are set in:
- Vercel Dashboard → Settings → Environment Variables
- Apply to: Production, Preview, and Development

### Testing Multiple Sessions

1. **Localhost**: `pnpm dev` → http://localhost:3000
2. **Vercel Preview**: Deploy PR → preview URL
3. **Vercel Production**: Merge to main → production URL

Each should work independently while connected to the same Supabase database.

## Performance Considerations

### Supabase Free Tier Limits

- 200 realtime connections max
- 2GB database size
- 500MB storage

Each browser tab/window consumes 1-2 connections (depends on active subscriptions).

### Optimizations

1. **Close unused tabs** to free up connections
2. **Use refresh button** instead of keeping many tabs open with live updates
3. **Monitor connection count** in Supabase dashboard

## Support

If you continue experiencing issues:

1. Check Supabase dashboard for service interruptions
2. Review browser console logs for errors
3. Verify environment variables match across environments
4. Test with a single session first, then add more
5. Check network/firewall settings for WebSocket blocking
