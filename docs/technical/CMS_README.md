# CMS Implementation Guide

## Overview

The CMS (Content Management System) functionality allows you to create, edit, and manage markdown-based content pages with full version control. Perfect for Privacy Policies, Terms of Use, and any other content pages.

## Features

- ✅ **Markdown Support**: Full GitHub-flavored markdown with tables, code blocks, and more
- ✅ **Version Control**: Every save creates a new version, all versions preserved
- ✅ **Public Access**: Anyone can read pages (no authentication required)
- ✅ **Admin-Only Editing**: Only authenticated users can create/edit pages
- ✅ **Live Preview**: Split-screen markdown editor with live preview
- ✅ **Version History**: View and access all previous versions
- ✅ **SEO-Friendly**: Dynamic routes with proper metadata

## Setup Instructions

### 1. Apply Database Schema

Run the CMS schema in your Supabase SQL Editor:

```bash
# The schema is already added to packages/database/src/schema.sql
# Apply it via Supabase Dashboard > SQL Editor > New Query
```

Copy and run the CMS section from `packages/database/src/schema.sql` (lines 187-222).

### 2. Seed Initial Content

Run the seed script to populate Privacy and Terms pages:

```bash
# In Supabase SQL Editor, run:
```

Copy and run `packages/database/src/seed-cms.sql`.

### 3. Access the CMS

- **Admin Panel**: Navigate to `/admin/cms` (requires authentication)
- **Create Page**: Click "Create New Page" button
- **View Public Page**: Visit `/{slug}` (e.g., `/privacy`, `/terms`)

## URL Structure

| URL Pattern | Description | Example |
|------------|-------------|---------|
| `/{slug}` | Latest version of page | `/privacy` |
| `/{slug}/{version}` | Specific version | `/privacy/1` |
| `/admin/cms` | Admin dashboard | - |
| `/admin/cms/new` | Create new page | - |
| `/admin/cms/edit/{slug}` | Edit page (creates new version) | `/admin/cms/edit/privacy` |
| `/admin/cms/versions/{slug}` | View version history | `/admin/cms/versions/privacy` |

## Creating a New Page

1. Navigate to `/admin/cms`
2. Click "Create New Page"
3. Enter:
   - **Slug**: URL-friendly identifier (e.g., `privacy-policy`)
   - **Title**: Display title (e.g., "Privacy Policy")
   - **Content**: Markdown content
4. Toggle "Show Preview" to see live rendering
5. Click "Publish Page" to create version 1

## Editing an Existing Page

1. Navigate to `/admin/cms`
2. Click "Edit" on the page you want to update
3. Modify title and/or content
4. Click "Publish v{N+1}" to create a new version
5. Previous versions remain accessible

## Markdown Features

The CMS supports full GitHub-flavored markdown:

### Headings
```markdown
# H1 Heading
## H2 Heading
### H3 Heading
```

### Text Formatting
```markdown
**Bold text**
*Italic text*
~~Strikethrough~~
`Inline code`
```

### Lists
```markdown
- Bullet point 1
- Bullet point 2
  - Nested item

1. Numbered item 1
2. Numbered item 2
```

### Links and Images
```markdown
[Link text](https://example.com)
![Alt text](https://example.com/image.jpg)
```

### Tables
```markdown
| Column 1 | Column 2 |
|----------|----------|
| Data 1   | Data 2   |
```

### Code Blocks
````markdown
```javascript
function hello() {
  console.log("Hello, world!")
}
```
````

### Blockquotes
```markdown
> This is a blockquote
> It can span multiple lines
```

## API Reference

### Get Page (Latest Version)
```typescript
GET /api/cms/pages?slug={slug}

// Response
{
  "id": "uuid",
  "slug": "privacy",
  "title": "Privacy Policy",
  "content": "# Privacy Policy\n...",
  "version": 1,
  "created_at": "2025-01-15T10:00:00Z",
  "created_by": "user-id"
}
```

### Get Specific Version
```typescript
GET /api/cms/pages?slug={slug}&version={version}
```

### List All Pages
```typescript
GET /api/cms/pages

// Returns array of latest versions
```

### Create New Version
```typescript
POST /api/cms/pages

// Body
{
  "slug": "privacy",
  "title": "Privacy Policy",
  "content": "# Privacy Policy\n..."
}

// Response: New version object
```

### Get All Versions
```typescript
GET /api/cms/pages/{slug}/versions

// Returns array of all versions (newest first)
```

## Database Schema

### cms_pages Table

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `slug` | TEXT | URL identifier (e.g., "privacy") |
| `title` | TEXT | Page title |
| `content` | TEXT | Markdown content |
| `version` | INTEGER | Version number (starts at 1) |
| `created_by` | UUID | User who created this version |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

**Unique Constraint**: `(slug, version)` - Ensures no duplicate versions

## Security & Access Control

### Row Level Security (RLS)

1. **Public Read**: Anyone can read CMS pages (SELECT)
   ```sql
   USING (true)
   ```

2. **Authenticated Write**: Only authenticated users can create/edit
   ```sql
   USING (auth.role() = 'authenticated')
   ```

3. **Service Role**: Full access for backend operations
   ```sql
   USING (auth.role() = 'service_role')
   ```

### Admin Access

The CMS admin panel is protected by:
- Next.js middleware requiring authentication
- Admin layout checking for system admin role
- API routes verifying authenticated user

## Customization

### Styling

The markdown viewer uses Tailwind CSS utility classes. Customize in:
- `components/cms/markdown-viewer.tsx`

### Add New Features

Common customizations:

1. **Draft Mode**: Add `published` boolean to schema
2. **Author Attribution**: Display `created_by` username
3. **Rich Text Editor**: Replace textarea with WYSIWYG editor
4. **Search**: Add full-text search across pages
5. **Categories**: Add categorization/tagging system

## Troubleshooting

### Pages Not Showing

1. **Check Database**: Verify `cms_pages` table exists and has data
   ```sql
   SELECT * FROM cms_pages;
   ```

2. **Check RLS Policies**: Ensure public read policy exists
   ```sql
   SELECT * FROM pg_policies WHERE tablename = 'cms_pages';
   ```

3. **Check API Response**: Use browser DevTools to inspect API calls

### Admin Panel Not Accessible

1. **Verify Authentication**: Check if user is logged in
2. **Check Admin Role**: Verify system admin check in `lib/auth.ts`
3. **Check Middleware**: Ensure no route blocking in `middleware.ts`

### Markdown Not Rendering

1. **Check Dependencies**: Verify `react-markdown` is installed
   ```bash
   pnpm list react-markdown
   ```

2. **Check Syntax**: Use markdown preview to validate syntax
3. **Check Console**: Look for React errors in browser console

## Best Practices

1. **Slugs**: Use lowercase, hyphens only (e.g., `privacy-policy`)
2. **Titles**: Clear, concise titles for SEO
3. **Content**: Use proper heading hierarchy (H1 → H2 → H3)
4. **Links**: Use absolute URLs for external links
5. **Versions**: Create new versions for substantial changes
6. **Testing**: Preview before publishing

## Example Pages

### Privacy Policy
```markdown
# Privacy Policy

**Last Updated:** January 15, 2025

## Introduction
We value your privacy...

## Information We Collect
- Email address
- Usage data

## Contact Us
Email: privacy@example.com
```

### Terms of Use
```markdown
# Terms of Use

By using this service, you agree to...

## Acceptable Use
You may not...

## Limitation of Liability
TO THE MAXIMUM EXTENT PERMITTED BY LAW...
```

## Future Enhancements

Potential features to add:

- [ ] Bulk operations (delete multiple versions)
- [ ] Page templates
- [ ] Scheduled publishing
- [ ] Change tracking/diff viewer
- [ ] Comment system
- [ ] Revision approval workflow
- [ ] SEO metadata fields
- [ ] Sitemap generation
- [ ] RSS feed for updates

## Support

For issues or questions:
1. Check this README
2. Review API responses in browser DevTools
3. Check Supabase logs
4. Review Next.js server logs

---

**Ready to use!** Navigate to `/admin/cms` to get started.
