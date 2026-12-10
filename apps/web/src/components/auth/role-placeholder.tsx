"use client";

import { useState } from "react";
import { useAuth } from "@/context/auth-context";

export function RolePlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#F4F7FD] p-6">
      <div className="w-full max-w-lg rounded-[5px] border-2 border-[#12172E] bg-white p-6 shadow-[4px_4px_0_#12172E] space-y-4">
        <div className="space-y-1">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#2448B8]">
            MIT TRACKER · {user?.role ?? "AUTH"}
          </p>
          <h1 className="text-2xl font-bold text-[#12172E]">{title}</h1>
          <p className="text-sm text-[#525B7A]">{description}</p>
        </div>

        {user && (
          <div className="rounded-[4px] border-2 border-dashed border-[#12172E]/50 bg-[#F4F7FD] p-3.5 text-xs space-y-1">
            <div>
              <span className="text-[#525B7A]">Nama: </span>
              <strong className="text-[#12172E]">{user.nama}</strong>
            </div>
            <div>
              <span className="text-[#525B7A]">NIM/NRP: </span>
              <strong className="font-mono text-[#12172E]">{user.nimNrp}</strong>
            </div>
            <div>
              <span className="text-[#525B7A]">Role: </span>
              <strong className="font-mono text-[#2448B8]">{user.role}</strong>
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={loggingOut}
          onClick={() => {
            void handleLogout();
          }}
          className="inline-flex items-center justify-center rounded-[3px] border-2 border-[#12172E] bg-white px-4 py-2 font-mono text-xs font-bold uppercase text-[#B93214] shadow-[0_3px_0_#12172E] hover:bg-[#FFD93B] disabled:opacity-50 cursor-pointer"
        >
          {loggingOut ? "Keluar..." : "Keluar / Logout"}
        </button>
      </div>
    </main>
  );
}
