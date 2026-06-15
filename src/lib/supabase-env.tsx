'use client';

import { createContext, useContext, ReactNode } from 'react';

interface SupabaseEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

const SupabaseEnvContext = createContext<SupabaseEnv | null>(null);

export function SupabaseEnvProvider({ children }: { children: ReactNode }) {
  const env: SupabaseEnv = {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  };
  return (
    <SupabaseEnvContext.Provider value={env}>
      {children}
    </SupabaseEnvContext.Provider>
  );
}

export function useSupabaseEnv() {
  return useContext(SupabaseEnvContext);
}
