# ParentLog Demo Sales Account

This directory contains scripts to create a polished demo account for sales demonstrations, showcasing all ParentLog features through a realistic family timeline.

## Overview

**Demo Family: The Henderson Family**
- 👩 Sarah Henderson (Admin, primary parent)
- 👨 James Henderson (Contributor, partner)
- 👶 Mary Poppins (Contributor, professional nanny)
- 🧒 Emma Henderson (2.5 years old)

**Timeline:** 40 messages over 14 days (ending today)

## Quick Start

### 1. Set Environment Variables

```bash
export SUPABASE_URL="your-supabase-url"
export SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
export GOOGLE_AI_API_KEY="your-gemini-api-key"
```

### 2. Create Demo Account

```bash
cd packages/database
pnpm tsx seeds/demo-sales-account.ts
```

This creates:
- 3 user accounts (Sarah, James, Mary)
- 1 family account (Henderson Family)
- 40 messages spanning 14 days
- Placeholder media references

### 3. (Optional) Process with AI

```bash
pnpm tsx seeds/process-demo-ai.ts
```

This triggers real AI processing:
- Gemini tagging and classification
- Sentiment analysis
- Question detection
- Vector embeddings

### 4. Reset When Needed

```bash
pnpm tsx seeds/reset-demo.ts
```

Cleanly removes all demo data so you can regenerate it.

## Login Credentials

```
Email: sarah@hendersonfamily.demo
Password: Demo2024!
```

## What's Included

### Message Types (40 total)

- **Text messages:** 24
- **Images:** 11 (with text extraction scenarios)
- **Videos:** 2
- **Audio:** 2 (with transcription)
- **Location:** 3

### Features Demonstrated

✅ **AI Intelligence**
- Smart tagging (59 tags across 8 categories)
- Sentiment analysis (6 types)
- Question answering (5 questions)
- Text extraction from images
- Audio transcription
- Semantic search

✅ **Multi-User Collaboration**
- 3 family members with different roles
- Admin vs. Contributor permissions
- Professional caregiver integration
- Parent-to-parent communication

✅ **Child Development Tracking**
- 8 milestones captured
- Language development
- Motor skills progress
- Social interaction
- Behavioral patterns

✅ **Health & Medical**
- Medical questions with AI Nanny responses
- Medication tracking
- Injury documentation
- Growth monitoring
- Vaccination records

✅ **Media & Documentation**
- Photos with comprehensive text extraction
- Videos with activity descriptions
- Voice notes with accurate transcription
- Location sharing with GPS data
- Document capture (schedules, forms, receipts)

✅ **Real-World Scenarios**
- Morning routines
- Nursery updates
- Tantrums and behavior
- Playdates and social skills
- Medical concerns
- Developmental questions
- Potty training journey
- Family outings

## Message Timeline

### Week 1: Routine & Health

**Day 1 (Monday)**
- Morning schedule photo
- First words milestone
- Nursery professional update
- Health concern question → AI response

**Day 2 (Tuesday)**
- Nanny introduction
- Park voice note + location
- Outdoor activity

**Day 3 (Wednesday)**
- Bedtime tantrum report
- Vaccination card photo
- Painting video
- Sleep question → AI response

**Day 4 (Thursday)**
- Swimming achievement
- Picky eating concern → AI response
- Reading photo

**Day 5 (Friday)**
- Separation anxiety at drop-off
- Screen time rules photo

**Day 6 (Saturday)**
- Successful playdate
- Event flyer with text
- Playground injury question → AI response

**Day 7 (Sunday)**
- Bedtime story voice note
- Development summary (counting, colors, independence)

### Week 2: Development & Learning

**Day 8 (Monday)**
- Medication reminder photo
- Weather outing with location
- Language development question → AI response
- Nanny daily report

**Day 9 (Tuesday)**
- Growth measurement chart
- Potty training start
- Parent-nanny communication

**Day 10 (Wednesday)**
- Potty training challenges
- Teething symptoms

**Day 11 (Thursday)**
- Recipe screenshot
- Music class video
- Growth spurt observation

**Day 12 (Friday)**
- Library visit with location
- Nanny emergency (head bump)

**Day 13 (Saturday)**
- Medical follow-up (recovery)
- Zoo adventure
- Nursery incident report

**Day 14 (Sunday)**
- Weekly reflection
- Two-week summary with nanny

## Sales Demo Walkthrough

### Demo Flow (15 minutes)

**1. Login & Overview (2 min)**
- Show Sarah's timeline view
- Point out 40 messages over 2 weeks
- Highlight active engagement (3 users)

**2. Smart AI Features (5 min)**

*Text Extraction Demo:*
- Find event flyer message (Day 6)
- Show extracted text from image
- Demonstrate search: "music time" → finds event

*Question Answering Demo:*
- Find health concern (Day 1, fever question)
- Show AI Nanny response
- Highlight medical sources and disclaimers

*Audio Transcription:*
- Play park voice note (Day 2)
- Show transcription below audio
- Demonstrate edit capability

**3. Multi-User Collaboration (3 min)**
- Show messages from all 3 users
- Compare parent vs. nanny voice/style
- Demonstrate role-based permissions
- Show parent-to-nanny question

**4. Search & Discovery (2 min)**
- Semantic search: "feeling unwell" → finds related messages
- Filter by tag: "milestone" → 8 achievements
- Filter by sentiment: "concerned" → medical questions
- Location search: Find park visits

**5. Development Tracking (3 min)**
- Show milestone progression
- Highlight growth measurements
- Display social skills improvement
- Point out behavioral patterns

### Key Talking Points

**For Parents:**
- "Never miss a milestone - everything's automatically tagged"
- "Get expert medical advice instantly from AI Nanny"
- "Coordinate seamlessly with partners and caregivers"
- "Search your child's history naturally - 'when did she start swimming?'"

**For Caregivers:**
- "Professional documentation made easy"
- "Clear handover notes between shifts"
- "Track developmental progress scientifically"
- "Evidence-based recommendations from NHS/Mayo Clinic"

**For Decision Makers:**
- "AI-powered with latest Gemini technology"
- "GDPR compliant with row-level security"
- "Scalable across families and organizations"
- "Mobile-first design, works offline"

## Technical Notes

### Data Generation Strategy

**Hybrid Approach:**
1. Seed script creates structure (fast, repeatable)
2. Real AI processing adds authenticity
3. Placeholder media references (bring your own images)

**Timestamps:**
- Calculated relative to today (always current)
- Realistic time-of-day (morning routines, evening bedtime)
- Weekend vs. weekday patterns

**Content Quality:**
- British spellings and locations
- Realistic parent voice (casual, emojis)
- Professional nanny voice (formal, detailed)
- Age-appropriate scenarios (2.5 year old)

### Media Files Needed (Optional)

If you want full media demonstration, prepare 15 files:

**Images (11):**
1. `schedule-poster.jpg` - Daily routine with text
2. `vaccination-card.jpg` - NHS immunization record
3. `event-flyer.jpg` - Event poster with dates/times
4. `height-chart.jpg` - Growth measurements
5. `recipe-screenshot.jpg` - Recipe with ingredients
6. `swimming-lesson.jpg` - Pool photo
7. `emma-reading.jpg` - Books spread out
8. `puddle-jumping.jpg` - Rain boots
9. `library-books.jpg` - Library visit
10. `zoo-penguins.jpg` - Zoo visit
11. `incident-report.jpg` - Nursery form

**Videos (2):**
1. `emma-singing-baa-baa-black-sheep.mp4` - Language milestone (20-30 sec)
   - Content: Emma singing the nursery rhyme, showing language development and confidence
   - Demonstrates: Milestone capture, language development, video description AI
2. `music-class.mp4` - Social activity (15 sec)
   - Content: Tambourine playing in music class with other children
   - Demonstrates: Social engagement, educational activities

**Audio (2):**
1. `calpol-temperature-update.mp3` - Medical update voice note (30-40 sec)
   - Content: "So it's 3pm now and Emma's temperature is still 38.4. I've just given her 5ml of Calpol - the infant suspension. She's had a small drink of water and is lying on the sofa watching Bluey. Her cough seems a bit better than this morning but she's still quite lethargic. I'll check her temperature again in an hour and let you know."
   - Demonstrates: Medical documentation, medication tracking, symptom monitoring via audio
2. `bedtime-story.mp3` - Bedtime routine (25 sec)
   - Content: "Bedtime story went so well tonight. Emma 'read' her favourite book to teddy bear, making up the story from the pictures."
   - Demonstrates: Routine tracking, language development

Upload these to Supabase Storage at `whatsapp-media/demo/` to enable media demonstration.

## Troubleshooting

### "Family already exists" error
Run `reset-demo.ts` first to clean up previous demo data.

### Messages not showing
Check that timestamps are recent (script generates relative to today).

### AI processing fails
Verify `GOOGLE_AI_API_KEY` is set and valid. AI processing is optional - demo works without it.

### Can't login
Verify email is confirmed. Script sets `email_confirm: true` by default.

## Maintenance

### Updating Messages

Edit `DEMO_MESSAGES` array in `demo-sales-account.ts`:
- Adjust content to reflect new features
- Add new message types
- Update scenarios for different age groups

### Regenerating

```bash
pnpm tsx seeds/reset-demo.ts
pnpm tsx seeds/demo-sales-account.ts
pnpm tsx seeds/process-demo-ai.ts
```

### Customizing

Fork the script and customize:
- Family name and member details
- Message content and timing
- Number of messages
- Demo credentials

## Support

For questions or issues:
1. Check logs from seed scripts
2. Verify environment variables
3. Ensure Supabase service role has proper permissions
4. Check that all migrations have been applied

---

**Last Updated:** October 2025
**Demo Version:** 1.0
**Messages:** 40
**Duration:** 14 days
