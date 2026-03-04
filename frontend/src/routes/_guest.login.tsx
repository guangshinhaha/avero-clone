import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { toast } from 'sonner'

export const Route = createFileRoute('/_guest/login')({
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [loading, setLoading] = React.useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.post<{
        token: string
        user: { id: number; email: string; role: string }
      }>('/auth/login', { email, password })
      login(res.token, {
        id: res.user.id,
        name: res.user.email.split('@')[0],
        email: res.user.email,
        role: res.user.role,
      })
      navigate({ to: '/' })
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Invalid email or password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--slate-1)]">
      <div className="flex flex-1 items-center justify-center px-8">
        <div className="w-full max-w-sm">
          <div className="rounded-3xl border bg-white p-8">
            <h1 className="text-xl font-semibold text-[var(--slate-12)]">
              Sign in to Avero
            </h1>
            <p className="mt-2 text-sm text-[var(--slate-11)]">
              Enter your school email and password to continue.
            </p>
            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
              <Input
                type="email"
                placeholder="e.g. name@school.edu.sg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in…' : 'Continue'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
