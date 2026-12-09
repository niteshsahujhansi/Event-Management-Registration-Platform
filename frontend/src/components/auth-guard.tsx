"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { getCurrentOrg, logoutOrg, type Organization } from "@/lib/auth";

interface OrgAuthContextValue {
  organization: Organization;
  refreshOrganization: () => Promise<void>;
  logout: () => Promise<void>;
}

const OrgAuthContext = createContext<OrgAuthContextValue | null>(null);

export function useOrgAuth(): OrgAuthContextValue {
  const ctx = useContext(OrgAuthContext);
  if (!ctx) {
    throw new Error("useOrgAuth must be used inside AuthGuard");
  }
  return ctx;
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [checking, setChecking] = useState(true);

  const refreshOrganization = useCallback(async () => {
    const res = await getCurrentOrg();
    setOrganization(res.organization);
  }, []);

  useEffect(() => {
    let cancelled = false;
    getCurrentOrg()
      .then((res) => {
        if (!cancelled) {
          setOrganization(res.organization);
          setChecking(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          router.replace("/login");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const logout = useCallback(async () => {
    try {
      await logoutOrg();
    } finally {
      router.replace("/login");
    }
  }, [router]);

  if (checking || !organization) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div
          role="status"
          aria-live="polite"
          className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
        >
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-700">
            Verifying organization session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <OrgAuthContext.Provider
      value={{ organization, refreshOrganization, logout }}
    >
      {children}
    </OrgAuthContext.Provider>
  );
}
