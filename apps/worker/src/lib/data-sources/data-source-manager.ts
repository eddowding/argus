import { DataSource, DataChunk, QueryContext } from './base-data-source'
import { FamilyMessagesSource } from './family-messages-source'
import { KnowledgeBaseSource } from './knowledge-base-source'
import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

/**
 * Data Source Manager
 *
 * Orchestrates querying multiple data sources for answering questions.
 * This centralized manager makes it trivial to add new data sources in the future.
 *
 * Current sources:
 * - Family Messages (personal history)
 * - Knowledge Base (general parenting knowledge - future)
 *
 * Future sources can be added here:
 * - Medical Guidelines (NHS, WHO, AAP)
 * - Developmental Milestones Database
 * - Sleep Training Methods
 * - Nutrition Guidelines
 * - Community Q&A (moderated)
 */
export class DataSourceManager {
  private sources: DataSource[]

  constructor() {
    // Register all available data sources
    this.sources = [
      new FamilyMessagesSource(),
      new KnowledgeBaseSource(), // Controlled by feature flag
      // Future: Add more sources here
      // new MedicalGuidelinesSource(),
      // new DevelopmentalMilestonesSource(),
      // new SleepTrainingSource(),
    ]

    logger.info(`Initialized DataSourceManager with ${this.sources.length} sources`)
  }

  /**
   * Query all relevant data sources
   * Returns a map of source name -> data chunks
   */
  async queryAll(context: QueryContext): Promise<Map<string, DataChunk[]>> {
    const results = new Map<string, DataChunk[]>()
    const activeSourceNames: string[] = []

    // Query each source in parallel
    const promises = this.sources.map(async (source) => {
      try {
        // Check if source is enabled
        const isEnabled = await source.isEnabled()
        if (!isEnabled) {
          logger.debug({ source: source.name }, 'Data source disabled, skipping')
          return
        }

        // Check if source is relevant for this query
        if (!source.isRelevant(context)) {
          logger.debug({ source: source.name }, 'Data source not relevant, skipping')
          return
        }

        // Query the source
        activeSourceNames.push(source.name)
        const chunks = await source.query(context)
        results.set(source.name, chunks)

        logger.info({
          source: source.name,
          chunksRetrieved: chunks.length,
          avgRelevance: chunks.length > 0
            ? chunks.reduce((sum, c) => sum + c.relevance_score, 0) / chunks.length
            : 0
        }, 'Data source queried successfully')
      } catch (error) {
        logger.error({
          source: source.name,
          error: error instanceof Error ? error.message : String(error)
        }, 'Failed to query data source')
        // Don't throw - continue with other sources
      }
    })

    await Promise.all(promises)

    logger.info({
      totalSources: this.sources.length,
      activeSources: activeSourceNames,
      totalChunks: Array.from(results.values()).reduce((sum, chunks) => sum + chunks.length, 0)
    }, 'DataSourceManager query complete')

    return results
  }

  /**
   * Get a ranked list of all chunks across all sources
   * Useful for seeing the "top N" most relevant pieces of information
   */
  async queryRanked(context: QueryContext, limit: number = 10): Promise<DataChunk[]> {
    const allSources = await this.queryAll(context)

    // Flatten all chunks and sort by relevance
    const allChunks: DataChunk[] = []
    for (const chunks of allSources.values()) {
      allChunks.push(...chunks)
    }

    return allChunks
      .sort((a, b) => b.relevance_score - a.relevance_score)
      .slice(0, limit)
  }

  /**
   * Get list of all registered data sources
   */
  getRegisteredSources(): string[] {
    return this.sources.map(s => s.name)
  }
}
