"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { getAdminMe, logoutAdmin, type AdminUser } from "@/lib/admin";

interface AdminAuthContextValue {
  admin: AdminUser;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside AdminGuard");
  }
  return ctx;
}

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getAdminMe()
      .then((res) => {
        if (!cancelled) {
          setAdmin(res.admin);
          setChecking(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          router.replace("/admin/login");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const logout = useCallback(async () => {
    try {
      await logoutAdmin();
    } finally {
      router.replace("/admin/login");
    }
  }, [router]);

  if (checking || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6">
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-6 py-4 text-sm font-medium text-slate-200"
        >
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          Verifying admin session...
        </div>
      </div>
    );
  }

  return (
    <AdminAuthContext.Provider value={{ admin, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}
