import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { messageId, transcription } = await request.json()

    if (!messageId || typeof transcription !== 'string') {
      return Response.json({ error: 'Invalid request parameters' }, { status: 400 })
    }

    // Use service role client for cross-user operations
    const adminClient = createServiceRoleClient()

    // Verify message belongs to user's family and user is admin
    const { data: message, error: msgError } = await adminClient
      .from('messages')
      .select('team_account_id, content')
      .eq('id', messageId)
      .single()

    if (msgError || !message) {
      return Response.json({ error: 'Message not found' }, { status: 404 })
    }

    // Verify user is family admin
    const { data: member } = await adminClient
      .from('team_members')
      .select('role')
      .eq('user_id', user.id)
      .eq('team_account_id', message.team_account_id)
      .single()

    if (!member || member.role !== 'admin') {
      return Response.json({ error: 'Only family admins can edit transcriptions' }, { status: 403 })
    }

    // Update transcription in message_media
    const { error: mediaUpdateError } = await adminClient
      .from('message_media')
      .update({ transcription })
      .eq('message_id', messageId)

    if (mediaUpdateError) {
      console.error('Failed to update message_media:', mediaUpdateError)
      return Response.json({ error: 'Failed to update transcription' }, { status: 500 })
    }

    // Update message content (replace old [AI: ...] with new)
    const contentRegex = /\[AI:.*?\]/s
    const newFormattedText = `[AI: ${transcription}]`
    const newContent = message.content?.replace(contentRegex, newFormattedText) || newFormattedText

    const { error: contentUpdateError } = await adminClient
      .from('messages')
      .update({ content: newContent })
      .eq('id', messageId)

    if (contentUpdateError) {
      console.error('Failed to update message content:', contentUpdateError)
      return Response.json({ error: 'Failed to update message content' }, { status: 500 })
    }

    // TODO: Re-generate embeddings and re-classify (optional but recommended)
    // This would involve calling the embedding service and classification service
    // Similar to what happens in media-ai-processor.ts classifyAndEmbedContent()

    return Response.json({ success: true, message: 'Transcription updated successfully' })
  } catch (error) {
    console.error('Error updating transcription:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
