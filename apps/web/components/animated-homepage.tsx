'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Smartphone,
  Brain,
  Shield,
  Users,
  MessageSquare,
  BarChart3,
  Clock,
  Search,
  Star,
  CheckCircle,
  Zap,
  ArrowRight,
  Play
} from 'lucide-react'

interface AnimatedSectionProps {
  projectren: React.ReactNode
  className?: string
  delay?: number
}

function AnimatedSection({ projectren, className = '', delay = 0 }: AnimatedSectionProps) {
  const [isVisible, setIsVisible] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => setIsVisible(true), delay)
        }
      },
      { threshold: 0.1 }
    )

    if (ref.current) {
      observer.observe(ref.current)
    }

    return () => observer.disconnect()
  }, [delay])

  return (
    <div
      ref={ref}
      className={`scroll-animate ${isVisible ? 'animate' : ''} ${className}`}
    >
      {projectren}
    </div>
  )
}

interface TypewriterTextProps {
  text: string
  speed?: number
  className?: string
}

function TypewriterText({ text, speed = 50, className = '' }: TypewriterTextProps) {
  const [displayText, setDisplayText] = useState('')
  const [isComplete, setIsComplete] = useState(false)

  useEffect(() => {
    let i = 0
    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayText(text.slice(0, i + 1))
        i++
      } else {
        setIsComplete(true)
        clearInterval(timer)
      }
    }, speed)

    return () => clearInterval(timer)
  }, [text, speed])

  return (
    <span className={className}>
      {displayText}
      {!isComplete && <span className="animate-pulse">|</span>}
    </span>
  )
}

export function AnimatedHomepage() {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 })

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePosition({ x: e.clientX, y: e.clientY })
    }

    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  return (
    <>
      {/* Floating cursor effect */}
      <div
        className="fixed w-6 h-6 pointer-events-none z-50 mix-blend-difference"
        style={{
          left: mousePosition.x - 12,
          top: mousePosition.y - 12,
          background: 'radial-gradient(circle, rgba(59,130,246,0.5) 0%, transparent 70%)',
          borderRadius: '50%',
          transition: 'all 0.1s ease',
        }}
      />

      {/* Hero Section - Enhanced */}
      <AnimatedSection className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">
            <div className="animate-slide-in-up">
              <Badge className="mb-8 bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 animate-glow">
                <Zap className="w-3 h-3 mr-1" />
                AI-Powered Message Analysis
              </Badge>
            </div>

            <div className="animate-slide-in-up" style={{ animationDelay: '0.2s' }}>
              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-gray-900 mb-6">
                Unlock the Power of{' '}
                <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-blue-800 bg-clip-text text-transparent">
                  <TypewriterText text="Your Messages" speed={100} />
                </span>
              </h1>
            </div>

            <div className="animate-slide-in-up" style={{ animationDelay: '0.4s' }}>
              <p className="text-xl text-gray-600 mb-10 max-w-3xl mx-auto leading-relaxed">
                Transform your WhatsApp conversations into actionable insights. Capture, analyze, and understand your communication patterns with advanced AI technology.
              </p>
            </div>

            <div className="animate-slide-in-up" style={{ animationDelay: '0.6s' }}>
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16">
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300 text-lg px-8 py-6 group hover-lift"
                >
                  Start Your Journey
                  <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-gray-300 text-gray-700 hover:bg-gray-50 text-lg px-8 py-6 group hover-lift"
                >
                  <Play className="w-5 h-5 mr-2 group-hover:scale-110 transition-transform" />
                  Watch Demo
                </Button>
              </div>
            </div>

            {/* Enhanced Visual Demo */}
            <div className="relative animate-scale-in" style={{ animationDelay: '0.8s' }}>
              <div className="absolute inset-0 bg-gradient-to-r from-blue-400/20 to-purple-400/20 blur-3xl animate-float"></div>
              <Card className="relative max-w-4xl mx-auto bg-white/60 backdrop-blur-xl border-white/20 shadow-2xl shadow-blue-500/10 hover-lift">
                <CardContent className="p-8">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                    {/* Phone Mockup with enhanced animations */}
                    <div className="relative">
                      <div className="w-72 h-[500px] mx-auto bg-gradient-to-b from-gray-900 to-gray-800 rounded-[2.5rem] p-3 shadow-xl shadow-gray-900/20 hover-lift">
                        <div className="w-full h-full bg-white rounded-[2rem] overflow-hidden">
                          {/* WhatsApp Header */}
                          <div className="bg-green-600 px-4 py-3 flex items-center space-x-3">
                            <Avatar className="w-8 h-8">
                              <AvatarFallback className="bg-green-500 text-white text-xs">GB</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-white font-medium text-sm">GroupBio AI</p>
                              <p className="text-green-100 text-xs">Online</p>
                            </div>
                          </div>

                          {/* Messages with staggered animations */}
                          <div className="p-4 space-y-4">
                            <div className="bg-gray-100 p-3 rounded-2xl rounded-tl-sm max-w-[80%] animate-slide-in-left">
                              <p className="text-sm">Meeting went great! Closed the Johnson deal 🎉</p>
                              <p className="text-xs text-gray-500 mt-1">9:23 AM</p>
                            </div>
                            <div className="bg-green-500 text-white p-3 rounded-2xl rounded-tr-sm max-w-[80%] ml-auto animate-slide-in-right" style={{ animationDelay: '0.2s' }}>
                              <p className="text-sm">✅ Business milestone logged</p>
                              <p className="text-xs text-green-100 mt-1">9:23 AM</p>
                            </div>
                            <div className="bg-gray-100 p-3 rounded-2xl rounded-tl-sm max-w-[80%] animate-slide-in-left" style={{ animationDelay: '0.4s' }}>
                              <p className="text-sm">Family dinner at 7pm - can you pick up ingredients?</p>
                              <p className="text-xs text-gray-500 mt-1">2:15 PM</p>
                            </div>
                            <div className="bg-green-500 text-white p-3 rounded-2xl rounded-tr-sm max-w-[80%] ml-auto animate-slide-in-right" style={{ animationDelay: '0.6s' }}>
                              <p className="text-sm">✅ Family event scheduled</p>
                              <p className="text-xs text-green-100 mt-1">2:15 PM</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Features with enhanced animations */}
                    <div className="space-y-6">
                      <div className="flex items-center space-x-3 animate-slide-in-right">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center hover-lift">
                          <Brain className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-gray-900">Smart Classification</h4>
                          <p className="text-gray-600 text-sm">AI automatically categorizes your messages</p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-3 animate-slide-in-right" style={{ animationDelay: '0.2s' }}>
                        <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center hover-lift">
                          <BarChart3 className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-gray-900">Sentiment Analysis</h4>
                          <p className="text-gray-600 text-sm">Understand emotional patterns over time</p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-3 animate-slide-in-right" style={{ animationDelay: '0.4s' }}>
                        <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center hover-lift">
                          <Search className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-gray-900">Instant Search</h4>
                          <p className="text-gray-600 text-sm">Find any conversation in seconds</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </AnimatedSection>

      {/* How It Works - Enhanced */}
      <AnimatedSection className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-white to-gray-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-purple-50 text-purple-700 border-purple-200 hover-lift">
              Simple Process
            </Badge>
            <h2 className="text-4xl font-bold text-gray-900 mb-4">
              Get Started in Minutes
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              No complex setup. No learning curve. Just connect and start gaining insights.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                icon: <Smartphone className="w-8 h-8" />,
                title: 'Connect WhatsApp',
                description: 'Scan a QR code to securely connect your WhatsApp account. Takes less than 30 seconds.',
                color: 'from-blue-500 to-blue-600'
              },
              {
                step: '02',
                icon: <Brain className="w-8 h-8" />,
                title: 'AI Analysis',
                description: 'Our advanced AI automatically processes and categorizes your messages in real-time.',
                color: 'from-purple-500 to-purple-600'
              },
              {
                step: '03',
                icon: <BarChart3 className="w-8 h-8" />,
                title: 'Get Insights',
                description: 'View detailed analytics, search conversations, and discover patterns you never noticed.',
                color: 'from-green-500 to-green-600'
              }
            ].map((item, index) => (
              <AnimatedSection key={index} delay={index * 200}>
                <Card className="relative group hover:shadow-xl transition-all duration-300 border-0 bg-white/60 backdrop-blur-sm hover-lift">
                  <CardHeader className="text-center pb-4">
                    <div className="relative mb-6">
                      <div className={`w-16 h-16 mx-auto bg-gradient-to-br ${item.color} rounded-2xl flex items-center justify-center text-white group-hover:scale-110 transition-transform duration-300 animate-float`}>
                        {item.icon}
                      </div>
                      <div className="absolute -top-2 -right-2 w-8 h-8 bg-gray-900 text-white rounded-full flex items-center justify-center text-sm font-bold animate-scale-in">
                        {item.step}
                      </div>
                    </div>
                    <CardTitle className="text-xl mb-2">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <CardDescription className="text-gray-600 leading-relaxed">
                      {item.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </AnimatedSection>

      {/* Features Grid - Enhanced */}
      <AnimatedSection className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-green-50 text-green-700 border-green-200 hover-lift">
              Powerful Features
            </Badge>
            <h2 className="text-4xl font-bold text-gray-900 mb-4">
              Everything You Need
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Comprehensive tools to understand and analyze your communication patterns.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                icon: <MessageSquare className="w-6 h-6" />,
                title: 'Message Capture',
                description: 'Automatically capture and store all your WhatsApp messages securely with end-to-end encryption.',
                color: 'bg-blue-50 text-blue-600'
              },
              {
                icon: <Brain className="w-6 h-6" />,
                title: 'Smart Analysis',
                description: 'AI-powered classification and sentiment analysis to understand your communication patterns.',
                color: 'bg-purple-50 text-purple-600'
              },
              {
                icon: <Shield className="w-6 h-6" />,
                title: 'Private & Secure',
                description: 'Row-level security ensures only you can access your data. GDPR compliant and SOC 2 certified.',
                color: 'bg-green-50 text-green-600'
              },
              {
                icon: <Users className="w-6 h-6" />,
                title: 'Multi-User Support',
                description: 'Perfect for teams, families, or businesses. Manage multiple WhatsApp accounts seamlessly.',
                color: 'bg-orange-50 text-orange-600'
              },
              {
                icon: <Search className="w-6 h-6" />,
                title: 'Advanced Search',
                description: 'Find any message instantly with powerful search filters including date, sender, and content.',
                color: 'bg-indigo-50 text-indigo-600'
              },
              {
                icon: <Clock className="w-6 h-6" />,
                title: 'Real-time Sync',
                description: 'Messages are processed and analyzed in real-time as they arrive in your WhatsApp.',
                color: 'bg-pink-50 text-pink-600'
              }
            ].map((feature, index) => (
              <AnimatedSection key={index} delay={index * 100}>
                <Card className="group hover:shadow-lg transition-all duration-300 border-0 bg-white/60 backdrop-blur-sm hover-lift">
                  <CardHeader>
                    <div className={`w-12 h-12 rounded-xl ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                      {feature.icon}
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-gray-600 leading-relaxed">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </AnimatedSection>

      {/* Testimonials - Enhanced */}
      <AnimatedSection className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-yellow-50 text-yellow-700 border-yellow-200 hover-lift">
              <Star className="w-3 h-3 mr-1" />
              Trusted by Users
            </Badge>
            <h2 className="text-4xl font-bold text-gray-900 mb-4">
              See What People Are Saying
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                quote: "GroupBio transformed how our team analyzes customer feedback. The sentiment analysis is incredibly accurate and saves us hours every week.",
                author: "Sarah Chen",
                role: "Product Manager",
                company: "TechCorp",
                avatar: "SC"
              },
              {
                quote: "The search functionality is a game-changer. I can find any conversation from months ago in seconds. It's like having a superpower.",
                author: "Marcus Rodriguez",
                role: "Customer Success",
                company: "StartupX",
                avatar: "MR"
              },
              {
                quote: "Privacy was our biggest concern, but GroupBio's security features gave us complete confidence. The ROI has been phenomenal.",
                author: "Emily Watson",
                role: "Operations Director",
                company: "Enterprise Solutions",
                avatar: "EW"
              }
            ].map((testimonial, index) => (
              <AnimatedSection key={index} delay={index * 150}>
                <Card className="border-0 bg-white shadow-lg hover:shadow-xl transition-all duration-300 hover-lift">
                  <CardContent className="p-6">
                    <div className="flex items-center mb-4">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                    <blockquote className="text-gray-700 mb-6 italic leading-relaxed">
                      &ldquo;{testimonial.quote}&rdquo;
                    </blockquote>
                    <div className="flex items-center">
                      <Avatar className="w-10 h-10 mr-3">
                        <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-500 text-white font-semibold">
                          {testimonial.avatar}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-gray-900">{testimonial.author}</p>
                        <p className="text-sm text-gray-600">{testimonial.role} at {testimonial.company}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </AnimatedSection>

      {/* Final CTA - Enhanced */}
      <AnimatedSection className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-blue-600 via-purple-600 to-blue-800 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('/api/placeholder/1920/1080')] opacity-10"></div>
        <div className="relative max-w-4xl mx-auto text-center">
          <h2 className="text-4xl md:text-5xl font-bold mb-6 animate-slide-in-up">
            Ready to Transform Your Messages?
          </h2>
          <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto animate-slide-in-up" style={{ animationDelay: '0.2s' }}>
            Join thousands of users who are already discovering insights hidden in their conversations.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-8 animate-slide-in-up" style={{ animationDelay: '0.4s' }}>
            <Button size="lg" className="bg-white text-blue-600 hover:bg-gray-100 text-lg px-8 py-6 group shadow-xl hover-lift">
              Start Free Trial
              <CheckCircle className="w-5 h-5 ml-2 group-hover:scale-110 transition-transform" />
            </Button>
            <Button size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 text-lg px-8 py-6 hover-lift">
              Book a Demo
            </Button>
          </div>

          <div className="flex items-center justify-center space-x-6 text-blue-100 animate-slide-in-up" style={{ animationDelay: '0.6s' }}>
            <div className="flex items-center">
              <CheckCircle className="w-4 h-4 mr-2" />
              <span className="text-sm">No credit card required</span>
            </div>
            <div className="flex items-center">
              <CheckCircle className="w-4 h-4 mr-2" />
              <span className="text-sm">14-day free trial</span>
            </div>
            <div className="flex items-center">
              <CheckCircle className="w-4 h-4 mr-2" />
              <span className="text-sm">Cancel anytime</span>
            </div>
          </div>
        </div>
      </AnimatedSection>
    </>
  )
}