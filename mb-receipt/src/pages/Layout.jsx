
import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { Receipt, LayoutDashboard, Upload, Sparkles, FileCheck, Users, Settings as SettingsIcon, Menu } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import NotificationBell from "../components/layout/NotificationBell";

function LayoutContent({ children, currentPageName, currentUser, navigationItems }) {
  const location = useLocation();
  const { setOpenMobile } = useSidebar();

  const handleNavClick = () => {
    setOpenMobile(false);
  };

  return (
    <>
      <Sidebar className="border-r border-slate-200/60 bg-white/80 backdrop-blur-xl">
        <SidebarHeader className="border-b border-slate-200/60 p-6">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img 
                src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6913bc4dc8ee91ea20471c98/17e5ef981_MasseBuilders_M-Mark-Copper.png" 
                alt="Masse Builders Logo"
                className="w-10 h-10 object-contain"
              />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 text-lg tracking-tight">Masse Builders</h2>
              <p className="text-xs text-slate-500">Receipt Tracker</p>
            </div>
          </div>
        </SidebarHeader>
        
        <SidebarContent className="p-3">
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs font-medium text-slate-500 uppercase tracking-wider px-3 py-2">
              Navigation
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="space-y-1">
                {navigationItems.map((item) => {
                  const isActive = location.pathname === item.url;
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton 
                        asChild 
                        className={`
                          transition-all duration-200 rounded-xl
                          ${isActive 
                            ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' 
                            : 'hover:bg-slate-100 text-slate-700'
                          }
                        `}
                      >
                        <Link to={item.url} className="flex items-center gap-3 px-4 py-3" onClick={handleNavClick}>
                          <item.icon className={`w-4 h-4 ${isActive ? 'text-amber-300' : ''}`} />
                          <span className="font-medium">{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className="mt-6">
            <SidebarGroupContent>
              <div className="mx-3 p-4 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-100">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <p className="text-xs font-semibold text-slate-900">Smart Tracking</p>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Upload receipts and let AI extract all the details automatically
                </p>
              </div>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t border-slate-200/60 p-4">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 bg-gradient-to-br from-slate-200 to-slate-300 rounded-full flex items-center justify-center">
              <span className="text-slate-700 font-semibold text-sm">
                {currentUser?.full_name?.charAt(0)?.toUpperCase() || 'U'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-900 text-sm truncate">
                {currentUser?.full_name || 'User'}
              </p>
              <p className="text-xs text-slate-500 truncate">{currentUser?.email}</p>
            </div>
            {currentUser && (
              <div className="flex items-center gap-1">
                <NotificationBell userEmail={currentUser.email} />
                <Link to={createPageUrl("Settings")} onClick={handleNavClick}>
                  <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-slate-100">
                    <SettingsIcon className="w-4 h-4 text-slate-600" />
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </SidebarFooter>
      </Sidebar>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/80 backdrop-blur-xl border-b border-slate-200/60 px-6 py-4 lg:hidden sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <SidebarTrigger className="hover:bg-slate-100 p-2 rounded-lg transition-colors">
              <Menu className="w-5 h-5" />
            </SidebarTrigger>
            <img 
              src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6913bc4dc8ee91ea20471c98/17e5ef981_MasseBuilders_M-Mark-Copper.png" 
              alt="Masse Builders Logo"
              className="w-8 h-8 object-contain"
            />
            <h1 className="text-lg font-semibold text-slate-900">Masse Builders</h1>
            {currentUser && (
              <div className="ml-auto flex items-center gap-1">
                <NotificationBell userEmail={currentUser.email} />
                <Link to={createPageUrl("Settings")}>
                  <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-slate-100">
                    <SettingsIcon className="w-4 h-4 text-slate-600" />
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-auto">
          {children}
        </div>
      </main>
    </>
  );
}

export default function Layout({ children, currentPageName }) {
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const navigationItems = [
    {
      title: "Dashboard",
      url: createPageUrl("Dashboard"),
      icon: LayoutDashboard,
      roles: ['admin', 'user']
    },
    {
      title: "Upload Receipt",
      url: createPageUrl("Upload"),
      icon: Upload,
      roles: ['admin', 'user']
    },
    {
      title: "Reconcile Statement",
      url: createPageUrl("Reconciliation"),
      icon: FileCheck,
      roles: ['admin']
    },
    {
      title: "Manage Users",
      url: createPageUrl("Users"),
      icon: Users,
      roles: ['admin']
    },
    {
      title: "Cost Categories",
      url: createPageUrl("Categories"),
      icon: Receipt,
      roles: ['admin']
    },
  ].filter(item => item.roles.includes(currentUser?.role));

  const isQuickCapture = currentPageName === "QuickCapture";

  if (isQuickCapture) {
    return <>{children}</>;
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gradient-to-br from-slate-50 via-white to-slate-50">
        <LayoutContent 
          currentUser={currentUser} 
          navigationItems={navigationItems} 
          currentPageName={currentPageName}
        >
          {children}
        </LayoutContent>
      </div>
    </SidebarProvider>
  );
}
