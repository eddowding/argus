# PocketPoppins Architecture Documentation

Welcome to the comprehensive architecture documentation for PocketPoppins - a WhatsApp-based family memory platform.

## 📚 Documentation Structure

This directory contains complete architectural documentation organized using industry-standard frameworks:

### Core Documentation

| Document | Description | Framework |
|----------|-------------|-----------|
| **[C4 Model Diagrams](./01-c4-diagrams.md)** | Visual architecture diagrams at multiple levels of abstraction | C4 Model |
| **[Arc42 Architecture](./02-arc42-architecture.md)** | Comprehensive architecture documentation covering all aspects | Arc42 |
| **[Data Architecture](./03-data-architecture.md)** | Database schema, relationships, and data access patterns | Custom |
| **[Security Architecture](./04-security-architecture.md)** | Security controls, RLS policies, and compliance | Custom |
| **[Deployment & Infrastructure](./05-deployment-infrastructure.md)** | Deployment workflows, platform configuration, scaling | Custom |

### Architecture Decision Records (ADRs)

[**ADRs Directory**](./adrs/) - Historical record of architectural decisions

Key ADRs:
- [ADR-001: Use Baileys for WhatsApp](./adrs/001-use-baileys-for-whatsapp.md)
- [ADR-002: Use Supabase for Backend](./adrs/002-supabase-backend.md)
- [ADR-004: Use Row Level Security](./adrs/004-row-level-security.md)
- [ADR-005: Service Role for Admin Operations](./adrs/005-service-role-for-admin.md)

## 🎯 Quick Reference

### System Overview

PocketPoppins is a **WhatsApp-based family memory platform** that captures and organizes messages into a searchable timeline.

**Core Architecture**:
```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Next.js    │────▶│   Supabase   │◀────│   Baileys    │
│   Web App    │     │   Database   │     │   Worker     │
└──────────────┘     └──────────────┘     └──────────────┘
     Vercel            PostgreSQL            Railway.app
```

### Key Architectural Patterns

| Pattern | Implementation | Rationale |
|---------|----------------|-----------|
| **Multi-Tenancy** | Family-based data isolation via RLS | Security, data privacy |
| **Serverless Frontend** | Next.js on Vercel | Scalability, zero ops |
| **Stateful Worker** | Single Node.js process on Railway | WhatsApp connection requirements |
| **Event-Driven** | Supabase Realtime WebSocket | Real-time UI updates |
| **Service Role Pattern** | Separate admin client bypassing RLS | Cross-family operations |

### Technology Stack

**Frontend**:
- Next.js 15 (App Router, React 19)
- TypeScript 5.9
- Tailwind CSS v4
- shadcn/ui components

**Backend**:
- Node.js 20+ (Worker)
- Baileys (WhatsApp Web API)
- PostgreSQL (Supabase)
- Row Level Security (RLS)

**Infrastructure**:
- Vercel (Web hosting)
- Railway.app (Worker hosting)
- Supabase (Database, Auth, Realtime)

## 🏗️ Architecture Principles

### 1. Security by Default
- Row Level Security enforced on all tables
- HTTPS everywhere
- Service role only for admin operations
- Input validation at all layers

### 2. Simplicity Over Complexity
- Monorepo with pnpm workspaces
- Standard tools (PostgreSQL, TypeScript)
- Minimal abstractions
- Clear separation of concerns

### 3. Developer Experience
- Fast local development
- Type safety everywhere
- Clear error messages
- Comprehensive documentation

### 4. Scalability Constraints (Known)
- One worker per family (current limitation)
- PostgreSQL connection limits
- Designed for MVP → 50 families
- Future: Multi-tenant worker refactor

## 🔍 Architecture Views

### C4 Model (Hierarchical Views)

**Level 1 - System Context**:
- Users, external systems, platform boundaries
- See: [C4 Diagrams - System Context](./01-c4-diagrams.md#level-1-system-context-diagram)

**Level 2 - Container Diagram**:
- Web App, Worker, Database, Auth, Realtime
- See: [C4 Diagrams - Container](./01-c4-diagrams.md#level-2-container-diagram)

**Level 3 - Component Diagrams**:
- Internal components of Web App and Worker
- See: [C4 Diagrams - Component](./01-c4-diagrams.md#level-3-component-diagram-web-application)

### Data Model

**Core Entities**:
- `family_accounts` → `child_profiles`, `family_members`, `messages`
- `messages` → `message_analysis`, `message_media`
- `profiles` → `whatsapp_sessions`

**Full Schema**: See [Data Architecture](./03-data-architecture.md)

### Security Model

**Authentication**: Supabase Auth (email/password, JWT tokens)

**Authorization**: Row Level Security (RLS) policies

**Key Security Layers**:
1. User authentication (email verification required)
2. RLS policies (family-based isolation)
3. Service role pattern (admin operations)
4. HTTPS everywhere
5. Environment variable security

**Full Details**: See [Security Architecture](./04-security-architecture.md)

## 📖 How to Use This Documentation

### For New Team Members

1. **Start here**: Read this README for overview
2. **Understand the system**: Review [C4 Diagrams](./01-c4-diagrams.md)
3. **Deep dive**: Read [Arc42 Architecture](./02-arc42-architecture.md)
4. **Learn security**: Study [Security Architecture](./04-security-architecture.md)
5. **Understand deployment**: Review [Deployment Docs](./05-deployment-infrastructure.md)

### For Feature Development

1. **Check data model**: [Data Architecture](./03-data-architecture.md)
2. **Review ADRs**: [ADRs Directory](./adrs/) for context
3. **Security review**: [Security Architecture](./04-security-architecture.md) for RLS patterns
4. **Update docs**: Add new ADR if making architectural decision

### For Operations

1. **Deployment guide**: [Deployment Documentation](./05-deployment-infrastructure.md)
2. **Monitoring**: See deployment docs for platform-specific guides
3. **Troubleshooting**: Check deployment docs troubleshooting section
4. **Backups**: Database backup procedures in deployment docs

### For Security Audits

1. **Security overview**: [Security Architecture](./04-security-architecture.md)
2. **RLS policies**: [Data Architecture](./03-data-architecture.md#row-level-security-rls)
3. **ADR review**: [ADR-004 (RLS)](./adrs/004-row-level-security.md), [ADR-005 (Service Role)](./adrs/005-service-role-for-admin.md)
4. **Compliance**: See security docs for GDPR compliance

## 🚀 Getting Started

### Prerequisites

- Node.js 20+
- pnpm 9.0+
- Supabase account
- Vercel account (optional for deployment)
- Railway account (optional for worker deployment)

### Local Development Setup

```bash
# Clone repository
git clone https://github.com/your-org/parentlog.git
cd parentlog

# Install dependencies
pnpm install

# Configure environment
cp apps/web/.env.local.example apps/web/.env.local
cp apps/worker/.env.example apps/worker/.env
# Edit .env files with Supabase credentials

# Apply database schema
# Copy packages/database/src/schema.sql to Supabase SQL Editor and execute

# Start development servers
pnpm dev
```

**Full setup instructions**: See [README.md](../../README.md) in project root

## 📊 Architecture Metrics

### Complexity Metrics

| Metric | Value | Target |
|--------|-------|--------|
| **Containers** | 3 (Web, Worker, Database) | < 5 |
| **External Dependencies** | 3 (Vercel, Railway, Supabase) | < 5 |
| **Database Tables** | 10 | < 20 |
| **API Endpoints** | ~15 | < 50 |

### Quality Attributes

| Attribute | Current | Target |
|-----------|---------|--------|
| **Reliability** | Auto-reconnect | 99.9% uptime |
| **Security** | RLS + HTTPS | SOC 2 compliance |
| **Performance** | <2s message latency | <1s |
| **Scalability** | 50 families | 1000 families |
| **Maintainability** | 1 developer | 3-5 developers |

## 🔄 Architecture Evolution

### Current State (v1.0 - MVP)

- Single-worker architecture
- Basic message classification (regex)
- Email/password authentication
- Supabase free tier

### Near-Term Roadmap (v1.1-1.5)

- [ ] Media message support (images, videos)
- [ ] Advanced AI classification (GPT-4 integration)
- [ ] Search functionality (PostgreSQL full-text search)
- [ ] Two-factor authentication (2FA)
- [ ] Mobile app (React Native)

### Long-Term Vision (v2.0+)

- [ ] Multi-tenant worker (support 1000+ families)
- [ ] Microservices architecture (optional)
- [ ] Redis caching layer
- [ ] Advanced analytics dashboard
- [ ] Public API for integrations
- [ ] WhatsApp Business API migration

## 📝 Documentation Standards

### When to Update Architecture Docs

**Always update when**:
- Adding new container/service
- Changing database schema
- Adding/modifying RLS policies
- Making architectural decisions
- Changing deployment configuration

**Create ADR when**:
- Choosing between technology alternatives
- Making decisions with long-term impact
- Changing established patterns

### Documentation Templates

- **ADR Template**: [adrs/000-template.md](./adrs/000-template.md)
- **Diagrams**: Use Mermaid for maintainability
- **Code Examples**: Include both correct (✅) and incorrect (❌) patterns

## 🤝 Contributing to Architecture

### Architecture Review Process

1. **Propose**: Create GitHub issue describing architectural change
2. **Discuss**: Team reviews and discusses alternatives
3. **Document**: Create ADR documenting decision
4. **Implement**: Make code changes
5. **Update**: Update relevant architecture documentation
6. **Review**: Architecture review in pull request

### Architecture Governance

**Decision Authority**:
- **Tech Lead**: Final approval on architecture changes
- **Team**: Consensus on patterns and standards
- **Individual Contributors**: Implementation details

**Review Checklist**:
- [ ] ADR created for significant decisions
- [ ] Architecture diagrams updated
- [ ] Security implications reviewed
- [ ] Performance impact assessed
- [ ] Documentation updated

## 📚 Additional Resources

### External References

- [C4 Model](https://c4model.com/) - Architecture diagram framework
- [Arc42](https://arc42.org/) - Architecture documentation template
- [Supabase Docs](https://supabase.com/docs) - Backend platform documentation
- [Next.js Docs](https://nextjs.org/docs) - Frontend framework
- [Baileys GitHub](https://github.com/WhiskeySockets/Baileys) - WhatsApp integration

### Internal Resources

- [Project README](../../README.md) - Getting started guide
- [DEVELOPER_GUIDELINES.md](../../DEVELOPER_GUIDELINES.md) - Development guidelines
- [Planning Docs](../../planning/) - Product planning documents
- [Database Migrations](../../packages/database/migrations/) - Schema evolution

## 🆘 Getting Help

### Architecture Questions

**For questions about**:
- **System design**: Review Arc42 Architecture document
- **Data modeling**: Review Data Architecture document
- **Security patterns**: Review Security Architecture document
- **Deployment**: Review Deployment documentation

**Still stuck?**
- Check ADRs for historical context
- Review code comments in source
- Ask team in #architecture Slack channel

### Reporting Issues

**Documentation Issues**:
- Incorrect information
- Outdated diagrams
- Missing context

**Report via**: GitHub issues with `documentation` label

## 📄 License

This documentation is part of the PocketPoppins project and follows the same license.

---

**Last Updated**: 2024-10-10

**Maintainers**: Development Team

**Version**: 1.0.0
