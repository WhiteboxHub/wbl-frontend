"use client";

import React from "react";
import { useAuth } from "@/utils/AuthContext";
import { useRouter } from "next/navigation";
import CandidateDashboard from "@/components/CandidateDashboard";
import { isTokenExpired } from "@/utils/auth";
import { Toaster } from "sonner";

export default function GuestLoginDashboardPage({ params }: { params: { tab?: string[] } }) {
  const { userRole, isAuthenticated } = useAuth();
  const router = useRouter();
  const [headerCollapsed, setHeaderCollapsed] = React.useState<boolean>(false);
  const [isWizardActive, setIsWizardActive] = React.useState<boolean>(false);
  const [mounted, setMounted] = React.useState(false);

  const currentTab = Array.isArray(params.tab)
    ? params.tab.filter(Boolean).join("/") || "overview"
    : "overview";

  const [activeTabState, setActiveTabState] = React.useState<string>(currentTab);

  React.useEffect(() => {
    setActiveTabState(currentTab);
  }, [currentTab]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    const handleLayoutMode = (e: any) => {
      if (e?.detail) {
        if (typeof e.detail.headerCollapsed === "boolean") {
          setHeaderCollapsed(e.detail.headerCollapsed);
        }
        if (typeof e.detail.isWizardActive === "boolean") {
          setIsWizardActive(e.detail.isWizardActive);
        }
        if (typeof e.detail.activeTab === "string") {
          setActiveTabState(e.detail.activeTab);
        }
      }
    };
    window.addEventListener("aiprep-layout-mode", handleLayoutMode);
    return () => {
      window.removeEventListener("aiprep-layout-mode", handleLayoutMode);
    };
  }, []);

  const isGuestAllowedTab = React.useMemo(() => {
    const normalized = currentTab.toLowerCase();
    return (
      normalized === "overview" ||
      normalized === "career-hub/my-resume" ||
      normalized === "my-resume" ||
      normalized === "my-llm-setup" ||
      normalized === "ai-prep" ||
      normalized === "aiprep" ||
      normalized.startsWith("ai-prep/") ||
      normalized.startsWith("aiprep/")
    );
  }, [currentTab]);

  React.useEffect(() => {
    if (!mounted) return;
    if (!isAuthenticated) {
      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
      if (!token || isTokenExpired(token)) {
        if (typeof window !== "undefined") {
          localStorage.removeItem("access_token");
          window.location.href = "/login";
        }
      }
      return;
    }
    if (userRole === "candidate") {
      router.replace(currentTab && currentTab !== "overview" ? `/user_dashboard/${currentTab}` : "/user_dashboard");
      return;
    }
    if (userRole === "employee") {
      router.replace("/avatar/employee/employee-dashboard");
      return;
    }
    if (userRole === "admin") {
      router.replace("/avatar/assessments");
      return;
    }
    if (userRole === "guest" && !isGuestAllowedTab) {
      router.replace("/guest-login");
    }
  }, [mounted, isAuthenticated, userRole, isGuestAllowedTab, currentTab, router]);

  if (!mounted || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (userRole === "guest" && !isGuestAllowedTab) {
    return null;
  }

  const isAssessment =
    isWizardActive ||
    activeTabState.startsWith("ai-prep") ||
    activeTabState.startsWith("aiprep") ||
    activeTabState === "wbl-smartprep";

  const containerClasses = isAssessment
    ? `w-full h-full flex-1 min-h-0 overflow-hidden flex flex-col transition-all duration-300 ease-in-out bg-gray-50 dark:bg-gray-900 ${
        headerCollapsed ? "pt-0" : "pt-[80px] lg:pt-[84px]"
      }`
    : `pt-24 pb-12 transition-all duration-300 ease-in-out bg-gray-50 dark:bg-gray-900 min-h-screen`;

  return (
    <div className={containerClasses}>
      <Toaster richColors position="top-center" />
      <CandidateDashboard defaultTab={currentTab} basePath="/guest-login" />
    </div>
  );
}
