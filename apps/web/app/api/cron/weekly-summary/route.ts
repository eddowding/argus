import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

/**
 * Weekly Summary Email Cron Job
 *
 * Triggered by Vercel Cron every Monday at 9:00 AM UTC
 * Sends weekly summary emails to all active families
 *
 * Vercel cron config in vercel.json:
 * {
 *   "path": "/api/cron/weekly-summary",
 *   "schedule": "0 9 * * 1"
 * }
 */
export async function GET(request: NextRequest) {
  try {
    // Verify this is a legitimate cron request
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET || process.env.VERCEL_CRON_SECRET

    // Vercel cron sends Authorization: Bearer <secret>
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { error: 'Unauthorized - invalid cron secret' },
        { status: 401 }
      )
    }

    const serviceSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Calculate date range for past 7 days
    const endDate = new Date()
    const startDate = new Date()
    startDate.setDate(endDate.getDate() - 7)

    console.log(`[Cron] Starting weekly summary emails for ${startDate.toISOString()} to ${endDate.toISOString()}`)

    // Get all active families (families with at least 1 message in past 7 days)
    const { data: activeFamilies, error: familiesError } = await serviceSupabase
      .from('messages')
      .select('team_account_id')
      .gte('timestamp', startDate.toISOString())
      .not('team_account_id', 'is', null)

    if (familiesError) {
      throw new Error(`Failed to fetch active families: ${familiesError.message}`)
    }

    // Get unique family IDs
    const uniqueFamilyIds = [...new Set(activeFamilies?.map(m => m.team_account_id).filter(Boolean))]
    console.log(`[Cron] Found ${uniqueFamilyIds.length} active families`)

    let emailsSent = 0
    let emailsFailed = 0

    // Process each family
    for (const familyId of uniqueFamilyIds) {
      try {
        // Get family members with emails
        const { data: members } = await serviceSupabase
          .from('team_members')
          .select('user_id, name, profiles!inner(email)')
          .eq('team_account_id', familyId)

        if (!members || members.length === 0) {
          console.log(`[Cron] No members found for family ${familyId}`)
          continue
        }

        const parentEmails = members
          .map((m: any) => m.profiles?.email)
          .filter((email: string | null): email is string => Boolean(email))

        if (parentEmails.length === 0) {
          console.log(`[Cron] No email addresses for family ${familyId}`)
          continue
        }

        // Get project profiles for this family
        const { data: projectren } = await serviceSupabase
          .from('project_profiles')
          .select('name')
          .eq('team_account_id', familyId)
          .order('birth_date', { ascending: false })
          .limit(1)

        const projectName = projectren?.[0]?.name || 'your project'

        // Aggregate weekly data
        const { data: weekMessages } = await serviceSupabase
          .from('messages')
          .select(`
            *,
            message_analysis (
              classification,
              sentiment
            ),
            message_media (
              id,
              media_type
            )
          `)
          .eq('team_account_id', familyId)
          .gte('timestamp', startDate.toISOString())
          .lte('timestamp', endDate.toISOString())
          .order('timestamp', { ascending: false })

        // Extract milestones (messages tagged as milestone)
        const milestones = weekMessages?.filter(m =>
          m.message_analysis?.classification?.includes('milestone')
        ).slice(0, 5) || []

        // Get notable activities (not milestones, not AI responses)
        const activities = weekMessages?.filter(m =>
          !m.is_ai_response &&
          !m.message_analysis?.classification?.includes('milestone')
        ).slice(0, 10) || []

        // Count photos
        const photoCount = weekMessages?.reduce((count, msg) =>
          count + (msg.message_media?.length || 0), 0
        ) || 0

        const weeklyData = {
          milestones: milestones.map(m => ({
            content: m.content,
            timestamp: m.timestamp
          })),
          activities: activities.map(a => ({
            content: a.content,
            timestamp: a.timestamp
          })),
          photos: photoCount,
          totalMoments: weekMessages?.length || 0,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString()
        }

        // Skip sending if no activity this week
        if (weeklyData.totalMoments === 0) {
          console.log(`[Cron] No activity for family ${familyId}, skipping email`)
          continue
        }

        // Call worker to send email
        const workerUrl = process.env.WORKER_URL || 'http://localhost:3003'
        const response = await fetch(`${workerUrl}/send-weekly-summary`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': process.env.WORKER_API_KEY || ''
          },
          body: JSON.stringify({
            teamAccountId: familyId,
            projectName,
            parentEmails,
            weeklyData
          })
        })

        if (response.ok) {
          emailsSent++
          console.log(`[Cron] ✅ Sent weekly summary to family ${familyId} (${parentEmails.length} recipients)`)
        } else {
          emailsFailed++
          console.error(`[Cron] ❌ Failed to send weekly summary to family ${familyId}:`, await response.text())
        }
      } catch (familyError) {
        emailsFailed++
        console.error(`[Cron] Error processing family ${familyId}:`, familyError)
      }
    }

    console.log(`[Cron] Weekly summary complete: ${emailsSent} sent, ${emailsFailed} failed`)

    return NextResponse.json({
      success: true,
      emailsSent,
      emailsFailed,
      familiesProcessed: uniqueFamilyIds.length,
      dateRange: {
        start: startDate.toISOString(),
        end: endDate.toISOString()
      }
    })
  } catch (error) {
    console.error('[Cron] Fatal error in weekly summary:', error)
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to send weekly summaries',
        success: false
      },
      { status: 500 }
    )
  }
}

// Optionally allow POST for manual testing
export async function POST(request: NextRequest) {
  // Same logic as GET for testing purposes
  return GET(request)
}
