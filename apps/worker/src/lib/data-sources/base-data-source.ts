/**
 * Base Data Source Architecture for Question Answering System
 *
 * This modular architecture allows easy expansion of data sources for answering questions.
 * Current sources: Family messages
 * Future sources: Knowledge base articles, medical guidelines, developmental milestones, etc.
 *
 * Key Design Principles:
 * 1. Each data source is independent and can be enabled/disabled via feature flags
 * 2. Data sources determine their own relevance to a query
 * 3. All data is returned with relevance scores for ranking
 * 4. Easy to add new sources without modifying existing code
 */

/**
 * A chunk of data retrieved from a source
 */
export interface DataChunk {
  /** The actual content (message text, article text, etc.) */
  content: string;

  /** Type of source this came from */
  source_type: 'family_message' | 'knowledge_article' | 'project_profile';

  /** ID of the source entity (message id, article id, etc.) */
  source_id: string;

  /** How relevant this chunk is to the query (0.0-1.0) */
  relevance_score: number;

  /** Additional metadata specific to the source type */
  metadata?: {
    timestamp?: string;
    sender?: string;
    category?: string;
    tags?: string[];
    [key: string]: any;
  };
}

/**
 * Context provided when querying data sources
 */
export interface QueryContext {
  /** The question being asked */
  question: string;

  /** Family account ID for data isolation */
  teamAccountId: string;

  /** Optional project ID if question is about a specific project */
  projectId?: string;

  /** Current message ID to exclude from results (prevents question from appearing in its own context) */
  currentMessageId?: string;

  /** Question intent from classifier */
  intent?: 'factual_recall' | 'general_knowledge' | 'advice_seeking' | 'comparison';

  /** Question domain from classifier */
  domain?: 'medical' | 'developmental' | 'behavioral' | 'nutrition' | 'sleep' | 'other';

  /** Whether the question requires personal family data */
  requiresPersonalData?: boolean;

  /** Whether the question requires expert knowledge */
  requiresExpertKnowledge?: boolean;
}

/**
 * Abstract base class for all data sources
 */
export abstract class DataSource {
  /** Human-readable name of this data source */
  abstract name: string;

  /**
   * Query this data source for relevant information
   * @param context - The query context including question and family info
   * @returns Array of data chunks with relevance scores
   */
  abstract query(context: QueryContext): Promise<DataChunk[]>;

  /**
   * Determine if this data source is relevant for the given query
   * @param context - The query context
   * @returns true if this source should be queried
   */
  abstract isRelevant(context: QueryContext): boolean;

  /**
   * Check if this data source is enabled via feature flags
   * Override in subclasses that have feature flags
   */
  async isEnabled(): Promise<boolean> {
    return true;
  }
}
