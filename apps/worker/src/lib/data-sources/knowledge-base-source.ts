import { createClient } from '@supabase/supabase-js'
import { DataSource, DataChunk, QueryContext } from './base-data-source'
import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

/**
 * Knowledge Base Data Source (Future-Ready)
 *
 * This data source queries general parenting knowledge articles.
 * Currently disabled by feature flag until knowledge base is populated.
 *
 * Future capabilities:
 * - Semantic search across parenting articles
 * - Medical guidelines (NHS, WHO, AAP)
 * - Developmental milestone references
 * - Sleep training methods
 * - Nutrition guidelines
 * - Behavioral advice
 *
 * To activate:
 * 1. Populate knowledge_base_articles table
 * 2. Set feature_knowledge_base_enabled = true
 * 3. This source automatically activates in DataSourceManager
 */
export class KnowledgeBaseSource extends DataSource {
  name = 'knowledge_base'
  private supabase: any

  constructor() {
    super()
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }

  /**
   * Check if knowledge base feature is enabled
   */
  async isEnabled(): Promise<boolean> {
    try {
      const { data } = await this.supabase
        .from('system_config')
        .select('value')
        .eq('key', 'feature_knowledge_base_enabled')
        .single()

      return data?.value === 'true'
    } catch (error) {
      logger.warn({ error }, 'Failed to check knowledge base feature flag')
      return false
    }
  }

  /**
   * Knowledge base is relevant for general knowledge and advice-seeking questions
   */
  isRelevant(context: QueryContext): boolean {
    return (
      context.requiresExpertKnowledge === true ||
      context.intent === 'general_knowledge' ||
      context.intent === 'advice_seeking'
    )
  }

  /**
   * Query knowledge base articles
   * Currently returns empty array until feature is enabled and KB is populated
   */
  async query(context: QueryContext): Promise<DataChunk[]> {
    // Check feature flag
    const enabled = await this.isEnabled()
    if (!enabled) {
      logger.debug('Knowledge base feature disabled, skipping query')
      return []
    }

    try {
      // Build query based on domain and keywords
      let query = this.supabase
        .from('knowledge_base_articles')
        .select('*')
        .eq('is_active', true)
        .order('credibility_score', { ascending: false })
        .limit(10)

      // Filter by category if domain is specified
      if (context.domain) {
        query = query.eq('category', context.domain)
      }

      const { data: articles, error } = await query

      if (error) {
        logger.error({ error }, 'Failed to query knowledge base')
        return []
      }

      if (!articles || articles.length === 0) {
        logger.info({ domain: context.domain }, 'No knowledge base articles found')
        return []
      }

      // Convert articles to data chunks
      const chunks: DataChunk[] = articles.map(article => {
        const relevanceScore = this.calculateArticleRelevance(article, context)

        return {
          content: article.content,
          source_type: 'knowledge_article' as const,
          source_id: article.id,
          relevance_score: relevanceScore,
          metadata: {
            category: article.category,
            topic: article.topic,
            source_url: article.source_url,
            credibility_score: article.credibility_score
          }
        }
      })
        .filter(chunk => chunk.relevance_score > 0.3) // Higher threshold for KB articles
        .sort((a, b) => b.relevance_score - a.relevance_score)
        .slice(0, 5) // Limit to top 5 most relevant articles

      logger.info({
        domain: context.domain,
        totalArticles: articles.length,
        relevantChunks: chunks.length
      }, 'Queried knowledge base')

      return chunks
    } catch (err) {
      logger.error({ error: err }, 'Error querying knowledge base')
      return []
    }
  }

  /**
   * Calculate relevance score for a knowledge base article
   */
  private calculateArticleRelevance(article: any, context: QueryContext): number {
    let score = 0.3 // Base score for KB articles

    const question = context.question.toLowerCase()
    const articleContent = article.content.toLowerCase()
    const articleTopic = article.topic.toLowerCase()

    // Topic match (0.0 - 0.3)
    if (question.includes(articleTopic) || articleTopic.includes(question.split(' ').slice(0, 3).join(' '))) {
      score += 0.3
    }

    // Category match (0.0 - 0.2)
    if (context.domain && article.category === context.domain) {
      score += 0.2
    }

    // Credibility boost (0.0 - 0.2)
    score += article.credibility_score * 0.2

    // Content relevance (0.0 - 0.3)
    // Simple keyword matching - can be upgraded to semantic search later
    const questionWords = question.split(' ').filter(w => w.length > 3)
    const matchedWords = questionWords.filter(word => articleContent.includes(word))
    if (questionWords.length > 0) {
      score += (matchedWords.length / questionWords.length) * 0.3
    }

    return Math.min(score, 1.0)
  }
}
