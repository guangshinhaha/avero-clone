import * as React from 'react'

export interface AuthUser {
  id: number
  name: string
  email: string
  role: string
}

interface AuthContextValue {
  isLoggedIn: boolean
  user: AuthUser | null
  login: (token: string, user: AuthUser) => void
  logout: () => void
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = React.useState(
    () => !!localStorage.getItem('avero_token'),
  )
  const [user, setUser] = React.useState<AuthUser | null>(() => {
    const u = localStorage.getItem('avero_user')
    return u ? JSON.parse(u) : null
  })

  const login = React.useCallback((token: string, user: AuthUser) => {
    localStorage.setItem('avero_token', token)
    localStorage.setItem('avero_user', JSON.stringify(user))
    setIsLoggedIn(true)
    setUser(user)
  }, [])

  const logout = React.useCallback(() => {
    localStorage.removeItem('avero_token')
    localStorage.removeItem('avero_user')
    setIsLoggedIn(false)
    setUser(null)
  }, [])

  const value = React.useMemo(
    () => ({ isLoggedIn, user, login, logout }),
    [isLoggedIn, user, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
