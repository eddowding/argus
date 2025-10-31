# PocketPoppins - System Overview

## See Also
- `README.md` - Main application setup and features
- `../DEVELOPER_GUIDELINES.md` - Development patterns, RLS guidelines, E.164 phone standards
- `../BAILEYS_DEEP_DIVE.md` - WhatsApp integration technical deep dive
- `docs/architecture/README.md` - Complete architecture documentation with C4 diagrams
- `docs/TROUBLESHOOTING_HUB.md` - Central debugging and issue resolution guide
- `docs/DEPLOYMENT_HUB.md` - Complete deployment guide for Railway and Vercel
- `docs/SECURITY_HUB.md` - RLS, authentication, E.164, and security patterns
- `DEPLOYMENT.md` - Production deployment instructions
- `docs/DATABASE_SETUP.md` - Database schema and setup guide

## Executive Summary

PocketPoppins is a WhatsApp message capture and analysis system designed for family communication tracking. It provides a secure, privacy-focused solution for parents to monitor and analyze WhatsApp conversations, with automatic message classification and sentiment analysis. The system uses a modern architecture with Next.js for the web interface, Supabase for backend services, and Baileys for WhatsApp integration.

## Core Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         User Layer                              │
├─────────────────────────────────────────────────────────────────┤
│  Next.js Web App (localhost:3000 / production domain)           │
│  - Authentication UI                                            │
│  - Message Dashboard                                            │
│  - WhatsApp QR Code Display                                     │
│  - Real-time Message Updates                                    │
└─────────────────────────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Service Layer                              │
├─────────────────────────────────────────────────────────────────┤
│  Supabase Backend Services                                      │
│  - PostgreSQL Database with RLS                                 │
│  - Authentication & Authorization                               │
│  - Real-time Subscriptions                                      │
│  - Edge Functions (future)                                      │
└─────────────────────────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Integration Layer                           │
├─────────────────────────────────────────────────────────────────┤
│  WhatsApp Worker (Node.js with Baileys)                         │
│  - Shared Connection Mode (parentlog-shared)                    │
│  - Message Processing & Routing                                 │
│  - Session Persistence                                          │
│  - Rate Limiting & Error Handling                               │
└─────────────────────────────────────────────────────────────────┘
```

### Technology Stack

#### Frontend (apps/web)
- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript 5.9
- **Styling**: Tailwind CSS v4
- **UI Components**: Custom React components
- **State Management**: React hooks with Supabase real-time
- **Authentication**: Supabase Auth with email/password

#### Backend Worker (apps/worker)
- **Runtime**: Node.js 20+
- **Language**: TypeScript
- **WhatsApp Library**: @whiskeysockets/baileys 6.17
- **Build Tool**: tsup
- **Process Management**: PM2 (production) / tsx (development)
- **Logging**: Pino with pretty-print

#### Database (Supabase)
- **Database**: PostgreSQL 17
- **Security**: Row Level Security (RLS) policies
- **Tables**:
  - `profiles`: User profiles and WhatsApp connection status
  - `whatsapp_sessions`: Session state persistence
  - `messages`: Captured WhatsApp messages
  - `message_analysis`: Classification and sentiment results
  - `family_accounts`: Multi-user family grouping
  - `family_members`: Family member phone associations
  - `system_config`: Shared connection configuration

### Key Design Decisions

1. **Shared WhatsApp Connection**: Single WhatsApp connection serves multiple users through phone number routing
2. **Session Persistence**: WhatsApp sessions stored in database to survive deployments
3. **Row Level Security**: Database-level security ensures data isolation
4. **Real-time Updates**: Supabase subscriptions for instant message delivery
5. **Rate Limiting**: Conservative message processing to avoid WhatsApp bans

## Implementation Details

### WhatsApp Integration

#### Connection Management
```typescript
// Shared connection singleton pattern
class SharedWhatsAppConnection {
  private static instance: SharedWhatsAppConnection
  private sock: WASocket | null = null
  private currentStatus: string = 'disconnected'

  // Handles QR code generation, connection state, and reconnection logic
}
```

#### Message Processing Pipeline
1. **Reception**: Baileys receives WhatsApp message
2. **Validation**: Skip system stubs, self-messages, empty content
3. **Routing**: Match sender phone to registered family member
4. **Storage**: Save to database with appropriate user assignment
5. **Response**: Send registration prompt or confirmation
6. **Analysis**: Async classification and sentiment detection

#### Session Management
- **Storage**: Auth state persisted in `system_config` table
- **Recovery**: Automatic session restoration on worker restart
- **Encryption**: Signal protocol keys managed by Baileys
- **Clearing**: Force reconnect clears all session keys for fresh start

### Security Architecture

#### Authentication Flow
1. User registers with email/password
2. Email verification required
3. Supabase Auth creates session JWT
4. JWT used for all API requests
5. RLS policies enforce data access

#### Row Level Security Policies
```sql
-- Users can only see their own messages
CREATE POLICY "Users can view own messages" ON messages
  FOR SELECT USING (auth.uid() = user_id);

-- Service role has full access for worker operations
CREATE POLICY "Service role full access" ON messages
  FOR ALL USING (auth.jwt()->>'role' = 'service_role');
```

#### Data Privacy
- No message content leaves the system
- WhatsApp credentials encrypted at rest
- User isolation enforced at database level
- No cross-user data leakage possible

### Message Analysis System

#### Classification Categories
- **Links**: URLs and web references
- **Questions**: Question marks and interrogative words
- **Decisions**: Decision-making keywords
- **Important**: Urgent or priority markers
- **Milestones**: Child development markers
- **Medical**: Health-related content
- **Activities**: Daily routine mentions

#### Sentiment Analysis
- **Positive**: Happy, excited, proud indicators
- **Negative**: Worried, frustrated, sick indicators
- **Neutral**: No clear emotional markers

### Error Handling & Recovery

#### Connection Failures
- Exponential backoff with max 10 attempts
- Session persistence for quick recovery
- Automatic reconnection on network issues
- Force reconnect API for manual intervention

#### Message Processing Errors
- Invalid PreKey: Clear session and reconnect
- Rate limits: Queue with delay
- Decryption failures: Retry with fresh keys
- Database errors: Log and skip message

## Operational Guide

### Deployment Configuration

#### Railway Deployment (Worker)
```json
{
  "build": {
    "builder": "NIXPACKS"
  },
  "deploy": {
    "startCommand": "cd apps/worker && pnpm start",
    "healthcheckPath": "/health",
    "restartPolicyType": "ON_FAILURE"
  }
}
```

#### Vercel Deployment (Web)
```json
{
  "buildCommand": "cd ../.. && pnpm build:web",
  "outputDirectory": "apps/web/.next",
  "installCommand": "pnpm install"
}
```

### Environment Variables

#### Required for Web App
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Public anonymous key
- `SUPABASE_SERVICE_ROLE_KEY`: Service role key (server-side only)
- `WORKER_URL`: Worker service endpoint
- `NEXT_PUBLIC_APP_URL`: Web app URL

#### Required for Worker
- `SUPABASE_URL`: Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Service role key
- `SHARED_FALLBACK_USER_ID`: System user UUID for unregistered messages
- `WORKER_PORT`: HTTP server port (default: 3003)
- `NODE_ENV`: development | production

### Monitoring & Maintenance

#### Health Checks
- **Worker**: GET /health - Returns connection status
- **Database**: Monitor Supabase dashboard for errors
- **Messages**: Check for processing delays or failures

#### Common Issues & Solutions

1. **Empty messages with "No session record"**
   - Cause: Encryption key mismatch
   - Solution: Force reconnect via /shared/reconnect API

2. **Messages not appearing in dashboard**
   - Cause: User ID mismatch or RLS policy issue
   - Solution: Verify user_id assignment and auth status

3. **QR code not generating**
   - Cause: Worker not connected or database issue
   - Solution: Check worker logs and database connection

4. **Self-message loop**
   - Cause: Worker processing its own number
   - Solution: Skip messages from connection's own number

### Performance Considerations

#### Rate Limits
- **WhatsApp**: 60 messages/minute to avoid bans
- **Database**: Connection pooling for concurrent operations
- **Worker**: Single-threaded, async message processing

#### Scaling Limitations
- **Current**: Single worker, ~10 concurrent users max
- **Future**: Multi-worker with user assignment
- **Database**: Add indexes for message queries

## Development Workflow

### Local Development Setup

1. **Install Dependencies**
   ```bash
   pnpm install
   ```

2. **Start Services**
   ```bash
   # Terminal 1 - Worker
   cd apps/worker && pnpm dev

   # Terminal 2 - Web App
   cd apps/web && pnpm dev
   ```

3. **Database Setup**
   - Create Supabase project
   - Run schema.sql in SQL editor
   - Configure environment variables

### Code Organization

```
parentlog/
├── apps/
│   ├── web/                      # Next.js frontend
│   │   ├── app/                  # App router pages
│   │   │   ├── (auth)/          # Auth pages
│   │   │   ├── (dashboard)/     # Protected pages
│   │   │   └── api/             # API routes
│   │   ├── components/          # React components
│   │   └── lib/                 # Utilities
│   │
│   └── worker/                   # WhatsApp worker
│       └── src/
│           ├── index.ts         # HTTP server & main
│           └── lib/             # Core logic
│               ├── shared-whatsapp-connection.ts
│               ├── system-auth-state.ts
│               └── media-handler.ts
│
└── packages/
    └── database/                # Shared schema
        └── src/
            └── schema.sql       # Database DDL
```

### Testing Strategy

#### Unit Tests (Future)
- Component testing with React Testing Library
- Worker logic testing with Jest
- Database query testing with Supabase client

#### Integration Tests
- WhatsApp connection flow
- Message processing pipeline
- Authentication and authorization

#### Manual Testing Checklist
- [ ] User registration and email verification
- [ ] WhatsApp QR code scanning
- [ ] Message send/receive
- [ ] Dashboard real-time updates
- [ ] Session persistence across restarts
- [ ] Error recovery scenarios

## Future Enhancements

### Planned Features

1. **Media Support**
   - Image message capture
   - Video and audio messages
   - Document attachments
   - Media storage in Supabase Storage

2. **Advanced Analysis**
   - GPT-powered message analysis
   - Custom classification models
   - Conversation threading
   - Topic extraction

3. **User Experience**
   - Message search functionality
   - Export capabilities (CSV, PDF)
   - Scheduled digest emails
   - Mobile app (React Native)

4. **Scalability**
   - Multi-worker architecture
   - User-to-worker assignment
   - Horizontal scaling support
   - Queue-based processing

5. **Family Features**
   - Multi-child support
   - Shared family dashboard
   - Role-based permissions
   - Activity reports

### Technical Debt

1. **Code Quality**
   - Add comprehensive error types
   - Implement proper logging strategy
   - Add request tracing
   - Improve TypeScript strictness

2. **Testing**
   - Add unit test coverage
   - Implement E2E tests
   - Add performance benchmarks
   - Create load testing suite

3. **Documentation**
   - API documentation (OpenAPI)
   - Component storybook
   - Architecture decision records
   - Deployment playbooks

## Maintenance Guidelines

### Regular Tasks

#### Daily
- Monitor worker health status
- Check for failed messages
- Review error logs

#### Weekly
- Clear old session data
- Review message processing metrics
- Check WhatsApp connection stability

#### Monthly
- Update dependencies
- Review security advisories
- Backup database
- Performance analysis

### Update Procedures

1. **Dependency Updates**
   ```bash
   pnpm update --interactive
   pnpm audit
   pnpm test
   ```

2. **Database Migrations**
   - Test in development
   - Backup production
   - Apply during low traffic
   - Verify RLS policies

3. **Worker Updates**
   - Build and test locally
   - Deploy to staging
   - Monitor for errors
   - Deploy to production

### Security Considerations

1. **API Keys**
   - Rotate regularly
   - Never commit to repository
   - Use environment variables
   - Limit scope appropriately

2. **Database Access**
   - Service role key only on worker
   - Anon key only for public operations
   - RLS policies always enabled
   - Regular security audits

3. **WhatsApp Sessions**
   - Clear inactive sessions
   - Monitor for suspicious activity
   - Implement session timeout
   - Log all connection events

## Troubleshooting Guide

### Debug Checklist

1. **Worker Issues**
   - [ ] Check worker logs
   - [ ] Verify environment variables
   - [ ] Test database connection
   - [ ] Check WhatsApp session status

2. **Message Issues**
   - [ ] Verify user assignment
   - [ ] Check message content
   - [ ] Review classification logic
   - [ ] Test rate limiting

3. **Frontend Issues**
   - [ ] Check browser console
   - [ ] Verify API responses
   - [ ] Test authentication
   - [ ] Check real-time subscriptions

### Common Error Messages

| Error | Cause | Solution |
|-------|-------|----------|
| "Invalid PreKey ID" | Encryption mismatch | Force reconnect |
| "No session record" | Missing session | Clear and reconnect |
| "Rate limit exceeded" | Too many messages | Wait and retry |
| "Foreign key violation" | Invalid user_id | Check user exists |
| "RLS policy violation" | Authorization issue | Verify user auth |

## Contact & Support

### Development Team
- **Architecture**: System design and technical decisions
- **Frontend**: Next.js and React components
- **Backend**: Worker and WhatsApp integration
- **Database**: Supabase and SQL optimization

### Resources
- **Repository**: Internal GitLab/GitHub
- **Documentation**: This file and inline comments
- **Issues**: Project issue tracker
- **Deployment**: Railway (worker), Vercel (web)

---

*Last Updated: September 2024*
*Version: 1.0.0*
*Status: Production Ready*