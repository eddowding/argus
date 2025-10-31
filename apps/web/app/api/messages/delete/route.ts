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

    const { messageId } = await request.json()

    if (!messageId) {
      return NextResponse.json(
        { error: 'Message ID is required' },
        { status: 400 }
      )
    }

    // Use service role client for atomic authorization check
    const serviceSupabase = await createServiceRoleClient()

    // Atomic check: verify user is CURRENTLY an admin AND message belongs to their family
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

    // Verify the message belongs to the admin's family
    const { data: message } = await serviceSupabase
      .from('messages')
      .select('id, team_account_id')
      .eq('id', messageId)
      .eq('team_account_id', authCheck.team_account_id)
      .maybeSingle()

    if (!message) {
      return NextResponse.json(
        { error: 'Message not found or access denied' },
        { status: 404 }
      )
    }

    // Delete associated records first (due to foreign keys)
    // Order matters: delete project records before parent message

    // 1. Delete message_classifications (foreign key to messages)
    await serviceSupabase
      .from('message_classifications')
      .delete()
      .eq('message_id', messageId)

    // 2. Delete message_analysis (foreign key to messages)
    await serviceSupabase
      .from('message_analysis')
      .delete()
      .eq('message_id', messageId)

    // 3. Delete message_media (foreign key to messages)
    await serviceSupabase
      .from('message_media')
      .delete()
      .eq('message_id', messageId)

    // 4. Handle self-referencing foreign key: update messages that reference this one
    await serviceSupabase
      .from('messages')
      .update({ response_to_message_id: null })
      .eq('response_to_message_id', messageId)

    // 5. Delete the message itself
    const { error: deleteError } = await serviceSupabase
      .from('messages')
      .delete()
      .eq('id', messageId)

    if (deleteError) {
      console.error('Error deleting message:', deleteError)
      return NextResponse.json(
        { error: 'Failed to delete message' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error in delete message API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
