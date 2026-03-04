import { Link, useLocation } from '@tanstack/react-router'
import {
  Home,
  ClipboardCheck,
  Megaphone,
  Bell,
  CalendarOff,
  Building2,
  BookOpen,
  Users,
  AlertTriangle,
  ClipboardList,
  GraduationCap,
  User,
  Settings,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { useAuth } from '@/lib/auth'

interface NavItem {
  title: string
  url: string
  icon: LucideIcon
}

const coreItems: NavItem[] = [
  { title: 'Home', url: '/', icon: Home },
  { title: 'Attendance', url: '/attendance', icon: ClipboardCheck },
  { title: 'Announcements', url: '/announcements', icon: Megaphone },
  { title: 'Notifications', url: '/notifications', icon: Bell },
]

const workflowItems: NavItem[] = [
  { title: 'Leave', url: '/leave', icon: CalendarOff },
  { title: 'Bookings', url: '/bookings', icon: Building2 },
  { title: 'Exams', url: '/exams', icon: BookOpen },
  { title: 'Students', url: '/students', icon: Users },
  { title: 'Discipline', url: '/discipline', icon: AlertTriangle },
]

const adminItems: NavItem[] = [
  { title: 'Forms', url: '/forms', icon: ClipboardList },
  { title: 'CCA', url: '/cca', icon: GraduationCap },
]

function NavItems({ items, currentPath }: { items: NavItem[]; currentPath: string }) {
  return (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.title}>
          <SidebarMenuButton asChild isActive={currentPath === item.url} tooltip={item.title}>
            <Link to={item.url}>
              <item.icon className="size-4" />
              <span>{item.title}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  )
}

export function AppSidebar() {
  const location = useLocation()
  const { logout } = useAuth()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-0">
        <div className="flex h-14 items-center justify-between gap-2 px-4 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold transition-[opacity,flex] duration-150 group-data-[collapsible=icon]:flex-[0] group-data-[collapsible=icon]:opacity-0">
            Avero
            <span className="ml-1.5 rounded-full bg-[var(--twblue-3)] px-1.5 py-0.5 text-xs font-medium text-[var(--twblue-9)]">
              Beta
            </span>
          </span>
          <SidebarTrigger />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <NavItems items={coreItems} currentPath={location.pathname} />
          </SidebarGroupContent>
          <SidebarGroupLabel className="mt-2">Workflows</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavItems items={workflowItems} currentPath={location.pathname} />
          </SidebarGroupContent>
          <SidebarGroupLabel className="mt-2">Admin</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavItems items={adminItems} currentPath={location.pathname} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Profile">
              <Link to="/profile">
                <User className="size-4" />
                <span>Profile</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={logout} tooltip="Sign out">
              <Settings className="size-4" />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
