import { NextRequest, NextResponse } from 'next/server'

export async function GET(_request: NextRequest) {
  try {
    // Create VCF (vCard) content for Argus contact
    const vcfContent = `BEGIN:VCARD
VERSION:3.0
FN:Argus
ORG:Argus
TEL;TYPE=CELL:+44 7353 797314
NOTE:Text your project's moments and milestones to this number. Every message gets timestamped and added to your family timeline.
URL:https://pocketpoppins.com
END:VCARD`

    // Return the VCF file with proper headers
    return new NextResponse(vcfContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/vcard',
        'Content-Disposition': 'attachment; filename="Argus.vcf"',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    })
  } catch (error) {
    console.error('Error generating VCF:', error)
    return NextResponse.json(
      { error: 'Failed to generate contact file' },
      { status: 500 }
    )
  }
}