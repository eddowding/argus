/**
 * Demo Sales Account Seed Script
 *
 * Creates a realistic demo family account with 40 messages over 14 days
 * showcasing all Argus features for sales demonstrations.
 *
 * Family: The Henderson Family
 * - Sarah Henderson (Admin, primary parent)
 * - James Henderson (Contributor, partner)
 * - Mary Poppins (Contributor, professional nanny)
 * - Emma Henderson (2.5 years old)
 *
 * Usage:
 *   pnpm tsx seeds/demo-sales-account.ts
 */

import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'crypto'

// Environment variables
const SUPABASE_URL = process.env.SUPABASE_URL!
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!
const GOOGLE_AI_API_KEY = process.env.GOOGLE_AI_API_KEY!

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing required environment variables')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

// Demo account credentials
const DEMO_EMAIL = 'sarah@hendersonfamily.demo'
const DEMO_PASSWORD = 'Demo2024!'

// Phone numbers in E.164 format (UK numbers)
const PHONES = {
  sarah: '+447700900001',
  james: '+447700900002',
  claire: '+447700900003'
}

// Calculate timestamps relative to today
const today = new Date()
const getDate = (daysAgo: number, hour: number, minute: number = 0) => {
  const date = new Date(today)
  date.setDate(date.getDate() - (14 - daysAgo)) // Start 14 days ago
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

interface DemoMessage {
  day: number
  hour: number
  minute: number
  sender: 'sarah' | 'james' | 'claire' | 'nursery'
  content: string
  messageType?: string
  mediaType?: string | null
  mediaFilename?: string
  latitude?: number
  longitude?: number
  locationName?: string
  locationAddress?: string
}

// All 40 demo messages
const DEMO_MESSAGES: DemoMessage[] = [
  // Day 1 (Monday) - 4 messages
  {
    day: 1,
    hour: 7,
    minute: 30,
    sender: 'sarah',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'schedule-poster.jpg'
  },
  {
    day: 1,
    hour: 9,
    minute: 15,
    sender: 'sarah',
    content: "Emma just said 'butterfly' perfectly! She saw one in the garden and got so excited 🦋"
  },
  {
    day: 1,
    hour: 14,
    minute: 0,
    sender: 'nursery',
    content: "Emma had a great morning! She shared toys with other projectren and ate all her lunch. Well done Emma! 🌟"
  },
  {
    day: 1,
    hour: 18,
    minute: 45,
    sender: 'sarah',
    content: "Emma's been coughing since this afternoon and feels warm. Temperature is 38.2°C. Should we be worried?"
  },

  // Day 2 (Tuesday) - 3 messages
  {
    day: 2,
    hour: 10,
    minute: 30,
    sender: 'claire',
    content: "Hello! I'm Claire, Emma's nanny. I'll be helping out Tuesdays and Thursdays. Looking forward to sharing updates! 🌸"
  },
  {
    day: 2,
    hour: 15,
    minute: 0,
    sender: 'sarah',
    content: '',
    messageType: 'audio',
    mediaType: 'audio',
    mediaFilename: 'calpol-temperature-update.mp3'
  },
  {
    day: 2,
    hour: 16,
    minute: 0,
    sender: 'sarah',
    content: 'Beautiful afternoon at the park!',
    latitude: 51.5316,
    longitude: -0.0556,
    locationName: 'Victoria Park - Playground',
    locationAddress: 'Victoria Park, Grove Road, London E9 7DE'
  },

  // Day 3 (Wednesday) - 4 messages
  {
    day: 3,
    hour: 8,
    minute: 0,
    sender: 'james',
    content: "Big meltdown at bedtime tonight. Didn't want to put pyjamas on, threw teddy bear. Took 45 mins to calm down 😓"
  },
  {
    day: 3,
    hour: 12,
    minute: 0,
    sender: 'sarah',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'vaccination-card.jpg'
  },
  {
    day: 3,
    hour: 17,
    minute: 0,
    sender: 'claire',
    content: '',
    messageType: 'video',
    mediaType: 'video',
    mediaFilename: 'emma-singing-baa-baa-black-sheep.mp4'
  },
  {
    day: 3,
    hour: 20,
    minute: 0,
    sender: 'sarah',
    content: "How long should a 2.5 year old nap during the day? Emma's been resisting afternoon naps lately."
  },

  // Day 4 (Thursday) - 3 messages
  {
    day: 4,
    hour: 10,
    minute: 0,
    sender: 'sarah',
    content: "First proper swimming lesson today! Emma put her face in the water 💪🏊‍♀️",
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'swimming-lesson.jpg'
  },
  {
    day: 4,
    hour: 14,
    minute: 0,
    sender: 'sarah',
    content: "Emma refusing most foods today. Only wants bread and cheese. Is this normal picky eating or should we see someone?"
  },
  {
    day: 4,
    hour: 19,
    minute: 0,
    sender: 'james',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'emma-reading.jpg'
  },

  // Day 5 (Friday) - 2 messages
  {
    day: 5,
    hour: 8,
    minute: 30,
    sender: 'sarah',
    content: "Drop-off at nursery was really hard this morning. Emma cried for 10 minutes after I left. Staff said she settled eventually."
  },
  {
    day: 5,
    hour: 15,
    minute: 0,
    sender: 'claire',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'screen-time-rules.jpg'
  },

  // Day 6 (Saturday) - 3 messages
  {
    day: 6,
    hour: 11,
    minute: 0,
    sender: 'sarah',
    content: "Playdate with Mia went really well! They played dress-up for an hour and Emma shared her toys without prompting 🎉"
  },
  {
    day: 6,
    hour: 14,
    minute: 0,
    sender: 'sarah',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'event-flyer.jpg'
  },
  {
    day: 6,
    hour: 20,
    minute: 0,
    sender: 'james',
    content: "Emma fell at playground and has a small cut on knee. We cleaned it and put plaster on. When should we worry about infection?"
  },

  // Day 7 (Sunday) - 2 messages
  {
    day: 7,
    hour: 19,
    minute: 0,
    sender: 'sarah',
    content: '',
    messageType: 'audio',
    mediaType: 'audio',
    mediaFilename: 'bedtime-story.mp3'
  },
  {
    day: 7,
    hour: 20,
    minute: 30,
    sender: 'sarah',
    content: "Emma counting to 10 reliably now, knows all primary colours, and can put on her own shoes (Velcro). So proud of how much she's learnt! 🌟"
  },

  // Day 8 (Monday) - 4 messages
  {
    day: 8,
    hour: 9,
    minute: 0,
    sender: 'claire',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'medication-note.jpg'
  },
  {
    day: 8,
    hour: 12,
    minute: 0,
    sender: 'sarah',
    content: 'Puddle jumping after the rain! ☔',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'puddle-jumping.jpg',
    latitude: 51.5559,
    longitude: -0.1656,
    locationName: 'Hampstead Heath',
    locationAddress: 'Hampstead Heath, London NW3 7JR'
  },
  {
    day: 8,
    hour: 15,
    minute: 0,
    sender: 'james',
    content: "Is it normal for 2.5yo to still use some baby talk? Emma says 'pasketti' instead of spaghetti. Should we correct her?"
  },
  {
    day: 8,
    hour: 17,
    minute: 0,
    sender: 'claire',
    content: "Emma and I practised counting during our walk. She counted 7 dogs! We also worked on saying 'please' and 'thank you' at snack time."
  },

  // Day 9 (Tuesday) - 3 messages
  {
    day: 9,
    hour: 8,
    minute: 0,
    sender: 'sarah',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'height-chart.jpg'
  },
  {
    day: 9,
    hour: 13,
    minute: 0,
    sender: 'sarah',
    content: "Starting potty training today! Emma picked out princess underwear. Wish us luck 🚽"
  },
  {
    day: 9,
    hour: 18,
    minute: 0,
    sender: 'sarah',
    content: "Claire, did Emma nap today? Wondering if that's why she's so fussy tonight"
  },

  // Day 10 (Wednesday) - 2 messages
  {
    day: 10,
    hour: 12,
    minute: 0,
    sender: 'sarah',
    content: "3 accidents so far today. Emma getting frustrated. Maybe too early?"
  },
  {
    day: 10,
    hour: 16,
    minute: 0,
    sender: 'sarah',
    content: "Emma's back molars are coming through. Very clingy and drooling. Using teething gel."
  },

  // Day 11 (Thursday) - 3 messages
  {
    day: 11,
    hour: 10,
    minute: 0,
    sender: 'claire',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'recipe-screenshot.jpg'
  },
  {
    day: 11,
    hour: 14,
    minute: 0,
    sender: 'claire',
    content: '',
    messageType: 'video',
    mediaType: 'video',
    mediaFilename: 'music-class.mp4'
  },
  {
    day: 11,
    hour: 18,
    minute: 0,
    sender: 'james',
    content: "Emma eating EVERYTHING today. Three full meals plus snacks. Wonder if growth spurt?"
  },

  // Day 12 (Friday) - 2 messages
  {
    day: 12,
    hour: 11,
    minute: 0,
    sender: 'sarah',
    content: 'Library visit! 📚',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'library-books.jpg',
    latitude: 51.5465,
    longitude: -0.1028,
    locationName: 'Islington Central Library',
    locationAddress: '2 Fieldway Crescent, London N5 1PF'
  },
  {
    day: 12,
    hour: 15,
    minute: 30,
    sender: 'claire',
    content: "Claire here - Emma fell and bumped her head. Small bump forming but she's alert and talking normally. Applied ice pack. Monitoring closely."
  },

  // Day 13 (Saturday) - 3 messages
  {
    day: 13,
    hour: 9,
    minute: 0,
    sender: 'sarah',
    content: "Bump from yesterday is going down. Emma back to normal energy. No signs of concussion. Relief!"
  },
  {
    day: 13,
    hour: 13,
    minute: 0,
    sender: 'sarah',
    content: "Zoo day! Emma loved the penguins 🐧 Walked for 2 hours, had ice cream, completely exhausted now",
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'zoo-penguins.jpg'
  },
  {
    day: 13,
    hour: 19,
    minute: 0,
    sender: 'sarah',
    content: '',
    messageType: 'image',
    mediaType: 'image',
    mediaFilename: 'incident-report.jpg'
  },

  // Day 14 (Sunday) - 2 messages
  {
    day: 14,
    hour: 10,
    minute: 0,
    sender: 'sarah',
    content: "What a week! Swimming progress, better sharing, still working on tantrums. Overall Emma's doing amazing ❤️"
  },
  {
    day: 14,
    hour: 20,
    minute: 0,
    sender: 'sarah',
    content: "Two weeks with Claire has been amazing. Emma's more confident, sharing better, and we're all less stressed. Potty training is improving too! 💕"
  }
]

async function main() {
  console.log('🎭 Creating Argus Demo Sales Account...\n')

  try {
    // Step 1: Create demo user accounts
    console.log('1️⃣ Creating user accounts...')
    const users = await createUsers()
    console.log(`   ✅ Created ${Object.keys(users).length} users\n`)

    // Step 2: Create family account
    console.log('2️⃣ Creating family account...')
    const familyId = await createFamily(users.sarah.id)
    console.log(`   ✅ Family created: ${familyId}\n`)

    // Step 3: Add family members
    console.log('3️⃣ Adding family members...')
    await addTeamMembers(familyId, users)
    console.log('   ✅ Added 3 family members\n')

    // Step 4: Create messages
    console.log('4️⃣ Creating 40 demo messages...')
    const messages = await createMessages(familyId, users)
    console.log(`   ✅ Created ${messages.length} messages\n`)

    // Step 5: Summary
    console.log('🎉 Demo account created successfully!\n')
    console.log('📧 Login credentials:')
    console.log(`   Email: ${DEMO_EMAIL}`)
    console.log(`   Password: ${DEMO_PASSWORD}\n`)
    console.log('👨‍👩‍👧 Family members:')
    console.log(`   - Sarah Henderson (Admin): ${PHONES.sarah}`)
    console.log(`   - James Henderson (Contributor): ${PHONES.james}`)
    console.log(`   - Claire Thompson (Nanny, Contributor): ${PHONES.claire}\n`)
    console.log('📅 Message timeline: 14 days, 40 messages')
    console.log('🏷️  All features showcased: tagging, Q&A, media, locations')
    console.log('\n✨ Ready for sales demonstrations!')

  } catch (error) {
    console.error('❌ Error creating demo account:', error)
    process.exit(1)
  }
}

async function createUsers() {
  // Create Sarah (primary admin) - or get existing
  let sarahAuth = await supabase.auth.admin.listUsers()
    .then(({ data }) => data.users.find(u => u.email === DEMO_EMAIL))

  if (!sarahAuth) {
    const { data, error: sarahError } = await supabase.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: 'Sarah Henderson'
      }
    })

    if (sarahError) throw new Error(`Failed to create Sarah: ${sarahError.message}`)
    sarahAuth = data.user
  }

  // Update Sarah's profile
  await supabase
    .from('profiles')
    .update({
      full_name: 'Sarah Henderson',
      whatsapp_phone: PHONES.sarah
    })
    .eq('id', sarahAuth.id)

  // Create James - or get existing
  let jamesAuth = await supabase.auth.admin.listUsers()
    .then(({ data }) => data.users.find(u => u.email === 'james@hendersonfamily.demo'))

  if (!jamesAuth) {
    const { data } = await supabase.auth.admin.createUser({
      email: 'james@hendersonfamily.demo',
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: 'James Henderson'
      }
    })
    jamesAuth = data!.user
  }

  await supabase
    .from('profiles')
    .update({
      full_name: 'James Henderson',
      whatsapp_phone: PHONES.james
    })
    .eq('id', jamesAuth.id)

  // Create Claire - or get existing
  let claireAuth = await supabase.auth.admin.listUsers()
    .then(({ data }) => data.users.find(u => u.email === 'claire@hendersonfamily.demo'))

  if (!claireAuth) {
    const { data } = await supabase.auth.admin.createUser({
      email: 'claire@hendersonfamily.demo',
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: 'Claire Thompson'
      }
    })
    claireAuth = data!.user
  }

  await supabase
    .from('profiles')
    .update({
      full_name: 'Claire Thompson',
      whatsapp_phone: PHONES.claire
    })
    .eq('id', claireAuth.id)

  return {
    sarah: sarahAuth,
    james: jamesAuth,
    claire: claireAuth
  }
}

async function createFamily(adminUserId: string) {
  const familyId = randomUUID()

  const { error } = await supabase
    .from('team_accounts')
    .insert({
      id: familyId,
      created_by: adminUserId,
      created_at: new Date().toISOString()
    })

  if (error) throw new Error(`Failed to create family: ${error.message}`)

  return familyId
}

async function addTeamMembers(familyId: string, users: any) {
  const members = [
    {
      id: randomUUID(),
      team_account_id: familyId,
      user_id: users.sarah.id,
      whatsapp_phone: PHONES.sarah,
      role: 'admin',
      name: 'Sarah Henderson',
      joined_at: new Date().toISOString()
    },
    {
      id: randomUUID(),
      team_account_id: familyId,
      user_id: users.james.id,
      whatsapp_phone: PHONES.james,
      role: 'contributor',
      name: 'James Henderson',
      joined_at: new Date().toISOString()
    },
    {
      id: randomUUID(),
      team_account_id: familyId,
      user_id: users.claire.id,
      whatsapp_phone: PHONES.claire,
      role: 'contributor',
      name: 'Claire Thompson (Nanny)',
      joined_at: new Date().toISOString()
    }
  ]

  const { error } = await supabase
    .from('team_members')
    .insert(members)

  if (error) throw new Error(`Failed to add family members: ${error.message}`)
}

async function createMessages(familyId: string, users: any) {
  const messages = []

  for (const msg of DEMO_MESSAGES) {
    const messageId = randomUUID()
    const senderId = msg.sender === 'sarah' ? users.sarah.id :
                    msg.sender === 'james' ? users.james.id :
                    msg.sender === 'claire' ? users.claire.id :
                    users.sarah.id // nursery messages from Sarah's account

    const senderPhone = msg.sender === 'sarah' ? PHONES.sarah :
                       msg.sender === 'james' ? PHONES.james :
                       msg.sender === 'claire' ? PHONES.claire :
                       PHONES.sarah

    const message = {
      id: messageId,
      user_id: users.sarah.id, // Messages belong to Sarah's account
      team_account_id: familyId,
      sender_user_id: senderId,
      sender: senderPhone,
      recipient: PHONES.sarah,
      content: msg.content,
      message_type: msg.messageType || 'text',
      timestamp: getDate(msg.day, msg.hour, msg.minute),
      location_latitude: msg.latitude || null,
      location_longitude: msg.longitude || null,
      location_name: msg.locationName || null,
      location_address: msg.locationAddress || null,
      is_from_me: false,
      created_at: getDate(msg.day, msg.hour, msg.minute)
    }

    const { error } = await supabase
      .from('messages')
      .insert(message)

    if (error) {
      console.error(`Failed to create message: ${error.message}`)
      continue
    }

    // If message has media, create media record (placeholder)
    if (msg.mediaType && msg.mediaFilename) {
      const { error: mediaError } = await supabase
        .from('message_media')
        .insert({
          message_id: messageId,
          user_id: senderId,
          team_account_id: familyId,
          media_type: msg.mediaType,
          file_path: `demo/${msg.mediaFilename}`,
          mimetype: msg.mediaType === 'image' ? 'image/jpeg' :
                   msg.mediaType === 'video' ? 'video/mp4' :
                   'audio/mpeg',
          caption: msg.content || null
        })

      if (mediaError) {
        console.error(`Failed to create media for message ${messageId}: ${mediaError.message}`)
      }
    }

    messages.push(message)

    // Progress indicator
    if (messages.length % 10 === 0) {
      console.log(`   📝 Created ${messages.length}/40 messages...`)
    }
  }

  return messages
}

// Run the script
main()
