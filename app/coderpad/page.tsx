"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAuth } from "@/utils/AuthContext";

const CoderpadEditor = dynamic(() => import("@/components/CoderpadEditor"), {
  ssr: false,
});

export default function CoderpadPage() {
  const router = useRouter();
  const { userRole, loading } = useAuth();

  // Auth & role guard — redirect to login if no token, or home if guest
  useEffect(() => {
    const token =
      localStorage.getItem("access_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("auth_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    if (!loading && userRole === "guest") {
      router.replace("/");
    }
  }, [router, userRole, loading]);

  if (loading || userRole === "guest") {
    return null;
  }

  return (
    <div style={{ width: "100vw", height: "100vh", overflow: "hidden", position: "fixed", inset: 0 }}>
      <CoderpadEditor />
    </div>
  );
}
