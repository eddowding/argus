-- Enable pgvector extension for semantic search
CREATE EXTENSION IF NOT EXISTS vector;

-- Add embedding column to messages table
-- Using 768 dimensions for Gemini text-embedding-004 model
ALTER TABLE messages
ADD COLUMN IF NOT EXISTS embedding vector(768);

-- Create index for fast vector similarity search
-- Using ivfflat index with cosine distance
CREATE INDEX IF NOT EXISTS messages_embedding_idx
ON messages USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Add index on family_account_id for combined queries
CREATE INDEX IF NOT EXISTS idx_messages_family_embedding
ON messages(family_account_id) WHERE embedding IS NOT NULL;

-- Function to match messages by semantic similarity
CREATE OR REPLACE FUNCTION match_messages(
  query_embedding vector(768),
  p_family_account_id uuid,
  p_match_threshold float DEFAULT 0.5,
  p_match_count int DEFAULT 50,
  p_current_message_id text DEFAULT NULL
)
RETURNS TABLE (
  id text,
  content text,
  msg_timestamp timestamptz,
  sender text,
  message_type text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.content,
    m.timestamp,
    m.sender,
    m.message_type,
    1 - (m.embedding <=> query_embedding) as similarity
  FROM messages m
  WHERE m.family_account_id = p_family_account_id
    AND m.embedding IS NOT NULL
    AND m.is_ai_response = false
    AND m.content IS NOT NULL
    AND (p_current_message_id IS NULL OR m.id != p_current_message_id)
    AND 1 - (m.embedding <=> query_embedding) > p_match_threshold
  ORDER BY m.embedding <=> query_embedding
  LIMIT p_match_count;
END;
$$;

-- Add comment for documentation
COMMENT ON COLUMN messages.embedding IS 'Vector embedding (768-dim) from Gemini text-embedding-004 for semantic search';
COMMENT ON FUNCTION match_messages IS 'Find messages semantically similar to query using cosine similarity';

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION match_messages TO authenticated;
GRANT EXECUTE ON FUNCTION match_messages TO service_role;
