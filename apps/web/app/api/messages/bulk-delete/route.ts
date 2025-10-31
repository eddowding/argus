import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient()

    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { messageIds } = await request.json()

    if (!messageIds || !Array.isArray(messageIds) || messageIds.length === 0) {
      return NextResponse.json(
        { error: 'Message IDs array is required' },
        { status: 400 }
      )
    }

    // Use service role client for atomic authorization check
    const serviceSupabase = await createServiceRoleClient()

    // Atomic check: verify user is CURRENTLY an admin
    // This prevents race conditions and ensures tenant isolation
    const { data: authCheck } = await serviceSupabase
      .from('team_members')
      .select('team_account_id, role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle()

    if (!authCheck) {
      return NextResponse.json(
        { error: 'Only family admins can delete messages' },
        { status: 403 }
      )
    }

    // Verify all messages belong to the admin's family
    const { data: messages, error: verifyError } = await serviceSupabase
      .from('messages')
      .select('id')
      .in('id', messageIds)
      .eq('team_account_id', authCheck.team_account_id)

    if (verifyError) {
      console.error('Error verifying messages:', verifyError)
      return NextResponse.json(
        { error: 'Failed to verify messages' },
        { status: 500 }
      )
    }

    const verifiedIds = messages?.map(m => m.id) || []

    if (verifiedIds.length !== messageIds.length) {
      return NextResponse.json(
        {
          error: 'Some messages not found or access denied',
          verifiedCount: verifiedIds.length,
          requestedCount: messageIds.length
        },
        { status: 404 }
      )
    }

    // Delete associated records first (due to foreign keys)
    // Order matters: delete project records before parent messages

    // 1. Delete message_classifications (foreign key to messages)
    await serviceSupabase
      .from('message_classifications')
      .delete()
      .in('message_id', verifiedIds)

    // 2. Delete message_analysis (foreign key to messages)
    await serviceSupabase
      .from('message_analysis')
      .delete()
      .in('message_id', verifiedIds)

    // 3. Delete message_media (foreign key to messages)
    await serviceSupabase
      .from('message_media')
      .delete()
      .in('message_id', verifiedIds)

    // 4. Handle self-referencing foreign key: update messages that reference the ones being deleted
    await serviceSupabase
      .from('messages')
      .update({ response_to_message_id: null })
      .in('response_to_message_id', verifiedIds)

    // 5. Delete the messages
    const { error: deleteError } = await serviceSupabase
      .from('messages')
      .delete()
      .in('id', verifiedIds)

    if (deleteError) {
      console.error('Error deleting messages:', deleteError)
      return NextResponse.json(
        { error: 'Failed to delete messages' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      deletedCount: verifiedIds.length
    })
  } catch (error) {
    console.error('Error in bulk delete messages API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
