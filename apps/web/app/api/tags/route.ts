import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

/**
 * GET /api/tags
 *
 * Returns all active tags with their category information including colors.
 * Used by the UI to render color-coded tags.
 */
export async function GET() {
  try {
    const supabase = await createClient()

    // Get all tags with category information
    const { data: tags, error: tagsError } = await supabase
      .from('tags_with_categories')
      .select('*')
      .order('category_order, tag_name')

    if (tagsError) {
      console.error('Error fetching tags:', tagsError)
      return NextResponse.json(
        { error: 'Failed to fetch tags' },
        { status: 500 }
      )
    }

    // Get unique categories for filtering
    const { data: categories, error: categoriesError } = await supabase
      .from('tag_categories')
      .select('category_key, display_name, color_hex, icon, display_order')
      .order('display_order')

    if (categoriesError) {
      console.error('Error fetching categories:', categoriesError)
      return NextResponse.json(
        { error: 'Failed to fetch categories' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      tags: tags || [],
      categories: categories || []
    })
  } catch (error) {
    console.error('Unexpected error in /api/tags:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/tags
 *
 * Add a new tag to an existing category.
 * Admin only - requires authentication.
 *
 * Body: {
 *   tag_name: string
 *   description: string
 *   category_key: string
 *   examples: string[]
 * }
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Check authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { tag_name, description, category_key, examples } = body

    // Validate input
    if (!tag_name || !description || !category_key) {
      return NextResponse.json(
        { error: 'Missing required fields: tag_name, description, category_key' },
        { status: 400 }
      )
    }

    // Get category ID from category_key
    const { data: category, error: categoryError } = await supabase
      .from('tag_categories')
      .select('id')
      .eq('category_key', category_key)
      .single()

    if (categoryError || !category) {
      return NextResponse.json(
        { error: `Invalid category_key: ${category_key}` },
        { status: 400 }
      )
    }

    // Insert new tag
    const { data: newTag, error: insertError } = await supabase
      .from('message_tags')
      .insert({
        tag_name,
        description,
        category_id: category.id,
        examples: examples || [],
        is_active: true
      })
      .select()
      .single()

    if (insertError) {
      console.error('Error inserting tag:', insertError)
      return NextResponse.json(
        { error: 'Failed to create tag' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      message: 'Tag created successfully',
      tag: newTag
    })
  } catch (error) {
    console.error('Unexpected error in POST /api/tags:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
