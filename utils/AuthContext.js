// frontend/utils/AuthContext.js
"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { isTokenExpired, fetchUserRole, getUserTeamRole, clearUserRoleCache, isAssessmentPage } from "./auth";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [authToken, setAuthToken] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState(null); // admin | employee | candidate | guest | null
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data: session } = useSession();
  const router = useRouter();

  // Ref to always hold the latest logout function — avoids stale closures
  // in long-lived interval/event callbacks that capture the initial render.
  const logoutRef = useRef(null);

  // Helper: check if the SSO cookie still exists
  const _isSsoCookiePresent = () => {
    return document.cookie.split(";").some((c) => c.trim().startsWith("wbl_access_token="));
  };

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
    if (token) {
      const isProd = typeof window !== "undefined" && window.location.hostname.endsWith("whitebox-learning.com");
      if (isProd && !_isSsoCookiePresent()) {
        if (typeof logoutRef.current === "function") logoutRef.current();
        return;
      }
      // Validate the role with the backend on a fresh page load so the request is visible in DevTools.
      _checkToken(token, true)
        .catch((error) => {
          if (process.env.NODE_ENV === "development") {
            console.error("Initial auth validation failed:", error);
          }
          setIsAuthenticated(false);
          setAuthToken(null);
          setUserRole(null);
        })
        .finally(() => setLoading(false));
    } else {
      setIsAuthenticated(false);
      setAuthToken(null);
      setUserRole(null);
    }

    if (!token) setLoading(false);

    // periodic check — also detects if SSO cookie was cleared by another service
    const interval = setInterval(() => {
      const t = localStorage.getItem("access_token");
      if (t) {
        // If the shared SSO cookie was cleared (e.g. by AI Prep Tool sign-out),
        // force a full logout so both services stay in sync.
        const isProd = typeof window !== "undefined" && window.location.hostname.endsWith("whitebox-learning.com");
        if (isProd && !_isSsoCookiePresent()) {
          if (typeof logoutRef.current === "function") logoutRef.current();
          return;
        }
        if (!isAssessmentPage()) {
          _checkToken(t, true);
        } else if (isTokenExpired(t)) {
          handleTokenExpiration();
        }
      }
    }, 60 * 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Instant SSO sync: when user switches back to this tab, check the cookie immediately
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const t = localStorage.getItem("access_token");
      if (!t) return; // already logged out
      const isProd = typeof window !== "undefined" && window.location.hostname.endsWith("whitebox-learning.com");
      if (isProd && !_isSsoCookiePresent()) {
        if (typeof logoutRef.current === "function") logoutRef.current();
        return;
      }
      if (!isAssessmentPage()) {
        _checkToken(t, true).catch(() => {});
      }
    };

    if (typeof window !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }
    return () => {
      if (typeof window !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // NextAuth session login (if you use next-auth google)
    if (session?.accessToken) {
      login(session.accessToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Listen for logout events from other tabs/windows and force redirect
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "logout") {
        // another tab has logged out — clear local state and navigate to login
        localStorage.removeItem("access_token");
        sessionStorage.clear();
        setAuthToken(null);
        setIsAuthenticated(false);
        setUserRole(null);
        setSidebarOpen(false);
        if (typeof window !== "undefined") {
          if (window.top && window.top !== window.self) {
            window.top.location.href = "/login";
          } else {
            window.location.href = "/login";
          }
        }
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("storage", onStorage);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("storage", onStorage);
      }
    };
  }, [router]);

  const _checkToken = async (token, forceRefresh = false) => {
    if (isTokenExpired(token)) {
      handleTokenExpiration();
      return;
    }

    const { role, status, networkError } = await fetchUserRole(token, forceRefresh);
    if (networkError) {
      return;
    }

    // Block inactive accounts at UI
    if (!status || status.toString().toLowerCase() !== "active") {
      // clear local data & sign out
      logout(false);
      return;
    }

    const teamRole = getUserTeamRole(token);
    setAuthToken(token);
    setIsAuthenticated(true);
    setUserRole(role || teamRole || "candidate");
    // optionally open sidebar if logged in
    setSidebarOpen(true);
  };

  const handleTokenExpiration = () => {
    logout();
  };

  const login = async (token) => {
    // Don't store or proceed if token expired
    if (!token || isTokenExpired(token)) {
      return { success: false, message: "Invalid or expired token" };
    }

    try {
      // Check backend status
      const { role, status } = await fetchUserRole(token);

      if (!status || status.toString().toLowerCase() !== "active") {
        return { success: false, message: "Account is inactive. Please contact admin." };
      }

      const teamRole = getUserTeamRole(token);

      // Store token and update auth state
      localStorage.setItem("access_token", token);

      // Set domain-wide cookie for SSO with ai-prep
      const isProd = window.location.hostname.endsWith('whitebox-learning.com');
      const domain = isProd ? '.whitebox-learning.com' : '';
      const domainAttr = domain ? `; domain=${domain}` : '';
      document.cookie = `wbl_access_token=${token}${domainAttr}; path=/; secure; samesite=lax`;

      setAuthToken(token);
      setIsAuthenticated(true);
      setUserRole(role || teamRole || "candidate");
      setSidebarOpen(true);
      return { success: true };
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("Login error:", error);
      }

      return {
        success: false,
        message: "Login failed",
      };
    }
  };

  const logout = () => {
    clearUserRoleCache();
    // clear local storage + notify other tabs
    localStorage.removeItem("access_token");
    localStorage.removeItem("prep_token");
    localStorage.removeItem("candidate_id");
    localStorage.removeItem("user_role");

    // Clear the domain-wide SSO cookie
    const isProd = window.location.hostname.endsWith('whitebox-learning.com');
    const domain = isProd ? '.whitebox-learning.com' : '';
    const domainAttr = domain ? `; domain=${domain}` : '';
    document.cookie = `wbl_access_token=; path=/; secure; samesite=lax; expires=Thu, 01 Jan 1970 00:00:00 UTC${domainAttr};`;

    // write a `logout` key so other tabs receive the `storage` event
    try {
      localStorage.setItem("logout", Date.now().toString());
    } catch (e) {
      // ignore quota errors
    }

    sessionStorage.clear();
    setAuthToken(null);
    setIsAuthenticated(false);
    setUserRole(null);
    setSidebarOpen(false);
    clearNextAuthCookies();

    // sign out from next-auth (server) but don't auto-redirect; we'll navigate explicitly
    try {
      signOut({ redirect: false });
    } catch (e) {
      // ignore
    }

    // ensure current tab navigates to login
    if (typeof window !== "undefined") {
      if (window.top && window.top !== window.self) {
        window.top.location.href = "/login";
      } else {
        window.location.href = "/login";
      }
    }
  };

  // Keep the ref in sync with the latest logout function on every render
  logoutRef.current = logout;

  function clearNextAuthCookies() {
    if (typeof window !== "undefined") {
      const cookiesToClear = [
        "next-auth.session-token",
        "next-auth.callback-url",
        "next-auth.csrf-token",
      ];
      cookiesToClear.forEach((cookie) => {
        document.cookie = `${cookie}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
      });
    }
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        loading,
        authToken,
        login,
        logout,
        userRole,
        setUserRole,
        sidebarOpen,
        setSidebarOpen,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);