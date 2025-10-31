# Media Transcription and Image Description

## Overview

This feature automatically transcribes audio messages and generates descriptions for images and videos using Google's Gemini AI. The transcriptions and descriptions are saved as text in the message content, making them searchable and accessible through the message history.

## Features

### Audio Transcription
- Automatically transcribes voice messages and audio files
- Saves transcription as text in the `message_media.transcription` field
- Appends transcription to the message content for searchability
- Supports all audio formats supported by WhatsApp (mp3, ogg, etc.)

### Image Description and Text Extraction
- **Comprehensive Text Extraction**: Automatically extracts ALL visible text from images (posters, flyers, documents, signs, captions)
  - Preserves exact wording, names, dates, times, numbers, and formatting
  - Captures complete details from structured content (schedules, event posters, forms, etc.)
  - Maintains layout and organization where relevant
- **Visual Description**: Generates concise descriptions of visual elements
  - Describes people, objects, setting, activities, mood, and colors
  - Particularly useful for photos of children (activities, expressions, settings)
- **Smart Format Detection**: Automatically detects text-heavy images vs. regular photos
- Saves combined result in the `message_media.description` field

### Video Description
- Generates summaries of video content
- Describes what's happening, who's in the video, and activities
- Saves description in the `message_media.description` field

## Architecture

### Components

1. **MediaAIProcessor** (`apps/worker/src/lib/media-ai-processor.ts`)
   - Main service for AI-powered media processing
   - Handles audio transcription using Gemini AI
   - Generates image and video descriptions
   - Stores results in the database

2. **MediaHandler** (`apps/worker/src/lib/media-handler.ts`)
   - Orchestrates media upload and processing
   - Integrates with MediaAIProcessor
   - Processes media asynchronously after upload

3. **Database Schema** (`packages/database/migrations/009_add_media_transcription.sql`)
   - Added fields to `message_media` table:
     - `transcription TEXT` - Audio transcription
     - `description TEXT` - Image/video description
     - `ai_processed BOOLEAN` - Processing status flag
     - `ai_model TEXT` - Model used for processing
     - `ai_processed_at TIMESTAMPTZ` - Processing timestamp

## Configuration

### Environment Variables

Add to your `.env` file:

```bash
# Gemini API Key for media transcription and image description
GEMINI_API_KEY=your_gemini_api_key_here
```

### Getting a Gemini API Key

1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with your Google account
3. Click "Create API Key"
4. Copy the key and add it to your `.env` file

## Database Migration

Run the migration to add the required fields:

```bash
# Apply the migration to your Supabase database
psql $DATABASE_URL -f packages/database/migrations/009_add_media_transcription.sql
```

Or apply via Supabase dashboard:
1. Go to SQL Editor
2. Paste the contents of `009_add_media_transcription.sql`
3. Run the query

## Usage

### Automatic Processing

Media processing happens automatically when:
1. A WhatsApp message with media (audio/image/video) is received
2. The media is uploaded to Supabase storage
3. If `GEMINI_API_KEY` is configured, the media is processed asynchronously
4. Results are saved to the database and message content is updated

### Manual Processing

You can manually process media from storage:

```typescript
import { MediaAIProcessor } from './lib/media-ai-processor'

const processor = new MediaAIProcessor(
  process.env.GEMINI_API_KEY!,
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Process media from storage
const result = await processor.processMediaFromStorage(
  messageId,
  filePath,
  mediaType,
  mimetype
)

if (result.success) {
  console.log('Transcription:', result.transcription)
  console.log('Description:', result.description)
}
```

### Querying Processed Media

```sql
-- Get all transcribed audio messages
SELECT m.id, m.content, mm.transcription, mm.ai_processed_at
FROM messages m
JOIN message_media mm ON m.id = mm.message_id
WHERE mm.media_type = 'audio' AND mm.ai_processed = true;

-- Get all image descriptions
SELECT m.id, m.content, mm.description, mm.ai_processed_at
FROM messages m
JOIN message_media mm ON m.id = mm.message_id
WHERE mm.media_type = 'image' AND mm.ai_processed = true;

-- Get all media that needs processing
SELECT message_id, media_type, file_path
FROM message_media
WHERE ai_processed = false
  AND media_type IN ('audio', 'image', 'video');
```

## Message Content Format

When AI processing completes, the message content is updated with the transcription or description:

### Audio Messages
```
[AI: This is the transcribed audio content from the voice message.]
```

### Image Messages

**For images with text (posters, documents, flyers):**
```
[Original caption if any]

[AI Text:
2000 Meters to Andriivka
Cert 15
Date: Wednesday 1 October
Time: 5:00pm and 7:30pm
Length: 1hr 47min
Director: Mstyslav Chernov
...]

[AI Description: A digital poster showcasing film screenings with titles, dates, and times displayed in a clean layout.]
```

**For regular photos without text:**
```
[Original caption if any]

[AI: A young child playing with building blocks in a bright living room. The child appears happy and engaged, sitting on a colorful play mat.]
```

### Video Messages
```
[Original caption if any]

[AI: A short video showing a toddler taking their first steps while holding onto a parent's hands. The scene takes place outdoors in a park setting.]
```

## Error Handling

The system includes comprehensive error handling:

1. **API Failures**: Errors are logged but don't block message processing
2. **Missing API Key**: Media processing is disabled gracefully with a warning
3. **Processing Failures**: Marked in logs but message remains accessible
4. **Async Processing**: Failures don't affect the main message flow

Check logs for processing status:

```bash
# Worker logs
grep "Processing media with AI" logs/worker.log
grep "AI processing failed" logs/worker.log
```

## Performance Considerations

1. **Async Processing**: AI processing happens asynchronously to avoid blocking message receipt
2. **Non-blocking**: Failed AI processing doesn't affect message storage or retrieval
3. **Rate Limits**: Gemini API has rate limits - consider implementing queuing for high-volume scenarios
4. **Storage**: Media buffers are processed in memory - large files may require optimization

## Use Cases for Text Extraction

The enhanced text extraction feature is particularly useful for:

1. **Event Information**: Captures complete details from event posters, flyers, and invitations (dates, times, locations, contact info)
2. **School Documents**: Extracts information from school notices, newsletters, and permission slips
3. **Medical Information**: Captures prescription details, appointment cards, and medical forms
4. **Receipts and Bills**: Records transaction details, amounts, dates, and merchant information
5. **Signs and Notices**: Extracts text from street signs, store hours, announcements
6. **Screenshots**: Captures text from screenshots of messages, websites, or apps
7. **Handwritten Notes**: Extracts text from photos of handwritten notes and lists (where legible)
8. **Labels and Packaging**: Records product information, ingredients, instructions

All extracted text is searchable through the message content, making it easy to find specific information later.

## Future Enhancements

Potential improvements:

1. **Batch Processing**: Process multiple media files in batches
2. **Retry Logic**: Automatically retry failed processing
3. **Language Detection**: Detect and tag the language of transcriptions and extracted text
4. **Speaker Diarization**: Identify different speakers in audio
5. **Timestamps**: Add timestamps to audio transcriptions
6. **Custom Prompts**: Configurable prompts for different media types or user preferences
7. **Cost Tracking**: Track Gemini API usage and costs
8. **Separate Storage**: Add dedicated `extracted_text` column for cleaner data separation
9. **Table/Structure Detection**: Enhanced parsing for tables and structured data in images
10. **Multi-language OCR**: Better support for non-English text extraction

## Troubleshooting

### Media Not Being Processed

1. Check if `GEMINI_API_KEY` is set:
   ```bash
   echo $GEMINI_API_KEY
   ```

2. Check worker logs:
   ```bash
   grep "Media AI processor" logs/worker.log
   ```

3. Verify API key is valid:
   ```bash
   curl -H "Content-Type: application/json" \
        -d '{"contents":[{"parts":[{"text":"Hello"}]}]}' \
        "https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash-exp:generateContent?key=$GEMINI_API_KEY"
   ```

### Low Quality Transcriptions

1. Check audio quality in original message
2. Try re-processing with higher quality audio
3. Consider using a different Gemini model (update `modelName` in MediaAIProcessor)

### Database Errors

If you see database errors:

1. Ensure migration has been applied
2. Check database permissions
3. Verify service role key is correct

```sql
-- Check if columns exist
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'message_media'
  AND column_name IN ('transcription', 'description', 'ai_processed');
```

## Privacy and Security

- Media processing happens server-side only
- Original media files are stored in Supabase storage
- Transcriptions and descriptions are stored in the database
- Row Level Security (RLS) ensures users can only access their own media
- Consider data retention policies for AI-processed content

## Cost Estimation

Gemini API pricing (as of 2025):
- Text generation: Free tier available
- Image analysis: Free tier available
- Audio transcription: Check current pricing

For high-volume usage, consider:
- Implementing rate limiting
- Using batch processing
- Monitoring API usage
- Setting up billing alerts

## References

- [Gemini API Documentation](https://ai.google.dev/docs)
- [Google Generative AI Node.js SDK](https://www.npmjs.com/package/@google/generative-ai)
- [Supabase Storage](https://supabase.com/docs/guides/storage)
