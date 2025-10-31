import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { ArgusHomepage } from '@/components/parentlog-homepage'

export default async function HomePage({
  searchParams,
}: {
  searchParams: { deleted?: string }
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    redirect('/dashboard')
  }

  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      {/* Account Deleted Success Message */}
      {searchParams.deleted && (
        <div className="bg-green-50 border-l-4 border-green-400 p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-700">
                Your account has been successfully deleted. All data has been permanently removed.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Header - Tennis Academy Style: Sleek with pill-shaped CTA */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl">
        <nav className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden">
                <Image
                  src="/images/pocketpoppins_logo.png"
                  alt="Argus"
                  width={40}
                  height={40}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-xl font-bold text-parentlog-dark">Argus</span>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-8">
              <Link href="#features" className="text-sm font-medium text-parentlog-dark hover:opacity-70 transition-opacity no-underline">
                Features
              </Link>
              <Link href="#how-it-works" className="text-sm font-medium text-parentlog-dark hover:opacity-70 transition-opacity no-underline">
                How It Works
              </Link>
              <Link href="#testimonials" className="text-sm font-medium text-parentlog-dark hover:opacity-70 transition-opacity no-underline">
                Testimonials
              </Link>
            </div>

            {/* Right side actions */}
            <div className="flex items-center gap-4">
              <Link href="/login" className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium text-parentlog-dark hover:bg-gray-100 transition-colors no-underline">
                Sign In
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
              <Link href="/signup" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold bg-parentlog-dark text-white hover:opacity-90 transition-opacity no-underline">
                Get Started
              </Link>
              {/* Mobile menu button */}
              <button className="md:hidden p-2 rounded-full hover:bg-gray-100">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>
          </div>
        </nav>
      </header>

      {/* Argus Homepage Content */}
      <ArgusHomepage />

      {/* FAQ Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-4xl sm:text-5xl font-bold text-center text-parentlog-dark mb-16">
            Frequently Asked Questions
          </h2>
          <div className="space-y-8">
            {/* FAQ 1 */}
            <div className="border-b border-gray-200 pb-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">
                Is my data private?
              </h3>
              <p className="text-lg text-gray-700 leading-relaxed">
                Absolutely. All conversations are encrypted, and we never share your family&apos;s information. You can export or delete your data anytime.
              </p>
            </div>

            {/* FAQ 2 */}
            <div className="border-b border-gray-200 pb-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">
                How does it work via WhatsApp?
              </h3>
              <p className="text-lg text-gray-700 leading-relaxed">
                Just send messages to Argus like you&apos;d text a friend. Voice notes, photos, quick texts—all work seamlessly. No app download required.
              </p>
            </div>

            {/* FAQ 3 */}
            <div className="border-b border-gray-200 pb-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">
                What if I have multiple projectren?
              </h3>
              <p className="text-lg text-gray-700 leading-relaxed">
                Perfect! Argus tracks each project individually and remembers their unique patterns, challenges, and what works for each of them.
              </p>
            </div>

            {/* FAQ 4 */}
            <div className="pb-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">
                What kind of help can I get?
              </h3>
              <p className="text-lg text-gray-700 leading-relaxed">
                Activity ideas, tantrum strategies, bedtime routines, meal suggestions, developmental guidance, and answers to &ldquo;when did...&rdquo; questions. Practical parenting help that gets smarter over time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer - Brand Guide: Deep Forest background */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 bg-parentlog-forest text-white text-center">
        <div className="max-w-6xl mx-auto">
          <p className="text-base opacity-90">
            © 2025 Argus. Mary Poppins in your pocket.
          </p>
        </div>
      </footer>
    </div>
  )
}