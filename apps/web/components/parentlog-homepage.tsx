'use client'

import Link from 'next/link'

export function ArgusHomepage() {
  return (
    <>
      {/* HERO OPTION A - Tennis Academy Style: Background Image with Overlay */}
      <section className="relative min-h-[95vh] flex items-center px-4 sm:px-6 lg:px-8 overflow-hidden" style={{ paddingTop: '80px', paddingBottom: '80px' }}>
        {/* Background Image with Overlay */}
        <div
          className="absolute inset-0 z-0"
          style={{
            backgroundImage: 'url(https://images.unsplash.com/photo-1476703993599-0035a21b17a9?q=80&w=2340&auto=format&fit=crop)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/30"></div>
        </div>

        {/* Content */}
        <div className="relative z-10 max-w-7xl mx-auto w-full">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left: Text Content */}
            <div className="text-white">
              <p className="text-sm font-semibold tracking-wider uppercase mb-4 opacity-90">
                Mary Poppins in Your Pocket
              </p>
              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-8 leading-[1.1]" style={{ letterSpacing: '-0.03em' }}>
                Your Family's Parenting Copilot
              </h1>
              <p className="text-xl sm:text-2xl mb-6 opacity-95 max-w-xl" style={{ lineHeight: '1.6' }}>
                Text for instant help with tantrums, activities, routines, and every parenting challenge. Gets smarter with every conversation because it remembers YOUR family.
              </p>
              <p className="text-sm font-medium mb-10 opacity-90 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full inline-block">
                Practical help that learns what works for your project
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Link href="/signup" className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-full text-lg font-semibold bg-lime-400 text-black hover:bg-lime-300 transition-all no-underline shadow-xl">
                  Start Your Free Month
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </Link>
                <Link href="#how-it-works" className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full text-lg font-semibold bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 transition-all no-underline border border-white/30">
                  Learn More
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </Link>
              </div>
              <p className="text-sm mt-6 opacity-75 max-w-xl">
                Works via WhatsApp - Just text like you would a friend
              </p>
            </div>

            {/* Right: WhatsApp-style Message Feed */}
            <div className="hidden lg:block relative h-[500px] overflow-hidden">
              {/* Scrolling Messages Container - WhatsApp style with faster animation */}
              <div className="message-scroll-container space-y-3 px-4">
                {/* Parent message - right aligned, green bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[75%] bg-[#DCF8C6] rounded-2xl rounded-tr-sm p-4 shadow-md">
                    <p className="text-gray-900 text-base">Kids are bored and fighting. Need activity ideas NOW 😫</p>
                    <span className="text-xs text-gray-600 mt-1 block text-right">17:45</span>
                  </div>
                </div>

                {/* Argus response - left aligned, white bubble */}
                <div className="flex justify-start">
                  <div className="max-w-[80%] bg-white rounded-2xl rounded-tl-sm p-4 shadow-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-bold text-green-700">Argus</span>
                    </div>
                    <p className="text-gray-900 text-base mb-3">Perfect timing! I remember Emma (age 4) and Jake (age 6) both loved the indoor treasure hunt last month. Here&apos;s a quick version:</p>
                    <div className="bg-green-50 rounded-xl p-3 space-y-1.5 mb-2">
                      <p className="text-sm text-gray-800">🗺️ <strong>Treasure Hunt:</strong> Hide 5 items</p>
                      <p className="text-sm text-gray-800">🎨 <strong>Craft Station:</strong> Paper, markers</p>
                      <p className="text-sm text-gray-800">🏰 <strong>Fort Building:</strong> Cushions + blankets</p>
                    </div>
                    <p className="text-xs text-gray-600">💡 Kept them busy 45min last time!</p>
                    <span className="text-xs text-gray-500 mt-1 block">17:45</span>
                  </div>
                </div>

                {/* Parent reply - right aligned */}
                <div className="flex justify-end">
                  <div className="max-w-[65%] bg-[#DCF8C6] rounded-2xl rounded-tr-sm p-4 shadow-md">
                    <p className="text-gray-900 text-base">Perfect! Starting the treasure hunt now 🎉</p>
                    <span className="text-xs text-gray-600 mt-1 block text-right">17:46</span>
                  </div>
                </div>

                {/* Parent log - right aligned */}
                <div className="flex justify-end">
                  <div className="max-w-[70%] bg-[#DCF8C6] rounded-2xl rounded-tr-sm p-4 shadow-md">
                    <p className="text-gray-900 text-base">Scored 2 goals at soccer practice today! ⚽</p>
                    <span className="text-xs text-gray-600 mt-1 block text-right">18:15</span>
                  </div>
                </div>

                {/* Parent question - right aligned */}
                <div className="flex justify-end">
                  <div className="max-w-[60%] bg-[#DCF8C6] rounded-2xl rounded-tr-sm p-4 shadow-md">
                    <p className="text-gray-900 text-base">When did she last have a cold?</p>
                    <span className="text-xs text-gray-600 mt-1 block text-right">19:02</span>
                  </div>
                </div>

                {/* Argus memory reply - left aligned */}
                <div className="flex justify-start">
                  <div className="max-w-[75%] bg-white rounded-2xl rounded-tl-sm p-4 shadow-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-bold text-green-700">Argus</span>
                    </div>
                    <p className="text-gray-900 text-base mb-2">Three weeks ago (January 15th). She had a runny nose and slight fever. Lasted 4 days.</p>
                    <div className="bg-gray-50 rounded-lg p-2 text-sm text-gray-700 space-y-0.5">
                      <p>• Jan 15: Runny nose started</p>
                      <p>• Jan 16: Fever 99.2°F, gave Tylenol</p>
                      <p>• Jan 18: Much better</p>
                    </div>
                    <span className="text-xs text-gray-500 mt-1 block">19:02</span>
                  </div>
                </div>

                {/* Parent reaction - right aligned */}
                <div className="flex justify-end">
                  <div className="max-w-[50%] bg-[#DCF8C6] rounded-2xl rounded-tr-sm p-4 shadow-md">
                    <p className="text-gray-900 text-base">Thanks! That&apos;s exactly what I needed 🙏</p>
                    <span className="text-xs text-gray-600 mt-1 block text-right">19:03</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Feature Strip */}
        <div className="absolute bottom-0 left-0 right-0 z-10 border-t border-white/10 bg-black/20 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-white/90 text-center md:text-left">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-lime-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-sm font-medium">Auto-timestamped</span>
              </div>
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-lime-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <span className="text-sm font-medium">Multiple parents</span>
              </div>
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-lime-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span className="text-sm font-medium">Instant search</span>
              </div>
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-lime-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <span className="text-sm font-medium">Private & secure</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Argus vs ChatGPT - Comparison Table */}
      <section className="px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-green-50 to-emerald-50" style={{ paddingTop: '120px', paddingBottom: '120px' }}>
        <div className="max-w-6xl mx-auto">
          <div className="mb-16 text-center">
            <p className="text-sm font-semibold tracking-wider uppercase text-green-700 mb-4">
              WHY POCKETPOPPINS
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-gray-900 mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              Built for Parents,
              <br />
              Not Just AI
            </h2>
            <p className="text-xl text-gray-700 max-w-3xl mx-auto">
              ChatGPT is powerful, but it wasn&apos;t designed for parenting. Here&apos;s why Argus is different.
            </p>
          </div>

          {/* Comparison Table */}
          <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border-2 border-green-200">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gradient-to-r from-green-100 to-emerald-100">
                    <th className="px-6 py-5 text-left text-lg font-bold text-gray-900">Feature</th>
                    <th className="px-6 py-5 text-center text-lg font-bold text-gray-700">ChatGPT</th>
                    <th className="px-6 py-5 text-center text-lg font-bold text-green-900 bg-green-200">Argus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  <tr className="hover:bg-green-50/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-gray-900">Remembers your family</td>
                    <td className="px-6 py-5 text-center">
                      <span className="text-3xl">❌</span>
                      <p className="text-xs text-gray-500 mt-1">Forgets between chats</p>
                    </td>
                    <td className="px-6 py-5 text-center bg-green-50/50">
                      <span className="text-3xl">✅</span>
                      <p className="text-xs text-green-700 mt-1 font-medium">Remembers forever</p>
                    </td>
                  </tr>
                  <tr className="hover:bg-green-50/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-gray-900">Built-in GDPR compliance</td>
                    <td className="px-6 py-5 text-center">
                      <span className="text-3xl">❌</span>
                      <p className="text-xs text-gray-500 mt-1">Generic privacy</p>
                    </td>
                    <td className="px-6 py-5 text-center bg-green-50/50">
                      <span className="text-3xl">✅</span>
                      <p className="text-xs text-green-700 mt-1 font-medium">EU-compliant</p>
                    </td>
                  </tr>
                  <tr className="hover:bg-green-50/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-gray-900">Child data protection</td>
                    <td className="px-6 py-5 text-center">
                      <span className="text-3xl">⚠️</span>
                      <p className="text-xs text-gray-500 mt-1">Trains on your data</p>
                    </td>
                    <td className="px-6 py-5 text-center bg-green-50/50">
                      <span className="text-3xl">✅</span>
                      <p className="text-xs text-green-700 mt-1 font-medium">COPPA compliant</p>
                    </td>
                  </tr>
                  <tr className="hover:bg-green-50/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-gray-900">Shared family access</td>
                    <td className="px-6 py-5 text-center">
                      <span className="text-3xl">❌</span>
                      <p className="text-xs text-gray-500 mt-1">Single user only</p>
                    </td>
                    <td className="px-6 py-5 text-center bg-green-50/50">
                      <span className="text-3xl">✅</span>
                      <p className="text-xs text-green-700 mt-1 font-medium">Unlimited caregivers</p>
                    </td>
                  </tr>
                  <tr className="hover:bg-green-50/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-gray-900">Zero learning curve</td>
                    <td className="px-6 py-5 text-center">
                      <span className="text-3xl">❌</span>
                      <p className="text-xs text-gray-500 mt-1">Separate app to learn</p>
                    </td>
                    <td className="px-6 py-5 text-center bg-green-50/50">
                      <span className="text-3xl">✅</span>
                      <p className="text-xs text-green-700 mt-1 font-medium">WhatsApp native</p>
                    </td>
                  </tr>
                  <tr className="hover:bg-green-50/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-gray-900">Permanent memory</td>
                    <td className="px-6 py-5 text-center">
                      <span className="text-3xl">❌</span>
                      <p className="text-xs text-gray-500 mt-1">Context limits</p>
                    </td>
                    <td className="px-6 py-5 text-center bg-green-50/50">
                      <span className="text-3xl">✅</span>
                      <p className="text-xs text-green-700 mt-1 font-medium">Infinite timeline</p>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-12 text-center">
            <div className="inline-block bg-green-100 rounded-2xl px-8 py-6 border-2 border-green-300">
              <p className="text-lg font-semibold text-gray-900 mb-2">
                The bottom line?
              </p>
              <p className="text-base text-gray-700">
                ChatGPT is a general assistant. Argus is your family&apos;s parenting copilot.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING SECTION - From Variant C */}
      <section id="pricing" className="px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-green-50 to-white" style={{ paddingTop: '120px', paddingBottom: '120px' }}>
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <div className="mb-16 text-center">
            <p className="text-sm font-semibold tracking-wider uppercase text-green-600 mb-4">
              SIMPLE, TRANSPARENT PRICING
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-gray-900 mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              Simple, Transparent
              <br />
              Pricing
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Start free, upgrade anytime. No hidden fees, no surprise charges.
            </p>
          </div>

          {/* Pricing Cards */}
          <div className="grid md:grid-cols-3 gap-8 mb-16">
            {/* Free Tier */}
            <div className="rounded-3xl bg-white border-2 border-gray-200 p-8 hover:shadow-lg transition-all">
              <div className="mb-6">
                <h3 className="text-2xl font-bold text-gray-900 mb-2">Free</h3>
                <div className="flex items-baseline gap-2 mb-4">
                  <span className="text-5xl font-bold text-gray-900">£0</span>
                  <span className="text-gray-600">/month</span>
                </div>
                <p className="text-gray-600">Forever free, no credit card</p>
              </div>

              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-700"><strong>15 messages/month</strong></span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-700">1 caregiver</span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-700">Basic search (30 days)</span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-700">1 photo reading/week</span>
                </div>
              </div>

              <Link href="/signup" className="block w-full text-center px-6 py-3 rounded-full text-base font-semibold bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors no-underline">
                Start Free
              </Link>
            </div>

            {/* Intro Offer - HIGHLIGHTED */}
            <div className="rounded-3xl bg-gradient-to-br from-lime-400 to-green-400 p-8 relative border-4 border-lime-500 shadow-2xl transform md:scale-105">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                <span className="bg-green-900 text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg">
                  MOST POPULAR
                </span>
              </div>

              <div className="mb-6 mt-4">
                <h3 className="text-2xl font-bold text-gray-900 mb-2">Intro Offer</h3>
                <div className="flex items-baseline gap-2 mb-2">
                  <span className="text-5xl font-bold text-gray-900">£60</span>
                  <span className="text-gray-900">/first year</span>
                </div>
                <p className="text-gray-900 font-semibold mb-2">That&apos;s just £5/month!</p>
                <p className="text-sm text-gray-800">Then £10/month or £100/year</p>
              </div>

              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-gray-900 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-900 font-semibold"><strong>UNLIMITED messages</strong></span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-gray-900 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-900 font-semibold"><strong>UNLIMITED caregivers</strong><br /><span className="text-sm text-gray-800">(Both parents, grandparents, nannies...)</span></span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-gray-900 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-900 font-semibold">Permanent memory (forever)</span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-gray-900 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-900 font-semibold">Unlimited photo reading</span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-gray-900 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-900 font-semibold">All features included</span>
                </div>
              </div>

              <Link href="/signup" className="block w-full text-center px-6 py-4 rounded-full text-lg font-bold bg-gray-900 text-white hover:bg-gray-800 transition-colors no-underline shadow-xl">
                Start Your First Year
              </Link>

              <p className="text-center text-sm text-gray-800 mt-4 font-medium">
                30-day money-back guarantee
              </p>
            </div>

            {/* Standard (After Year 1) */}
            <div className="rounded-3xl bg-white border-2 border-green-300 p-8 hover:shadow-lg transition-all">
              <div className="mb-6">
                <h3 className="text-2xl font-bold text-gray-900 mb-2">Standard</h3>
                <div className="flex items-baseline gap-2 mb-2">
                  <span className="text-5xl font-bold text-gray-900">£10</span>
                  <span className="text-gray-600">/month</span>
                </div>
                <p className="text-gray-600">or £100/year after intro</p>
              </div>

              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-700">All Intro features continue</span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-700">UNLIMITED everything</span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-gray-700">Lock in intro rate now</span>
                </div>
              </div>

              <div className="bg-green-50 rounded-2xl p-4 mb-6 border border-green-200">
                <p className="text-sm text-green-900 font-semibold text-center">
                  Start now, save £60 in your first year
                </p>
              </div>

              <Link href="/signup" className="block w-full text-center px-6 py-3 rounded-full text-base font-semibold bg-green-600 text-white hover:bg-green-700 transition-colors no-underline">
                Get Started
              </Link>
            </div>
          </div>

          {/* Value Comparison Callout */}
          <div className="bg-gradient-to-br from-lime-50 to-green-50 rounded-3xl p-8 lg:p-12 border-2 border-lime-200 mb-12">
            <div className="text-center mb-8">
              <h3 className="text-3xl font-bold text-gray-900 mb-4">Compare the Value</h3>
              <p className="text-lg text-gray-700">10x more features, half the cost of other parenting tools</p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="bg-white rounded-2xl p-6 border border-gray-200">
                <div className="text-4xl mb-3">🍼</div>
                <h4 className="font-bold text-lg text-gray-900 mb-2">Baby Apps</h4>
                <p className="text-gray-700 mb-2">£8-12/month</p>
                <p className="text-sm text-gray-600">Ages 0-2 only, limited features</p>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-gray-200">
                <div className="text-4xl mb-3">📸</div>
                <h4 className="font-bold text-lg text-gray-900 mb-2">Poppy.ai</h4>
                <p className="text-gray-700 mb-2">£10/month</p>
                <p className="text-sm text-gray-600">Photo reading only</p>
              </div>

              <div className="bg-gradient-to-br from-lime-400 to-green-400 rounded-2xl p-6 border-2 border-lime-500">
                <div className="text-4xl mb-3">✨</div>
                <h4 className="font-bold text-lg text-gray-900 mb-2">Argus</h4>
                <p className="text-gray-900 font-bold mb-2">£5/month (first year)</p>
                <p className="text-sm text-gray-800 font-semibold">All features, all ages, unlimited use</p>
              </div>
            </div>
          </div>

          {/* Money-Back Guarantee */}
          <div className="bg-green-900 text-white rounded-3xl p-8 lg:p-12 text-center">
            <div className="max-w-3xl mx-auto">
              <div className="inline-block bg-lime-400 text-gray-900 rounded-full px-6 py-2 mb-6">
                <span className="font-bold text-lg">30-Day Money-Back Guarantee</span>
              </div>
              <h3 className="text-3xl font-bold mb-4">Try Premium Free for 30 Days</h3>
              <p className="text-xl text-green-100 mb-8 leading-relaxed">
                If Argus doesn&apos;t make parenting easier, we&apos;ll refund you in full. No questions asked. No fine print.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <div className="flex items-center gap-2 text-green-100">
                  <svg className="w-6 h-6 text-lime-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Cancel anytime</span>
                </div>
                <div className="flex items-center gap-2 text-green-100">
                  <svg className="w-6 h-6 text-lime-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>No hidden fees</span>
                </div>
                <div className="flex items-center gap-2 text-green-100">
                  <svg className="w-6 h-6 text-lime-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Keep all your data</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works - Tennis Academy Style: Large Portrait Cards */}
      <section id="how-it-works" className="px-4 sm:px-6 lg:px-8 bg-white" style={{ paddingTop: '120px', paddingBottom: '120px' }}>
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <div className="mb-16">
            <p className="text-sm font-semibold tracking-wider uppercase text-parentlog-medium mb-4">
              HOW POCKETPOPPINS WORKS
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-parentlog-dark mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              How Argus
              <br />
              Actually Works
            </h2>
          </div>

          {/* Program-style Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {/* Card 1: Your Family - Lime Green */}
            <div className="group relative overflow-hidden rounded-3xl bg-lime-400 hover:shadow-2xl transition-all duration-300 p-8">
              {/* Badges */}
              <div className="flex items-center gap-3 mb-6">
                <span className="px-3 py-1.5 bg-black/10 backdrop-blur-sm rounded-full text-xs font-semibold text-black">
                  Step 1 • Your Family
                </span>
              </div>

              {/* Headline */}
              <h3 className="text-4xl lg:text-5xl font-bold text-black mb-4" style={{ letterSpacing: '-0.02em', lineHeight: '1.1' }}>
                Text About
                <br />
                Your Day
              </h3>

              {/* Description */}
              <p className="text-black/80 text-base mb-6 max-w-xs">
                &ldquo;Jake loved the park today&rdquo; or &ldquo;Tantrum at bedtime again.&rdquo; Argus remembers what works, what doesn&apos;t, and your project&apos;s patterns.
              </p>

              {/* Button */}
              <button className="inline-flex items-center gap-2 px-5 py-3 bg-black text-white rounded-full text-sm font-semibold hover:bg-black/90 transition-colors">
                Learn More
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            </div>

            {/* Card 2: Get Smart Help - Green */}
            <div className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-green-300 to-emerald-400 hover:shadow-2xl transition-all duration-300 p-8">
              {/* Badges */}
              <div className="flex items-center gap-3 mb-6">
                <span className="px-3 py-1.5 bg-white/40 backdrop-blur-sm rounded-full text-xs font-semibold text-green-900">
                  Step 2 • Get Help
                </span>
              </div>

              {/* Headline */}
              <h3 className="text-4xl lg:text-5xl font-bold text-green-900 mb-4" style={{ letterSpacing: '-0.02em', lineHeight: '1.1' }}>
                Ask for
                <br />
                Anything
              </h3>

              {/* Description */}
              <p className="text-green-900/80 text-base mb-6 max-w-xs">
                &ldquo;Need a rainy day activity&rdquo; or &ldquo;How do I handle tantrums?&rdquo; Get instant, practical advice that actually works for your family.
              </p>

              {/* Button */}
              <button className="inline-flex items-center gap-2 px-5 py-3 bg-green-900 text-white rounded-full text-sm font-semibold hover:bg-green-800 transition-colors">
                Learn More
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            </div>

            {/* Card 3: Gets Smarter - Dark Green */}
            <div className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-400 to-teal-500 hover:shadow-2xl transition-all duration-300 p-8">
              {/* Badges */}
              <div className="flex items-center gap-3 mb-6">
                <span className="px-3 py-1.5 bg-white/40 backdrop-blur-sm rounded-full text-xs font-semibold text-emerald-900">
                  Step 3 • Get Smarter
                </span>
              </div>

              {/* Headline */}
              <h3 className="text-4xl lg:text-5xl font-bold text-emerald-900 mb-4" style={{ letterSpacing: '-0.02em', lineHeight: '1.1' }}>
                It Learns &
                <br />
                Remembers
                </h3>

              {/* Description */}
              <p className="text-emerald-900/80 text-base mb-6 max-w-xs">
                Every conversation makes it smarter. &ldquo;I remember that worked last time...&rdquo; Advice gets better because it knows YOUR family.
              </p>

              {/* Button */}
              <button className="inline-flex items-center gap-2 px-5 py-3 bg-emerald-900 text-white rounded-full text-sm font-semibold hover:bg-emerald-800 transition-colors">
                Learn More
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Features - Icon Grid with Colored Backgrounds */}
      <section id="features" className="px-4 sm:px-6 lg:px-8" style={{ paddingTop: '120px', paddingBottom: '120px', background: 'linear-gradient(180deg, #F8F6F4 0%, #FFFFFF 100%)' }}>
        <div className="max-w-7xl mx-auto">
          <div className="mb-20">
            <p className="text-sm font-semibold tracking-wider uppercase text-parentlog-medium mb-4">
              EVERYTHING YOU NEED
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-parentlog-dark mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              Everything You Need
              <br />
              in One WhatsApp Chat
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Feature 1 - Lime gradient */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-lime-100 to-lime-200 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 mb-6 rounded-2xl bg-lime-400 flex items-center justify-center">
                <span className="text-3xl">🎨</span>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-lime-900" style={{ letterSpacing: '-0.02em' }}>Activity Ideas</h4>
              <p className="text-lime-900/80 text-base leading-relaxed">
                Rainy day rescue! Get age-appropriate activities, games, and crafts based on time and materials you have.
              </p>
            </div>

            {/* Feature 2 - Green gradient */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-green-100 to-green-200 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 mb-6 rounded-2xl bg-green-400 flex items-center justify-center">
                <span className="text-3xl">⚡</span>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-green-900" style={{ letterSpacing: '-0.02em' }}>Quick Fixes</h4>
              <p className="text-green-900/80 text-base leading-relaxed">
                Tantrum help, picky eating strategies, sleep troubles. Practical solutions when you&apos;re at your wit&apos;s end.
              </p>
            </div>

            {/* Feature 3 - Emerald gradient */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-emerald-100 to-emerald-200 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 mb-6 rounded-2xl bg-emerald-400 flex items-center justify-center">
                <span className="text-3xl">📅</span>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-emerald-900" style={{ letterSpacing: '-0.02em' }}>Routine Management</h4>
              <p className="text-emerald-900/80 text-base leading-relaxed">
                Morning, bedtime, and daily routines with visual timers. Make routines fun with a &ldquo;spoonful of sugar.&rdquo;
              </p>
            </div>

            {/* Feature 4 - Teal gradient */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-teal-100 to-teal-200 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 mb-6 rounded-2xl bg-teal-400 flex items-center justify-center">
                <span className="text-3xl">🌱</span>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-teal-900" style={{ letterSpacing: '-0.02em' }}>Development Tracking</h4>
              <p className="text-teal-900/80 text-base leading-relaxed">
                Gentle guidance on milestones and age-appropriate expectations. Less clinical, more &ldquo;what would Mary Poppins do?&rdquo;
              </p>
            </div>

            {/* Feature 5 - Enhanced Photo Reading - Special Highlight */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-lime-200 to-emerald-300 hover:shadow-xl transition-all duration-300 border-2 border-green-400">
              <div className="absolute top-4 right-4">
                <span className="px-3 py-1 bg-green-600 text-white text-xs font-bold rounded-full">PREMIUM FEATURE</span>
              </div>
              <div className="w-14 h-14 mb-6 rounded-2xl bg-green-500 flex items-center justify-center">
                <span className="text-3xl">📸</span>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-green-900" style={{ letterSpacing: '-0.02em' }}>Smart Photo Reading</h4>
              <div className="bg-green-800 text-white rounded-xl p-3 mb-3 text-sm font-semibold">
                Competitors charge £10/month for JUST this feature
              </div>
              <p className="text-green-900/80 text-base leading-relaxed mb-3">
                Snap school letters, event posters, or permission slips. We extract dates and details automatically.
              </p>
              <div className="space-y-1 text-sm text-green-900/90">
                <p>✓ School letters & notices</p>
                <p>✓ Medical notes & prescriptions</p>
                <p>✓ Event posters & invitations</p>
                <p>✓ Permission slips & forms</p>
                <p>✓ Rashes & skin conditions</p>
              </div>
              <div className="mt-4 bg-white/50 rounded-lg p-3 text-xs italic text-green-900">
                &ldquo;Took a photo of a rash at 11pm. It remembered and suggested calling the doctor when it got worse two days later.&rdquo; - Sarah M.
              </div>
            </div>

            {/* Feature 6 - Light Green gradient */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-green-50 to-lime-100 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 mb-6 rounded-2xl bg-lime-400 flex items-center justify-center">
                <span className="text-3xl">🎵</span>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-green-900" style={{ letterSpacing: '-0.02em' }}>Songs & Stories</h4>
              <p className="text-green-900/80 text-base leading-relaxed">
                Nursery rhymes, bedtime stories, and lullabies. A touch of whimsical British charm for your little ones.
              </p>
            </div>

            {/* Feature 7 - Emerald gradient - Event Tracking */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-emerald-100 to-teal-200 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 mb-6 rounded-2xl bg-emerald-500 flex items-center justify-center">
                <span className="text-3xl">🗓️</span>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-emerald-900" style={{ letterSpacing: '-0.02em' }}>Event Tracking</h4>
              <p className="text-emerald-900/80 text-base leading-relaxed">
                &ldquo;What&apos;s happening this week?&rdquo; We remember field trips, school fairs, and activities from every photo you&apos;ve shared.
              </p>
            </div>

            {/* Feature 8 - Forest green gradient - Proactive Suggestions */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-teal-100 to-green-200 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 mb-6 rounded-2xl bg-teal-500 flex items-center justify-center">
                <span className="text-3xl">💡</span>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-teal-900" style={{ letterSpacing: '-0.02em' }}>Proactive Suggestions</h4>
              <p className="text-teal-900/80 text-base leading-relaxed">
                Based on your project&apos;s patterns, get weekly suggestions for activities to try, developmental milestones to watch for, and timely reminders.
              </p>
            </div>

            {/* Feature 9 - Lime gradient */}
            <div className="group relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-lime-100 to-green-100 hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 mb-6 rounded-2xl bg-lime-500 flex items-center justify-center">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
              <h4 className="text-2xl font-bold mb-3 text-lime-900" style={{ letterSpacing: '-0.02em' }}>Just WhatsApp</h4>
              <p className="text-lime-900/80 text-base leading-relaxed">
                No new app to learn. Text like you&apos;d message a friend. Voice notes welcome!
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* In-the-Moment Help Section */}
      <section className="px-4 sm:px-6 lg:px-8 bg-white" style={{ paddingTop: '120px', paddingBottom: '120px' }}>
        <div className="max-w-7xl mx-auto">
          <div className="mb-16 text-center">
            <p className="text-sm font-semibold tracking-wider uppercase text-parentlog-medium mb-4">
              PRACTICALLY PERFECT
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-parentlog-dark mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              Practically Perfect
            </h2>
          </div>

          {/* Example Scenarios Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Scenario 1: Activity Ideas */}
            <div className="rounded-3xl overflow-hidden bg-gradient-to-br from-lime-50 to-green-50 p-8 border-2 border-lime-200">
              <div className="mb-4">
                <div className="bg-white rounded-3xl p-5 shadow-md">
                  <p className="text-gray-900 font-medium">What are some fun activities for a rainy afternoon? 🌧️</p>
                  <span className="text-xs text-gray-500 mt-2 block">Parent • Just now</span>
                </div>
              </div>
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-3xl p-5 shadow-lg border-2 border-green-300">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-sm font-bold text-green-900">Argus</span>
                  <span className="px-2 py-0.5 bg-green-200 text-green-800 rounded-full text-xs font-medium">Activity Idea</span>
                </div>
                <p className="text-gray-900 text-sm mb-3">Perfect timing! Based on Emma&apos;s age (4), here are three favorites from your activity history:</p>
                <div className="space-y-1 text-xs text-gray-700 mb-3">
                  <p>🎨 <strong>Paper Plate Crafts</strong> - Last time: 45 mins</p>
                  <p>🏰 <strong>Living Room Fort</strong> - Always a hit!</p>
                  <p>🍪 <strong>Baking Together</strong> - Great for learning</p>
                </div>
                <p className="text-gray-700 text-xs">💡 I remember Emma loves the sensory activities most!</p>
              </div>
            </div>

            {/* Scenario 2: Developmental Milestones */}
            <div className="rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-50 to-teal-50 p-8 border-2 border-emerald-200">
              <div className="mb-4">
                <div className="bg-white rounded-3xl p-5 shadow-md">
                  <p className="text-gray-900 font-medium">Is Jake ready to start learning to read? What should I focus on? 📚</p>
                  <span className="text-xs text-gray-500 mt-2 block">Parent • Just now</span>
                </div>
              </div>
              <div className="bg-gradient-to-br from-lime-50 to-green-100 rounded-3xl p-5 shadow-lg border-2 border-lime-300">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-sm font-bold text-green-900">Argus</span>
                  <span className="px-2 py-0.5 bg-lime-200 text-lime-900 rounded-full text-xs font-medium">Guidance</span>
                </div>
                <p className="text-gray-900 text-sm font-medium mb-2">Great question! At age 6, Jake is at the perfect stage. Based on what you&apos;ve shared:</p>
                <div className="space-y-1 text-xs text-gray-700 mb-3">
                  <p>✓ He&apos;s already recognizing letter sounds</p>
                  <p>✓ Enjoys story time before bed</p>
                  <p>✓ Ready for simple sight words</p>
                </div>
                <p className="text-gray-700 text-xs">💡 Start with 10 minutes daily - keep it fun and pressure-free!</p>
              </div>
            </div>
          </div>

          <p className="text-center text-lg text-gray-600 mt-12 max-w-3xl mx-auto">
            Text your challenge, get instant help. Every conversation makes Argus smarter about what works for YOUR family.
          </p>
        </div>
      </section>

      {/* Testimonials - Large Format with Stats */}
      <section id="testimonials" className="px-4 sm:px-6 lg:px-8 bg-white" style={{ paddingTop: '120px', paddingBottom: '120px' }}>
        <div className="max-w-7xl mx-auto">
          <div className="mb-20">
            <p className="text-sm font-semibold tracking-wider uppercase text-parentlog-medium mb-4">
              REAL STORIES
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-parentlog-dark mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              Parents Love
              <br />
              the Simplicity
            </h2>
          </div>

          {/* Large Featured Testimonial */}
          <div className="mb-12 rounded-3xl overflow-hidden bg-gradient-to-br from-lime-50 to-lime-100 p-12 lg:p-16">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <div className="mb-8">
                  <div className="text-7xl font-bold text-lime-600 mb-4">92%</div>
                  <p className="text-xl text-gray-700 font-medium">of parents say Argus gives better advice than generic parenting apps</p>
                </div>
                <blockquote className="text-2xl lg:text-3xl font-medium text-gray-900 mb-8 leading-relaxed">
                  &ldquo;Finally something that remembers my actual kid, not just generic advice.&rdquo;
                </blockquote>
                <div className="flex items-center gap-5">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-400 to-purple-500 flex-shrink-0"></div>
                  <div>
                    <h5 className="text-xl font-bold text-gray-900 mb-1">Sarah Martinez</h5>
                    <p className="text-lg text-gray-600">Parent to 2, Chicago</p>
                  </div>
                </div>
              </div>
              <div className="relative h-[400px] rounded-2xl bg-gradient-to-br from-lime-300 to-green-400 overflow-hidden">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-9xl opacity-30">👩‍👧‍👦</div>
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Testimonials Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="rounded-3xl p-10 bg-gradient-to-br from-green-50 to-emerald-100">
              <blockquote className="text-xl text-gray-900 mb-6 leading-relaxed">
                &ldquo;Got a perfect activity idea in 30 seconds. Kept them busy for an hour. Life saver.&rdquo;
              </blockquote>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-green-400 to-emerald-500 flex-shrink-0"></div>
                <div>
                  <h5 className="text-lg font-bold text-gray-900 mb-1">Marcus Chen</h5>
                  <p className="text-base text-gray-600">Parent to 2, London</p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl p-10 bg-gradient-to-br from-lime-50 to-green-100">
              <blockquote className="text-xl text-gray-900 mb-6 leading-relaxed">
                &ldquo;Reminded me of the bedtime routine that worked months ago. Two nights later, smooth sailing again.&rdquo;
              </blockquote>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-lime-400 to-green-500 flex-shrink-0"></div>
                <div>
                  <h5 className="text-lg font-bold text-gray-900 mb-1">Emily Rodriguez</h5>
                  <p className="text-base text-gray-600">Mom of 3, Austin</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Parents Love It Section */}
      <section className="px-4 sm:px-6 lg:px-8" style={{ paddingTop: '120px', paddingBottom: '120px', background: 'linear-gradient(180deg, #F8F6F4 0%, #FFFFFF 100%)' }}>
        <div className="max-w-7xl mx-auto">
          <div className="mb-16 text-center">
            <p className="text-sm font-semibold tracking-wider uppercase text-parentlog-medium mb-4">
              WHY IT WORKS
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-parentlog-dark mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              The Secret?
              <br />
              It Remembers Everything
            </h2>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Benefit 1 */}
            <div className="bg-gradient-to-br from-lime-50 to-lime-100 rounded-3xl p-8 border-2 border-lime-200">
              <div className="text-5xl mb-6">🧠</div>
              <h4 className="text-2xl font-bold text-lime-900 mb-3">Builds Context Over Time</h4>
              <p className="text-lime-900/80 leading-relaxed">
                Every text, voice note, and photo adds to your family&apos;s story. After a month, it knows your kids better than most apps know after a year.
              </p>
            </div>

            {/* Benefit 2 */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-100 rounded-3xl p-8 border-2 border-green-200">
              <div className="text-5xl mb-6">⚡</div>
              <h4 className="text-2xl font-bold text-green-900 mb-3">Instant, Not Generic</h4>
              <p className="text-green-900/80 leading-relaxed">
                No scrolling through blog posts. No generic advice for &ldquo;toddlers aged 2-4.&rdquo; Just fast, personalized help for YOUR specific situation.
              </p>
            </div>

            {/* Benefit 3 */}
            <div className="bg-gradient-to-br from-emerald-50 to-teal-100 rounded-3xl p-8 border-2 border-emerald-200">
              <div className="text-5xl mb-6">💬</div>
              <h4 className="text-2xl font-bold text-emerald-900 mb-3">Feels Like Texting a Friend</h4>
              <p className="text-emerald-900/80 leading-relaxed">
                No apps to download. No dashboards to learn. Just WhatsApp. Voice notes when you&apos;re hands-full. Photos when words aren&apos;t enough.
              </p>
            </div>
          </div>

          <div className="mt-16 text-center">
            <p className="text-xl text-gray-700 max-w-3xl mx-auto">
              Think of it as your parenting journal, activity library, routine manager, and helpful friend—all rolled into one WhatsApp chat that actually remembers.
            </p>
          </div>
        </div>
      </section>

      {/* Competitor Value Analysis */}
      <section className="px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-green-900 via-emerald-900 to-teal-900 text-white" style={{ paddingTop: '120px', paddingBottom: '120px' }}>
        <div className="max-w-7xl mx-auto">
          <div className="mb-16 text-center">
            <p className="text-sm font-semibold tracking-wider uppercase text-lime-400 mb-4">
              VALUE COMPARISON
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              10x More Features,
              <br />
              Half the Price
            </h2>
            <p className="text-xl text-white/90 max-w-3xl mx-auto">
              Other apps charge premium prices for single features. We give you everything.
            </p>
          </div>

          {/* Comparison Cards */}
          <div className="grid md:grid-cols-3 gap-8 mb-12">
            {/* Competitor 1 - Poppy.ai */}
            <div className="bg-white/10 backdrop-blur-sm rounded-3xl p-8 border border-white/20">
              <div className="text-center mb-6">
                <h3 className="text-2xl font-bold mb-2">Poppy.ai</h3>
                <div className="text-4xl font-bold text-red-300 mb-2">£10/mo</div>
                <p className="text-sm text-white/70">Photo reading only</p>
              </div>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <span className="text-green-400 flex-shrink-0">✓</span>
                  <span className="text-sm">OCR for school letters</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-red-400 flex-shrink-0">✗</span>
                  <span className="text-sm text-white/60">No memory</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-red-400 flex-shrink-0">✗</span>
                  <span className="text-sm text-white/60">No activity ideas</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-red-400 flex-shrink-0">✗</span>
                  <span className="text-sm text-white/60">No parenting advice</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-red-400 flex-shrink-0">✗</span>
                  <span className="text-sm text-white/60">No routine help</span>
                </div>
              </div>
            </div>

            {/* Competitor 2 - Generic Baby Apps */}
            <div className="bg-white/10 backdrop-blur-sm rounded-3xl p-8 border border-white/20">
              <div className="text-center mb-6">
                <h3 className="text-2xl font-bold mb-2">Baby Apps</h3>
                <div className="text-4xl font-bold text-orange-300 mb-2">£8-12/mo</div>
                <p className="text-sm text-white/70">Limited age range</p>
              </div>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <span className="text-green-400 flex-shrink-0">✓</span>
                  <span className="text-sm">Tracking features</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-yellow-400 flex-shrink-0">~</span>
                  <span className="text-sm text-white/80">Manual logging</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-red-400 flex-shrink-0">✗</span>
                  <span className="text-sm text-white/60">Ages 0-2 only</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-red-400 flex-shrink-0">✗</span>
                  <span className="text-sm text-white/60">No AI help</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-red-400 flex-shrink-0">✗</span>
                  <span className="text-sm text-white/60">Separate app to learn</span>
                </div>
              </div>
            </div>

            {/* Argus - Highlighted */}
            <div className="bg-gradient-to-br from-lime-400 to-green-500 rounded-3xl p-8 border-4 border-lime-300 relative">
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <span className="px-4 py-1.5 bg-green-900 text-lime-300 text-xs font-bold rounded-full">BEST VALUE</span>
              </div>
              <div className="text-center mb-6">
                <h3 className="text-2xl font-bold text-green-900 mb-2">Argus</h3>
                <div className="text-4xl font-bold text-green-900 mb-2">£5/mo</div>
                <p className="text-sm text-green-800">Launch price - All ages</p>
              </div>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <span className="text-green-900 flex-shrink-0 font-bold">✓</span>
                  <span className="text-sm text-green-900 font-medium">Photo reading (OCR)</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-900 flex-shrink-0 font-bold">✓</span>
                  <span className="text-sm text-green-900 font-medium">Permanent memory</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-900 flex-shrink-0 font-bold">✓</span>
                  <span className="text-sm text-green-900 font-medium">Activity ideas</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-900 flex-shrink-0 font-bold">✓</span>
                  <span className="text-sm text-green-900 font-medium">Parenting advice</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-900 flex-shrink-0 font-bold">✓</span>
                  <span className="text-sm text-green-900 font-medium">Routine management</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-900 flex-shrink-0 font-bold">✓</span>
                  <span className="text-sm text-green-900 font-medium">Pattern recognition</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-900 flex-shrink-0 font-bold">✓</span>
                  <span className="text-sm text-green-900 font-medium">WhatsApp native</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-900 flex-shrink-0 font-bold">✓</span>
                  <span className="text-sm text-green-900 font-medium">Family sharing</span>
                </div>
              </div>
            </div>
          </div>

          {/* Value Summary */}
          <div className="text-center">
            <div className="inline-block bg-white/10 backdrop-blur-sm rounded-2xl px-10 py-8 border border-white/20">
              <p className="text-3xl font-bold mb-4 text-lime-400">
                Save £120/year vs competitors
              </p>
              <p className="text-lg text-white/90 max-w-2xl">
                Get photo reading + AI memory + activity ideas + routine help + parenting advice for less than a coffee per week.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Smart Data Hub Vision Section */}
      <section className="px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-green-800 via-emerald-800 to-teal-800 text-white" style={{ paddingTop: '120px', paddingBottom: '120px' }}>
        <div className="max-w-7xl mx-auto">
          <div className="mb-16 text-center">
            <p className="text-sm font-semibold tracking-wider uppercase text-lime-400 mb-4">
              THE FUTURE OF PARENTING
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              Your Personal Parenting
              <br />
              Intelligence Hub
            </h2>
            <p className="text-xl sm:text-2xl text-white/90 max-w-4xl mx-auto leading-relaxed">
              Argus isn&apos;t just a chat assistant—it&apos;s building a comprehensive understanding of your project to give you <span className="font-bold text-lime-400">the right guidance at exactly the right time</span>.
            </p>
          </div>

          {/* What It Does Now - Full Width */}
          <div className="max-w-4xl mx-auto mb-16">
            <div className="bg-gradient-to-br from-green-400 to-emerald-500 rounded-3xl p-10 lg:p-12 border-2 border-green-300 shadow-2xl">
              <div className="text-center mb-8">
                <div className="text-5xl mb-4">🌟</div>
                <h3 className="text-4xl font-bold text-white mb-4">What It Does Now</h3>
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 text-green-900 flex-shrink-0 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="font-semibold text-lg mb-1 text-white">Captures Every Moment</p>
                    <p className="text-white/90 text-sm">Texts, photos, voice notes—everything timestamped and searchable</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 text-green-900 flex-shrink-0 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="font-semibold text-lg mb-1 text-white">Reads School Letters & Posters</p>
                    <p className="text-white/90 text-sm">OCR extracts dates from any photo—field trips, fairs, permission deadlines</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 text-green-900 flex-shrink-0 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="font-semibold text-lg mb-1 text-white">Answers From Your History</p>
                    <p className="text-white/90 text-sm">&ldquo;When was her last cold?&rdquo; Instant answers from your family&apos;s data</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 text-green-900 flex-shrink-0 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="font-semibold text-lg mb-1 text-white">Learns What Works</p>
                    <p className="text-white/90 text-sm">Remembers which activities kept them busy, which strategies calmed tantrums</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-center">
            <div className="inline-block bg-white/10 backdrop-blur-sm rounded-2xl p-8 border border-white/20">
              <p className="text-2xl font-medium mb-4">
                The more you share, the smarter it gets.
              </p>
              <p className="text-lg text-white/80 max-w-2xl">
                Start today and watch Argus evolve from a helpful assistant into your family&apos;s most valuable parenting resource—one that knows your project, remembers what works, and helps you make better decisions at every stage.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How to Get the Most Out of It */}
      <section className="px-4 sm:px-6 lg:px-8 bg-white" style={{ paddingTop: '120px', paddingBottom: '120px' }}>
        <div className="max-w-7xl mx-auto">
          <div className="mb-16 text-center">
            <p className="text-sm font-semibold tracking-wider uppercase text-green-700 mb-4">
              MAKE THE MOST OF IT
            </p>
            <h2 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-gray-900 mb-6" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
              Make the Most of It
            </h2>
            <p className="text-xl text-gray-700 max-w-3xl mx-auto">
              Start with these use cases to build your family&apos;s knowledge base quickly
            </p>
          </div>

          {/* Use Case Cards */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {/* Morning Routine */}
            <div className="bg-gradient-to-br from-lime-100 to-green-200 rounded-3xl p-6 hover:shadow-xl transition-all">
              <div className="w-12 h-12 mb-4 rounded-xl bg-lime-400 flex items-center justify-center">
                <span className="text-2xl">🌅</span>
              </div>
              <h4 className="text-xl font-bold text-green-900 mb-3">Morning Routine</h4>
              <p className="text-sm text-green-900/80 mb-4">
                Log breakfast choices, mood on waking, sleep quality. Build patterns over time.
              </p>
              <div className="bg-white/50 rounded-xl p-3 text-xs italic text-green-900">
                &ldquo;Slept 9 hours, woke up happy, ate porridge&rdquo;
              </div>
            </div>

            {/* Activity Planning */}
            <div className="bg-gradient-to-br from-green-100 to-emerald-200 rounded-3xl p-6 hover:shadow-xl transition-all">
              <div className="w-12 h-12 mb-4 rounded-xl bg-green-400 flex items-center justify-center">
                <span className="text-2xl">🎨</span>
              </div>
              <h4 className="text-xl font-bold text-emerald-900 mb-3">Activity Planning</h4>
              <p className="text-sm text-emerald-900/80 mb-4">
                Ask for age-appropriate ideas based on weather, time available, and materials.
              </p>
              <div className="bg-white/50 rounded-xl p-3 text-xs italic text-emerald-900">
                &ldquo;Need 20-min indoor activity for 2 kids&rdquo;
              </div>
            </div>

            {/* Health Tracking */}
            <div className="bg-gradient-to-br from-emerald-100 to-teal-200 rounded-3xl p-6 hover:shadow-xl transition-all">
              <div className="w-12 h-12 mb-4 rounded-xl bg-emerald-400 flex items-center justify-center">
                <span className="text-2xl">🏥</span>
              </div>
              <h4 className="text-xl font-bold text-teal-900 mb-3">Health Tracking</h4>
              <p className="text-sm text-teal-900/80 mb-4">
                Photo symptoms, log medications, track illness duration. Essential history at your fingertips.
              </p>
              <div className="bg-white/50 rounded-xl p-3 text-xs italic text-teal-900">
                &ldquo;Started coughing. Gave Calpol 5ml at 7pm&rdquo;
              </div>
            </div>

            {/* Milestones */}
            <div className="bg-gradient-to-br from-teal-100 to-green-200 rounded-3xl p-6 hover:shadow-xl transition-all">
              <div className="w-12 h-12 mb-4 rounded-xl bg-teal-400 flex items-center justify-center">
                <span className="text-2xl">🌟</span>
              </div>
              <h4 className="text-xl font-bold text-green-900 mb-3">Milestones</h4>
              <p className="text-sm text-green-900/80 mb-4">
                Record firsts and achievements. Build a beautiful timeline of growth.
              </p>
              <div className="bg-white/50 rounded-xl p-3 text-xs italic text-green-900">
                &ldquo;First time riding bike without stabilizers!&rdquo;
              </div>
            </div>
          </div>

          {/* Templates to Try */}
          <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-3xl p-10 border-2 border-green-200">
            <h3 className="text-3xl font-bold text-gray-900 mb-6 text-center">Templates to Try</h3>
            <div className="grid md:grid-cols-2 gap-6">
              {/* Left column */}
              <div className="space-y-4">
                <div className="bg-white rounded-2xl p-5 shadow-sm">
                  <p className="font-semibold text-green-900 mb-2">For Activity Ideas:</p>
                  <p className="text-sm text-gray-700">&ldquo;Need an activity for [age] that takes [time] and uses [materials]&rdquo;</p>
                </div>
                <div className="bg-white rounded-2xl p-5 shadow-sm">
                  <p className="font-semibold text-green-900 mb-2">For Behavior Help:</p>
                  <p className="text-sm text-gray-700">&ldquo;[Child name] is [behavior]. What worked last time?&rdquo;</p>
                </div>
                <div className="bg-white rounded-2xl p-5 shadow-sm">
                  <p className="font-semibold text-green-900 mb-2">For Routine Building:</p>
                  <p className="text-sm text-gray-700">&ldquo;Create a bedtime routine for [age] that takes [time]&rdquo;</p>
                </div>
              </div>

              {/* Right column */}
              <div className="space-y-4">
                <div className="bg-white rounded-2xl p-5 shadow-sm">
                  <p className="font-semibold text-green-900 mb-2">For Health Queries:</p>
                  <p className="text-sm text-gray-700">&ldquo;When did [project] last have [illness]? What were the symptoms?&rdquo;</p>
                </div>
                <div className="bg-white rounded-2xl p-5 shadow-sm">
                  <p className="font-semibold text-green-900 mb-2">For Pattern Analysis:</p>
                  <p className="text-sm text-gray-700">&ldquo;Show me patterns in [project]&apos;s mood/sleep/eating&rdquo;</p>
                </div>
                <div className="bg-white rounded-2xl p-5 shadow-sm">
                  <p className="font-semibold text-green-900 mb-2">For School Events:</p>
                  <p className="text-sm text-gray-700">[Send photo of school letter] &ldquo;Add this to the calendar&rdquo;</p>
                </div>
              </div>
            </div>

            <div className="mt-8 text-center">
              <p className="text-lg text-gray-700">
                <span className="font-semibold text-green-900">Pro tip:</span> The more you share in the first week, the smarter it gets. Start logging daily activities and asking questions right away.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA - Deep Forest with dramatic spacing */}
      <section className="px-4 sm:px-6 lg:px-8 text-white text-center bg-gradient-to-br from-green-900 to-emerald-900" style={{ paddingTop: '140px', paddingBottom: '140px' }}>
        <div className="max-w-5xl mx-auto">
          <h2 className="text-5xl sm:text-6xl md:text-7xl font-bold mb-8" style={{ letterSpacing: '-0.025em', lineHeight: '1.15' }}>
            Start Building Your Family&apos;s
            <br />
            Parenting Assistant
          </h2>
          <p className="text-2xl mb-8 opacity-95" style={{ lineHeight: '1.6' }}>
            First month free. No credit card required.
            <br />
            Start chatting via WhatsApp in under 60 seconds.
          </p>

          {/* Benefits Checklist */}
          <div className="flex flex-col items-center gap-3 mb-12 text-left max-w-2xl mx-auto">
            <div className="flex items-center gap-3 text-lg opacity-90">
              <svg className="w-6 h-6 text-lime-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Works via WhatsApp - no new app</span>
            </div>
            <div className="flex items-center gap-3 text-lg opacity-90">
              <svg className="w-6 h-6 text-lime-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Learns your project from day one</span>
            </div>
            <div className="flex items-center gap-3 text-lg opacity-90">
              <svg className="w-6 h-6 text-lime-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Practical help for everyday challenges</span>
            </div>
            <div className="flex items-center gap-3 text-lg opacity-90">
              <svg className="w-6 h-6 text-lime-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Cancel anytime</span>
            </div>
          </div>

          <Link href="/signup" className="inline-flex items-center gap-3 primary-btn rounded-full text-xl no-underline" style={{ padding: '18px 40px' }}>
            Get Started Free
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </Link>
        </div>
      </section>
    </>
  )
}