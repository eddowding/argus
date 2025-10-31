# Dynamic Tag Creation System

## Overview

The AI can now **create new tags on the fly** within the 8 fixed categories. This allows the system to adapt to new life stages (nursery → school → university) without manual intervention, while maintaining structured categorization.

## How It Works

### The Rules

✅ **AI CAN:**
- Create new tags within existing categories
- Suggest tag names, descriptions, and examples
- Auto-add tags to the database immediately

❌ **AI CANNOT:**
- Create new categories (8 categories are fixed)
- Change existing tag definitions
- Remove or deactivate tags

### The Flow

```
1. Message received: "Aurora starts piano lessons today!"

2. Gemini analyzes:
   - Looks for existing tags
   - Finds no perfect match for "music lessons"
   - Decides to create new tag

3. Gemini responds:
   {
     "tags": ["music_lessons", "learning", "excited", "celebration"],
     "new_tags": [{
       "tag_name": "music_lessons",
       "description": "Music lessons and practice",
       "category_key": "activity",
       "examples": ["piano lessons", "guitar class", "music practice"]
     }]
   }

4. System automatically:
   - Creates "music_lessons" tag in database
   - Assigns it to "activity" category (⚽ Blue)
   - Marks it as is_ai_generated = true
   - Reloads tags for future use

5. Future messages:
   - "Piano practice went well!" → uses existing "music_lessons" tag
   - Tag becomes part of permanent taxonomy
```

## Database Structure

### AI-Generated Tags

```sql
-- message_tags table now includes:
is_ai_generated BOOLEAN DEFAULT FALSE  -- TRUE if created by AI
first_used_at TIMESTAMPTZ              -- When first created
usage_count INTEGER DEFAULT 0          -- How many times used
```

### Tag Lifecycle

```
┌─────────────────────────────────────────────────┐
│  AI Creates Tag                                 │
│  is_ai_generated = TRUE                         │
│  usage_count = 1                                │
└─────────────────────────────────────────────────┘
              ↓
┌─────────────────────────────────────────────────┐
│  Used in Multiple Messages                      │
│  usage_count increments                         │
└─────────────────────────────────────────────────┘
              ↓
┌─────────────────────────────────────────────────┐
│  Admin Reviews (Optional)                       │
│  - Approve: is_ai_generated = FALSE             │
│  - Reject: is_active = FALSE                    │
└─────────────────────────────────────────────────┘
```

## Examples

### Example 1: Starting School

**Message:** "First day of primary school! So proud 🎒"

**AI Response:**
```json
{
  "tags": ["first_day_school", "milestone", "proud", "celebration", "photo"],
  "new_tags": [{
    "tag_name": "first_day_school",
    "description": "First day at new school year or level",
    "category_key": "developmental_stage",
    "examples": ["first day", "started school", "new school year"]
  }]
}
```

**Result:** New tag created in 🌱 Development category (purple badge)

### Example 2: Teenage Activity

**Message:** "She made the varsity soccer team!"

**AI Response:**
```json
{
  "tags": ["sports_team", "achievement", "celebration", "excited"],
  "new_tags": [{
    "tag_name": "sports_team",
    "description": "Participation in competitive sports teams",
    "category_key": "activity",
    "examples": ["made the team", "varsity", "team tryouts", "team practice"]
  }]
}
```

**Result:** New tag created in ⚽ Activities category (blue badge)

### Example 3: Medical Specialist

**Message:** "Orthodontist appointment for braces consultation"

**AI Response:**
```json
{
  "tags": ["orthodontist", "medical", "planning", "reminder"],
  "new_tags": [{
    "tag_name": "orthodontist",
    "description": "Orthodontic care and dental procedures",
    "category_key": "health_wellness",
    "examples": ["braces", "orthodontist", "retainer", "dental alignment"]
  }]
}
```

**Result:** New tag created in 💚 Health category (green badge)

## Querying AI-Generated Tags

### View All AI-Generated Tags

```sql
SELECT * FROM ai_generated_tags
ORDER BY usage_count DESC;
```

Returns:
```
| tag_name         | category_name | color_hex | usage_count | first_used_at |
|------------------|---------------|-----------|-------------|---------------|
| sports_team      | Activities    | #3B82F6   | 23          | 2025-10-15    |
| first_day_school | Development   | #8B5CF6   | 8           | 2025-10-12    |
| music_lessons    | Activities    | #3B82F6   | 5           | 2025-10-10    |
```

### API Endpoint

```typescript
// Get AI-generated tags for admin review
const response = await fetch('/api/admin/ai-tags')
const aiTags = await response.json()

// Approve a tag (marks as human-reviewed)
await fetch('/api/admin/ai-tags/approve', {
  method: 'POST',
  body: JSON.stringify({ tag_name: 'sports_team' })
})

// Reject a tag (deactivates it)
await fetch('/api/admin/ai-tags/reject', {
  method: 'POST',
  body: JSON.stringify({ tag_name: 'bad_tag' })
})
```

## Admin Review (Optional)

You can review AI-generated tags to:
- **Approve** quality tags (marks as human-reviewed)
- **Reject** poor/duplicate tags (deactivates them)
- **Monitor** what the AI is creating

### SQL Functions

```sql
-- Approve tag (mark as human-curated)
SELECT approve_ai_tag('sports_team');

-- Reject tag (deactivate)
SELECT reject_ai_tag('bad_tag');

-- View all AI-generated tags
SELECT * FROM ai_generated_tags;
```

## Benefits

### 1. Automatic Adaptation

As your child grows, the system adapts:
- **Ages 0-5**: nursery, nap_time, potty_training
- **Ages 5-12**: homework, school, reading_level, sports_team
- **Ages 12-18**: peer_influence, extracurricular, independence, college_prep

**No manual tag management needed!**

### 2. Captures Unique Situations

Every family is different:
- Swimming lessons → "swimming" tag created
- Violin practice → "music_lessons" tag created
- Dog walking → "pet_care" tag created

### 3. Maintains Structure

- 8 categories never change
- Colors stay consistent
- All tags belong to a category
- UI automatically color-codes new tags

## Safeguards

### 1. Category Validation

AI **CANNOT** create categories, only tags within categories:
```json
// ✅ ALLOWED
{
  "new_tags": [{
    "category_key": "activity",  // Valid category
    "tag_name": "swimming"
  }]
}

// ❌ REJECTED
{
  "new_tags": [{
    "category_key": "new_category",  // Invalid
    "tag_name": "something"
  }]
}
```

### 2. Duplicate Prevention

If tag already exists, usage count increments instead of creating duplicate.

### 3. Conservative Creation

Gemini is instructed to:
- Try to use existing tags first
- Only create new tags when necessary
- Keep tag names clear and consistent

### 4. Human Oversight

Admin can review and:
- Approve good tags
- Reject bad tags
- Monitor AI behavior

## Configuration

### Enable/Disable Dynamic Creation

To disable AI tag creation (revert to strict mode):

```typescript
// In gemini-analysis.ts, comment out the creation logic:

// if (analysis.new_tags && analysis.new_tags.length > 0) {
//   console.log('Gemini suggested new tags:', analysis.new_tags.map(t => t.tag_name).join(', '))
//   await this.createNewTags(analysis.new_tags)
// }
```

### Review Frequency

Check AI-generated tags:
```sql
-- Weekly review
SELECT * FROM ai_generated_tags
WHERE first_used_at >= NOW() - INTERVAL '7 days'
ORDER BY usage_count DESC;

-- Approve high-usage tags
SELECT approve_ai_tag(tag_name)
FROM ai_generated_tags
WHERE usage_count >= 10 AND is_ai_generated = TRUE;
```

## Migration Path

1. **Apply database migration:**
   ```bash
   # Run enable_dynamic_tags.sql in Supabase SQL editor
   ```

2. **Updated code is already deployed** (gemini-analysis.ts)

3. **Restart worker to activate:**
   ```bash
   railway redeploy
   ```

4. **Test with a message:**
   Send a message about something new (e.g., "Started karate classes")
   Check logs for: "Creating new AI-generated tag: karate"

5. **Review tags periodically:**
   Visit admin dashboard or run SQL queries

## Best Practices

### For Families

- ✅ Use natural language in messages
- ✅ Trust the AI to categorize appropriately
- ✅ Don't worry about "correct" wording - AI adapts

### For Admins

- Review AI tags monthly
- Approve frequently-used tags (usage_count > 10)
- Reject duplicate or low-quality tags
- Monitor for appropriate categorization

## Summary

| Aspect | Before | After |
|--------|--------|-------|
| **Categories** | 8 fixed | 8 fixed (unchanged) |
| **Tags** | 59 fixed | 59 base + unlimited AI-created |
| **Adding tags** | Manual SQL | AI creates automatically |
| **Adaptation** | Manual updates per life stage | Automatic as child grows |
| **Oversight** | N/A | Optional admin review |

The system now **grows with your family** while maintaining structure and visual consistency! 🎉
