'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface ProjectProfile {
  id: string
  name: string
  birth_date: string
  photo_url?: string
  team_account_id: string
}

interface ProjectProfileProps {
  userId: string
}

export default function ProjectProfile({ userId }: ProjectProfileProps) {
  const [project, setChild] = useState<ProjectProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [age, setAge] = useState<{ years: number; months: number } | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchProjectProfile()
  }, [userId])

  const fetchProjectProfile = async () => {
    try {
      // Get the user's family account first
      const { data: teamMember } = await supabase
        .from('team_members')
        .select('team_account_id')
        .eq('user_id', userId)
        .single()

      if (!teamMember) {
        setLoading(false)
        return
      }

      // Get the project profile for this family (for MVP, just get the first one)
      const { data: projectData, error } = await supabase
        .from('project_profiles')
        .select('*')
        .eq('team_account_id', teamMember.team_account_id)
        .limit(1)
        .maybeSingle()

      if (error) {
        console.error('Error fetching project profile:', error)
      } else if (projectData) {
        setChild(projectData)
        calculateAge(projectData.birth_date)
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const calculateAge = (birthDate: string) => {
    const birth = new Date(birthDate)
    const today = new Date()

    let years = today.getFullYear() - birth.getFullYear()
    let months = today.getMonth() - birth.getMonth()

    if (months < 0) {
      years--
      months += 12
    }

    setAge({ years, months })
  }

  const formatAge = () => {
    if (!age) return ''

    if (age.years === 0) {
      return `${age.months} month${age.months !== 1 ? 's' : ''} old`
    } else if (age.months === 0) {
      return `${age.years} year${age.years !== 1 ? 's' : ''} old`
    } else {
      return `${age.years}y ${age.months}m old`
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-3xl shadow-lg p-8">
        <div className="animate-pulse">
          <div className="flex items-center space-x-6">
            <div className="w-20 h-20 bg-gray-200 rounded-2xl"></div>
            <div className="flex-1">
              <div className="h-6 bg-gray-200 rounded-lg w-40 mb-3"></div>
              <div className="h-4 bg-gray-200 rounded-lg w-32"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!project) {
    return <CreateProjectProfile userId={userId} onChildCreated={fetchProjectProfile} />
  }

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-purple-50 to-pink-50 p-8 lg:p-10 shadow-lg">
      <div className="relative z-10">
        <div className="flex items-center gap-6">
          <div className="relative">
            {project.photo_url ? (
              <img
                src={project.photo_url}
                alt={project.name}
                className="w-24 h-24 rounded-2xl object-cover border-4 border-white shadow-lg"
              />
            ) : (
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center border-4 border-white shadow-lg">
                <span className="text-white text-3xl font-bold">
                  {project.name.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-lime-400 rounded-xl border-3 border-white flex items-center justify-center shadow-md">
              <span className="text-base">✨</span>
            </div>
          </div>

          <div className="flex-1">
            <h2 className="text-3xl font-bold text-gray-900 mb-2" style={{ letterSpacing: '-0.02em' }}>
              {project.name}
            </h2>
            <p className="text-lg text-gray-700 font-medium mb-1">{formatAge()}</p>
            <p className="text-sm text-gray-500">
              Born {new Date(project.birth_date).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </p>
          </div>

          <div className="text-right">
            <button className="w-12 h-12 rounded-full bg-white/60 backdrop-blur-sm flex items-center justify-center text-gray-600 hover:bg-white hover:text-gray-900 transition-all shadow-sm hover:shadow-md">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      {/* Decorative blob */}
      <div className="absolute top-0 right-0 w-48 h-48 bg-purple-200/30 rounded-full blur-3xl"></div>
    </div>
  )
}

interface CreateProjectProfileProps {
  userId: string
  onChildCreated: () => void
}

function CreateProjectProfile({ userId, onChildCreated }: CreateProjectProfileProps) {
  const [showForm, setShowForm] = useState(false)
  const [projectName, setChildName] = useState('')
  const [projectBirthDate, setChildBirthDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  const handleCreateChild = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    if (!projectName || !projectBirthDate) {
      setError('Please fill in all fields')
      setLoading(false)
      return
    }

    try {
      // Create family account and project profile
      const response = await fetch('/api/create-family', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectName,
          projectBirthDate
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to create family')
      }

      onChildCreated()
    } catch (error: any) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  if (!showForm) {
    return (
      <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-3xl shadow-lg p-12 text-center border border-blue-200">
        <div className="w-20 h-20 mx-auto mb-6 bg-blue-400 rounded-2xl flex items-center justify-center">
          <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
        </div>
        <h3 className="text-3xl font-bold text-gray-900 mb-3" style={{ letterSpacing: '-0.02em' }}>
          Set Up Your Family
        </h3>
        <p className="text-lg text-gray-600 mb-8 max-w-md mx-auto">
          Create your project's profile and complete your Argus setup
        </p>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 px-8 py-4 bg-blue-600 text-white rounded-full text-base font-semibold hover:bg-blue-700 transition-colors shadow-lg hover:shadow-xl"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Create Child Profile
        </button>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-3xl shadow-lg p-8 lg:p-10">
      <div className="mb-8">
        <h3 className="text-3xl font-bold text-gray-900 mb-3" style={{ letterSpacing: '-0.02em' }}>
          Create Your Child's Profile
        </h3>
        <p className="text-lg text-gray-600">
          This will set up your family account and enable message logging
        </p>
      </div>

      <form onSubmit={handleCreateChild} className="space-y-6">
        {error && (
          <div className="rounded-2xl bg-gradient-to-br from-red-50 to-orange-50 p-5 border border-red-200">
            <p className="text-base text-red-800 font-medium">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="project-name" className="block text-base font-semibold text-gray-900 mb-2">
              Child's name
            </label>
            <input
              id="project-name"
              type="text"
              required
              value={projectName}
              onChange={(e) => setChildName(e.target.value)}
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-base transition-all"
              placeholder="Emma"
            />
          </div>

          <div>
            <label htmlFor="project-birth-date" className="block text-base font-semibold text-gray-900 mb-2">
              Birth date
            </label>
            <input
              id="project-birth-date"
              type="date"
              required
              value={projectBirthDate}
              onChange={(e) => setChildBirthDate(e.target.value)}
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-base transition-all"
            />
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-cyan-50 p-6 rounded-2xl border border-blue-200">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-blue-400 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-base text-blue-900 font-medium">
                After creating the profile, you'll be able to text <strong className="font-mono">+44 7353 797314</strong> to log moments about {projectName || 'your project'}!
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <button
            type="button"
            onClick={() => setShowForm(false)}
            className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-full font-semibold hover:bg-gray-50 transition-colors text-base"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 px-6 py-3 bg-lime-400 text-black rounded-full font-semibold hover:bg-lime-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-base shadow-lg"
          >
            {loading ? 'Creating...' : 'Create Profile'}
          </button>
        </div>
      </form>
    </div>
  )
}