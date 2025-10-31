import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'

/**
 * Get all family invitations across the system (system admin only)
 * Includes filtering by status and invitation type
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if user is system admin
    const isSystemAdmin = checkSystemAdmin(user.email)

    if (!isSystemAdmin) {
      return NextResponse.json(
        { error: 'Forbidden: System admin access required' },
        { status: 403 }
      )
    }

    // Get query parameters for filtering
    const { searchParams } = new URL(request.url)
    const statusFilter = searchParams.get('status') // pending, sent, accepted, expired, cancelled
    const typeFilter = searchParams.get('type') // web, whatsapp

    // Use service role to access all data
    const serviceSupabase = await createServiceRoleClient()

    // Build query - select only columns that definitely exist
    let query = serviceSupabase
      .from('team_invitations')
      .select(`
        *
      `)
      .order('created_at', { ascending: false })

    // Apply filters if provided
    if (statusFilter) {
      query = query.eq('status', statusFilter)
    }

    if (typeFilter) {
      query = query.eq('invitation_type', typeFilter)
    }

    const { data: invitations, error } = await query

    if (error) {
      console.error('Error fetching invitations:', error)
      return NextResponse.json(
        { error: 'Failed to fetch invitations' },
        { status: 500 }
      )
    }

    // Get unique inviter IDs
    const inviterIds = [...new Set(
      (invitations || [])
        .map(inv => inv.invited_by)
        .filter(Boolean)
    )] as string[]

    console.log('Found inviter IDs:', inviterIds)

    // Fetch all inviter profiles in one query
    let inviterProfiles: Record<string, any> = {}
    if (inviterIds.length > 0) {
      const { data: profiles, error: profilesError } = await serviceSupabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', inviterIds)

      if (profilesError) {
        console.error('Error fetching inviter profiles:', profilesError)
      } else {
        console.log('Fetched inviter profiles:', profiles)
        inviterProfiles = (profiles || []).reduce((acc, profile) => {
          acc[profile.id] = profile
          return acc
        }, {} as Record<string, any>)
      }
    }

    // Enrich invitations with inviter details
    const enrichedInvitations = (invitations || []).map(inv => ({
      ...inv,
      inviter: inv.invited_by ? inviterProfiles[inv.invited_by] || null : null
    }))

    console.log('Enriched invitations sample:', enrichedInvitations[0])

    // Calculate stats
    const stats = {
      total: enrichedInvitations?.length || 0,
      pending: enrichedInvitations?.filter(i => i.status === 'pending').length || 0,
      sent: enrichedInvitations?.filter(i => i.status === 'sent').length || 0,
      accepted: enrichedInvitations?.filter(i => i.status === 'accepted').length || 0,
      expired: enrichedInvitations?.filter(i => {
        return new Date(i.expires_at) < new Date() && !['accepted', 'cancelled'].includes(i.status || '')
      }).length || 0,
      cancelled: enrichedInvitations?.filter(i => i.status === 'cancelled').length || 0,
      whatsapp: enrichedInvitations?.filter(i => i.invitation_type === 'whatsapp').length || 0,
      web: enrichedInvitations?.filter(i => i.invitation_type === 'web' || !i.invitation_type).length || 0
    }

    return NextResponse.json({
      success: true,
      invitations: enrichedInvitations || [],
      stats
    })
  } catch (error) {
    console.error('Error in admin invitations API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
