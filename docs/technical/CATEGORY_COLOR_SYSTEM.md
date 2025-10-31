# Category-Based Color-Coded Tag System

## Architecture Overview

The tag system has **two levels**:

1. **Top-Level Categories** (8 fixed categories) - Rigid, span entire childhood (0-18 years)
2. **Tags within Categories** (flexible) - Can be added/removed as children grow

Each category has a **unique color** that all its tags inherit for visual consistency in the UI.

## The 8 Categories

| Category | Color | Icon | Purpose | Example Tags |
|----------|-------|------|---------|--------------|
| **Development** | Purple `#8B5CF6` | 🌱 | Milestones, learning, skills | milestone, language, motor_skill |
| **Health & Wellness** | Green `#10B981` | 💚 | Physical health, sleep, eating | medical, sleep_disruption, eating |
| **Emotions** | Amber `#F59E0B` | 💛 | Emotional experiences | happy, worried, clingy |
| **Behavior** | Red `#EF4444` | 🎭 | Behavioral patterns | tantrum, breakthrough, separation_anxiety |
| **Activities** | Blue `#3B82F6` | ⚽ | Play, learning, recreation | playing, outdoor, creative |
| **Content** | Indigo `#6366F1` | 📎 | Message/media type | photo, video, question |
| **Intent** | Pink `#EC4899` | 💬 | Communication purpose | celebration, concern, planning |
| **Context** | Teal `#14B8A6` | 📍 | Location and timing | nursery, home, outing |

### Why These Categories?

These 8 categories are **universal across childhood**:
- **Development** - Relevant from first steps to college admission
- **Health & Wellness** - Always important (vaccinations → sports physicals)
- **Emotions** - Toddler tantrums → teenage angst
- **Behavior** - Sharing toys → managing responsibilities
- **Activities** - Playdates → sports teams → clubs
- **Content** - Photos throughout childhood
- **Intent** - Parents always celebrate, seek advice, express concerns
- **Context** - Nursery → school → university → home

## Database Schema

### `tag_categories` Table (Fixed)

```sql
CREATE TABLE tag_categories (
  id UUID PRIMARY KEY,
  category_key TEXT UNIQUE NOT NULL,     -- e.g., 'developmental_stage'
  display_name TEXT NOT NULL,            -- e.g., 'Development'
  description TEXT NOT NULL,
  color_hex TEXT NOT NULL,               -- e.g., '#8B5CF6'
  icon TEXT,                             -- e.g., '🌱'
  display_order INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**These 8 categories never change.** They're the fixed architecture.

### `message_tags` Table (Flexible)

```sql
CREATE TABLE message_tags (
  id UUID PRIMARY KEY,
  tag_name TEXT UNIQUE NOT NULL,        -- e.g., 'first_day_school'
  description TEXT NOT NULL,
  category_id UUID REFERENCES tag_categories(id), -- Links to parent category
  examples TEXT[],
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**Tags within categories are flexible.** Add/remove as needed.

### `tags_with_categories` View

Convenience view that joins tags with their category colors:

```sql
CREATE VIEW tags_with_categories AS
SELECT
  mt.tag_name,
  mt.description,
  tc.category_key,
  tc.display_name as category_name,
  tc.color_hex as category_color,
  tc.icon as category_icon
FROM message_tags mt
JOIN tag_categories tc ON mt.category_id = tc.id
WHERE mt.is_active = true;
```

## How Colors Work in the UI

### Example: Message with Multiple Tags

```json
{
  "classification": [
    "milestone",        // Development (purple)
    "language",         // Development (purple)
    "happy",            // Emotions (amber)
    "celebration",      // Intent (pink)
    "photo",            // Content (indigo)
    "nursery"           // Context (teal)
  ]
}
```

**Rendered UI:**

```
🌱 milestone   🌱 language   💛 happy   💬 celebration   📎 photo   📍 nursery
└─ purple ─┘   └─ purple ─┘  └ amber ┘  └── pink ───┘   └ indigo┘  └─ teal ─┘
```

Each tag badge has:
- **Background**: Category color at 10% opacity
- **Border**: Category color at 30% opacity
- **Text**: Category color at 100%
- **Icon**: Category icon (optional, size-dependent)

### Grouped View

Tags can also be grouped by category:

```
🌱 Development
   milestone  language

💛 Emotions
   happy

💬 Intent
   celebration

📎 Content
   photo

📍 Context
   nursery
```

## Adding New Tags (As Kids Grow)

### Scenario: Child Starts School

Current tags focus on nursery/toddler stage. Now we need school-age tags:

```sql
-- Add school-related tags
INSERT INTO message_tags (tag_name, description, category_id, examples)
VALUES
  (
    'first_day_school',
    'First day at new school',
    (SELECT id FROM tag_categories WHERE category_key = 'developmental_stage'),
    ARRAY['first day', 'started school', 'new school']
  ),
  (
    'homework',
    'Homework and assignments',
    (SELECT id FROM tag_categories WHERE category_key = 'activity'),
    ARRAY['homework', 'assignment', 'studying', 'project']
  ),
  (
    'school',
    'At primary or secondary school',
    (SELECT id FROM tag_categories WHERE category_key = 'context'),
    ARRAY['at school', 'in class', 'during school']
  ),
  (
    'academic_achievement',
    'Academic successes and accomplishments',
    (SELECT id FROM tag_categories WHERE category_key = 'communication_intent'),
    ARRAY['good grades', 'test score', 'report card', 'academic award']
  );
```

**Restart the worker** to load new tags into Gemini's analysis prompt.

### Scenario: Teenager Phase

```sql
-- Add teenage-relevant tags
INSERT INTO message_tags (tag_name, description, category_id, examples)
VALUES
  (
    'independence',
    'Seeking or demonstrating independence',
    (SELECT id FROM tag_categories WHERE category_key = 'emotional_state'),
    ARRAY['independent', 'wants privacy', 'self-sufficient']
  ),
  (
    'peer_pressure',
    'Peer influence and social dynamics',
    (SELECT id FROM tag_categories WHERE category_key = 'behavior_pattern'),
    ARRAY['friends influence', 'peer pressure', 'fitting in']
  ),
  (
    'extracurricular',
    'After-school clubs, sports, activities',
    (SELECT id FROM tag_categories WHERE category_key = 'activity'),
    ARRAY['soccer practice', 'drama club', 'band', 'team']
  );
```

## API Usage

### Get All Tags with Colors

```typescript
const response = await fetch('/api/tags')
const { tags, categories } = await response.json()

// tags: Array of tags with category_color, category_icon, etc.
// categories: Array of the 8 categories for filtering
```

### Add New Tag (Admin)

```typescript
await fetch('/api/tags', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tag_name: 'first_day_school',
    description: 'First day at new school',
    category_key: 'developmental_stage',
    examples: ['first day', 'started school']
  })
})
```

## UI Component Examples

### Inline Tag Display

```typescript
import { ColorCodedTags, useTagLookup } from '@/components/ColorCodedTags'

function MessageRow({ message }) {
  const { tagLookup, loading } = useTagLookup()

  if (loading) return <div>Loading...</div>

  return (
    <ColorCodedTags
      tags={message.message_analysis.classification}
      tagLookup={tagLookup}
      maxDisplay={5}
      size="md"
    />
  )
}
```

### Grouped Display (Expanded View)

```typescript
import { GroupedTagsByCategory } from '@/components/ColorCodedTags'

function MessageDetail({ message }) {
  const { tagLookup } = useTagLookup()

  return (
    <div>
      <h3>Tags</h3>
      <GroupedTagsByCategory
        tags={message.message_analysis.classification}
        tagLookup={tagLookup}
      />
    </div>
  )
}
```

### Category Filter

```typescript
import { TagFilter } from '@/components/ColorCodedTags'

function MessagesPage() {
  const { categories } = useTagLookup()
  const [selectedCategory, setSelectedCategory] = useState(null)

  return (
    <div>
      <TagFilter
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />
      <MessagesList filter={{ category: selectedCategory }} />
    </div>
  )
}
```

## Querying by Category

### SQL Examples

```sql
-- Get all Development-related messages
SELECT m.*, ma.classification
FROM messages m
JOIN message_analysis ma ON m.id = ma.message_id
JOIN message_tags mt ON mt.tag_name = ANY(ma.classification)
JOIN tag_categories tc ON mt.category_id = tc.id
WHERE tc.category_key = 'developmental_stage';

-- Count messages by category
SELECT
  tc.display_name,
  tc.color_hex,
  COUNT(DISTINCT m.id) as message_count
FROM messages m
JOIN message_analysis ma ON m.id = ma.message_id
JOIN message_tags mt ON mt.tag_name = ANY(ma.classification)
JOIN tag_categories tc ON mt.category_id = tc.id
GROUP BY tc.display_name, tc.color_hex, tc.display_order
ORDER BY tc.display_order;

-- Get tags used in a specific time period
SELECT
  tc.display_name as category,
  mt.tag_name,
  COUNT(*) as usage_count
FROM messages m
JOIN message_analysis ma ON m.id = ma.message_id
JOIN message_tags mt ON mt.tag_name = ANY(ma.classification)
JOIN tag_categories tc ON mt.category_id = tc.id
WHERE m.timestamp >= NOW() - INTERVAL '30 days'
GROUP BY tc.display_name, tc.display_order, mt.tag_name
ORDER BY tc.display_order, usage_count DESC;
```

### TypeScript Query Examples

```typescript
// Filter messages by category
const { data } = await supabase.rpc('get_messages_by_category', {
  category_key: 'health_wellness',
  family_id: familyAccountId
})

// Get tag usage statistics
const { data } = await supabase
  .from('tags_with_categories')
  .select('category_name, category_color, tag_name')
```

## Migration Path

To apply this system to your existing database:

```bash
# Run the migration
psql -h db.rnoggyahpvzcyshpbrcp.supabase.co \
     -U postgres \
     -d postgres \
     -f packages/database/migrations/category_color_system.sql

# Or via Supabase MCP tool:
# Copy the SQL from category_color_system.sql and run via execute_sql
```

## Benefits

### For Development
- **Easy to extend**: Add tags as children grow (nursery → school → university)
- **Maintains structure**: 8 categories never change
- **Color consistency**: All UI components inherit category colors
- **Type-safe**: Category keys are fixed, autocomplete works

### For Users
- **Visual clarity**: Color-coded tags group related concepts
- **Quick scanning**: Colors help identify message types at a glance
- **Filter by category**: Find all "Health" or "Development" messages
- **Consistent experience**: Same colors throughout the app

### For Data Analysis
- **Structured data**: Can aggregate by category
- **Trend detection**: Track which categories dominate each life stage
- **Flexible tagging**: Adapt taxonomy without breaking structure

## Future Enhancements

### Possible Additions

1. **User-defined tags**: Let parents create custom tags within categories
2. **Tag suggestions**: ML-based suggestions for frequently used combos
3. **Color themes**: Different color palettes (accessibility, dark mode)
4. **Category weights**: Adjust analysis to emphasize certain categories
5. **Age-based tag activation**: Show/hide tags based on child's age

### Category Evolution

If you ever need a 9th category (unlikely but possible):

```sql
INSERT INTO tag_categories (category_key, display_name, description, color_hex, icon, display_order)
VALUES ('new_category', 'Display Name', 'Description', '#HEXCOLOR', '🆕', 9);
```

But the current 8 should cover the entire childhood journey.

---

**Summary**: Fixed categories provide structure and visual consistency. Flexible tags within categories allow the system to grow with your child from nursery to university.
