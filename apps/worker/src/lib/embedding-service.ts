import { GoogleGenerativeAI } from '@google/generative-ai'
import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

/**
 * Embedding Service
 *
 * Generates vector embeddings for text using Gemini's text-embedding-004 model.
 * Free tier with 768 dimensions, optimized for semantic search.
 */
export class EmbeddingService {
  private genAI: GoogleGenerativeAI
  private model: any
  private modelName = 'text-embedding-004'
  private dimensionality = 768

  constructor(apiKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey)
    this.model = this.genAI.getGenerativeModel({ model: this.modelName })
  }

  /**
   * Generate embedding for a single text
   */
  async generateEmbedding(text: string): Promise<number[] | null> {
    try {
      if (!text || text.trim().length === 0) {
        logger.warn('Attempted to generate embedding for empty text')
        return null
      }

      // Truncate if text is too long (Gemini has limits)
      const maxLength = 10000
      const truncatedText = text.length > maxLength
        ? text.substring(0, maxLength) + '...'
        : text

      const result = await this.model.embedContent(truncatedText)
      const embedding = result.embedding.values

      if (!embedding || embedding.length !== this.dimensionality) {
        logger.error({
          expectedDim: this.dimensionality,
          actualDim: embedding?.length
        }, 'Embedding dimension mismatch')
        return null
      }

      return embedding
    } catch (error: any) {
      logger.error({
        error: error.message,
        textLength: text.length
      }, 'Failed to generate embedding')
      return null
    }
  }

  /**
   * Generate embeddings for multiple texts in batch
   * Returns array with null for failed embeddings
   */
  async generateEmbeddings(texts: string[]): Promise<(number[] | null)[]> {
    const embeddings: (number[] | null)[] = []

    for (const text of texts) {
      const embedding = await this.generateEmbedding(text)
      embeddings.push(embedding)

      // Small delay to respect rate limits
      await new Promise(resolve => setTimeout(resolve, 50))
    }

    return embeddings
  }

  /**
   * Get embedding dimensionality
   */
  getDimensionality(): number {
    return this.dimensionality
  }

  /**
   * Get model name
   */
  getModelName(): string {
    return this.modelName
  }
}
