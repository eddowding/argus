import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'

// GET /api/cms/pages - List all pages (admin) or get specific page
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const slug = searchParams.get('slug')
  const version = searchParams.get('version')

  try {
    // Use service role client to bypass RLS for reading
    const supabase = await createServiceRoleClient()

    if (slug) {
      // Get specific page
      let query = supabase
        .from('cms_pages')
        .select('*')
        .eq('slug', slug)

      if (version) {
        query = query.eq('version', parseInt(version))
      } else {
        // Get latest version
        query = query.order('version', { ascending: false }).limit(1)
      }

      const { data, error } = await query.single()

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 404 })
      }

      return NextResponse.json(data)
    } else {
      // List all pages with their latest versions
      const { data, error } = await supabase
        .from('cms_pages')
        .select('*')
        .order('slug')
        .order('version', { ascending: false })

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // Group by slug and get only latest version of each
      const latestPages = data.reduce((acc: any[], page: any) => {
        if (!acc.find(p => p.slug === page.slug)) {
          acc.push(page)
        }
        return acc
      }, [])

      return NextResponse.json(latestPages)
    }
  } catch (error) {
    console.error('Error fetching CMS pages:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/cms/pages - Create new page version
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Check authentication
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { slug, title, content } = body

    if (!slug || !title || !content) {
      return NextResponse.json(
        { error: 'Missing required fields: slug, title, content' },
        { status: 400 }
      )
    }

    // Get the latest version for this slug
    const { data: latestPage } = await supabase
      .from('cms_pages')
      .select('version')
      .eq('slug', slug)
      .order('version', { ascending: false })
      .limit(1)
      .single()

    const nextVersion = latestPage ? latestPage.version + 1 : 1

    // Insert new version
    const { data, error } = await supabase
      .from('cms_pages')
      .insert({
        slug,
        title,
        content,
        version: nextVersion,
        created_by: user.id
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating CMS page:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Error creating CMS page:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
