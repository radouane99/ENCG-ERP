import React from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@shared/lib/queryClient'
import { useAuthStore } from '@stores/authStore'

export function AuthenticatedQueryProvider({ children }: { children: React.ReactNode }) {
  const identity = useAuthStore(
    (state) => `${state.user?.institution_id ?? ''}:${state.user?.id ?? 'anonymous'}:${state.activeRole ?? ''}`
  )
  return (
    <QueryClientProvider key={identity} client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}
