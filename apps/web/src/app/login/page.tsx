"use client";

import { GuestOnlyRoute } from "@/components/auth/route-guard";

export default function LoginPage() {
  return (
    <GuestOnlyRoute>
      <main className="min-h-screen flex items-center justify-center bg-[#F4F7FD] p-6">
        <div className="w-full max-w-md rounded-[5px] border-2 border-[#12172E] bg-white p-6 shadow-[4px_4px_0_#12172E] space-y-2">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#2448B8]">
            MIT TRACKER
          </p>
          <h1 className="text-2xl font-bold text-[#12172E]">Masuk ke Akun</h1>
          <p className="text-sm text-[#525B7A]">
            Gunakan NIM/NRP atau email kampus Anda untuk melanjutkan.
          </p>
        </div>
      </main>
    </GuestOnlyRoute>
  );
}
