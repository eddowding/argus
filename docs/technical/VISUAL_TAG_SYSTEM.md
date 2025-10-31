# Visual Tag System Architecture

## How It Works: Two-Tier System

```
┌─────────────────────────────────────────────────────────────────┐
│                    TAG CATEGORIES (8 Fixed)                      │
│                                                                  │
│  🌱 Development  💚 Health  💛 Emotions  🎭 Behavior            │
│  ⚽ Activities   📎 Content  💬 Intent    📍 Context              │
│                                                                  │
│  Each has: color_hex, icon, display_order                       │
│  These NEVER change - span entire childhood (0-18 years)        │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                  TAGS WITHIN CATEGORIES (Flexible)               │
│                                                                  │
│  🌱 Development:                                                 │
│     • milestone • language • motor_skill • first_day_school     │
│                                                                  │
│  💚 Health:                                                      │
│     • medical • sleep_disruption • eating • illness             │
│                                                                  │
│  💛 Emotions:                                                    │
│     • happy • worried • clingy • proud • independence           │
│                                                                  │
│  ... and so on for all 8 categories                            │
│                                                                  │
│  Add/remove these as children grow without changing structure   │
└─────────────────────────────────────────────────────────────────┘
```

## Real Example: Message Analysis

### Message
> "Aurora just said her first word! She said 'mama' at nursery this morning 🥰"

### Gemini Analysis Output
```json
{
  "tags": [
    "milestone",        // 🌱 Development (#8B5CF6 purple)
    "language",         // 🌱 Development (#8B5CF6 purple)
    "happy",            // 💛 Emotions (#F59E0B amber)
    "celebration",      // 💬 Intent (#EC4899 pink)
    "sharing_moment",   // 💬 Intent (#EC4899 pink)
    "observation",      // 📎 Content (#6366F1 indigo)
    "nursery"           // 📍 Context (#14B8A6 teal)
  ],
  "sentiment": {
    "label": "proud",
    "score": 0.95,
    "context": "first word milestone"
  },
  "metadata": {
    "developmental_significance": "high",
    "requires_followup": false,
    "involves_other_people": false,
    "location_context": "nursery"
  }
}
```

### UI Rendering

**Compact View (5 tags max):**
```
┌────────────┐ ┌──────────┐ ┌───────┐ ┌──────────────┐ ┌──────┐
│ 🌱 milestone│ │🌱 language│ │💛 happy│ │💬 celebration│ │+2 more│
└────────────┘ └──────────┘ └───────┘ └──────────────┘ └──────┘
  light purple  light purple  light    light pink
               border: purple amber   border: pink
```

**Grouped View (expanded):**
```
🌱 Development
   ┌──────────┐ ┌──────────┐
   │ milestone│ │ language │
   └──────────┘ └──────────┘

💛 Emotions
   ┌──────┐
   │ happy│
   └──────┘

💬 Intent
   ┌─────────────┐ ┌───────────────┐
   │ celebration │ │sharing_moment │
   └─────────────┘ └───────────────┘

📎 Content
   ┌─────────────┐
   │ observation │
   └─────────────┘

📍 Context
   ┌─────────┐
   │ nursery │
   └─────────┘
```

## Evolution Example: Nursery → School → University

### Age 2 (Nursery) - Current Tags
```
🌱 Development: milestone, language, motor_skill, social_skill
💚 Health: sleep, eating, wellness
💛 Emotions: happy, worried, clingy, upset
📍 Context: nursery, home
```

### Age 7 (Primary School) - Add New Tags
```sql
-- Add school-age tags within existing categories
INSERT INTO message_tags (tag_name, description, category_id, examples) VALUES
  ('homework', 'Homework assignments', (SELECT id FROM tag_categories WHERE category_key = 'activity'), ARRAY['homework']),
  ('school', 'At primary school', (SELECT id FROM tag_categories WHERE category_key = 'context'), ARRAY['at school']),
  ('reading_level', 'Reading progress', (SELECT id FROM tag_categories WHERE category_key = 'developmental_stage'), ARRAY['reading level']);
```

**Result:**
```
🌱 Development: milestone, language, motor_skill, social_skill, reading_level ← NEW
⚽ Activities: playing, outdoor, homework ← NEW
📍 Context: nursery, home, school ← NEW
```

### Age 14 (Secondary School) - Add Teen Tags
```sql
INSERT INTO message_tags (tag_name, description, category_id, examples) VALUES
  ('peer_influence', 'Peer pressure and social dynamics', (SELECT id FROM tag_categories WHERE category_key = 'behavior_pattern'), ARRAY['peer pressure']),
  ('extracurricular', 'Clubs and sports', (SELECT id FROM tag_categories WHERE category_key = 'activity'), ARRAY['sports team', 'club']),
  ('independence', 'Seeking independence', (SELECT id FROM tag_categories WHERE category_key = 'emotional_state'), ARRAY['independent', 'privacy']);
```

**Result:**
```
🎭 Behavior: tantrum, breakthrough, separation_anxiety, peer_influence ← NEW
⚽ Activities: playing, outdoor, homework, extracurricular ← NEW
💛 Emotions: happy, worried, clingy, upset, independence ← NEW
```

**The 8 categories never changed.** Only tags within them evolved.

## Color Coding Benefits

### Visual Scanning
```
Message 1:  🌱 milestone  💛 happy  💬 celebration
            ↑ Development milestone - celebrate!

Message 2:  💚 illness  💚 medical  💛 worried
            ↑ Health-related - may need attention

Message 3:  ⚽ outdoor  ⚽ social  📍 nursery
            ↑ Activity at nursery - routine update
```

### Category Filtering
```
Filter UI:
┌─────┐ ┌──────────────┐ ┌──────────┐ ┌──────┐ ┌──────────┐
│ All │ │ 🌱 Development│ │💚 Health │ │...   │ │📍 Context │
└─────┘ └──────────────┘ └──────────┘ └──────┘ └──────────┘
  ↑          ↑                ↑
 active    click to        click to
          show only      show only
        development      health msgs
```

### Dashboard Widgets
```
┌─────────────────────────────────────┐
│  This Month                         │
│                                     │
│  🌱 Development:  12 messages       │
│  💚 Health:        8 messages       │
│  💛 Emotions:     24 messages       │
│  📍 Context:                        │
│     • Nursery:   18 messages       │
│     • Home:      26 messages       │
└─────────────────────────────────────┘
```

## Storage Structure

### Database
```sql
tag_categories (8 rows - FIXED)
├─ id: uuid
├─ category_key: 'developmental_stage'
├─ display_name: 'Development'
├─ color_hex: '#8B5CF6'
├─ icon: '🌱'
└─ display_order: 1

message_tags (59+ rows - FLEXIBLE)
├─ id: uuid
├─ tag_name: 'milestone'
├─ description: 'Major developmental milestone'
├─ category_id: → tag_categories.id
├─ examples: ['first word', 'first step']
└─ is_active: true
```

### API Response
```json
{
  "tags": [
    {
      "tag_name": "milestone",
      "description": "Major developmental milestone",
      "category_key": "developmental_stage",
      "category_name": "Development",
      "category_color": "#8B5CF6",
      "category_icon": "🌱"
    },
    ...
  ],
  "categories": [
    {
      "category_key": "developmental_stage",
      "display_name": "Development",
      "color_hex": "#8B5CF6",
      "icon": "🌱"
    },
    ...
  ]
}
```

### UI Component
```typescript
<ColorCodedTags
  tags={['milestone', 'happy', 'nursery']}
  tagLookup={{
    'milestone': { tag_name: 'milestone', category_color: '#8B5CF6', category_icon: '🌱', ... },
    'happy': { tag_name: 'happy', category_color: '#F59E0B', category_icon: '💛', ... },
    'nursery': { tag_name: 'nursery', category_color: '#14B8A6', category_icon: '📍', ... }
  }}
/>

// Renders:
// 🌱 milestone (purple)  💛 happy (amber)  📍 nursery (teal)
```

## CSS Styling (Automatic from Color)

Each tag automatically gets styled based on its category color:

```javascript
// Tag badge component calculates:
const rgb = hexToRgb(tag.category_color) // '#8B5CF6' → {r: 139, g: 92, b: 246}

style={{
  backgroundColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.1)`,  // 10% opacity bg
  borderColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.3)`,      // 30% opacity border
  color: tag.category_color                                     // 100% opacity text
}}
```

**Result:**
- Development tags: Purple background, purple border, purple text
- Health tags: Green background, green border, green text
- And so on...

## Summary

✅ **8 fixed categories** with colors → Structure that spans childhood
✅ **Flexible tags within categories** → Adapt as children grow
✅ **Color inheritance** → All tags in category share that color
✅ **Easy to add tags** → Just INSERT into message_tags, restart worker
✅ **Visual consistency** → Same category = same color everywhere
✅ **Scalable** → Works from birth to university

The system is both **rigid** (categories never change) and **flexible** (tags evolve with your child).
