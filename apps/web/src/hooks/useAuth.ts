import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/lib/api';
import type { User } from '@neuraldash/types';

const PUBLIC_ROUTES = ['/auth/login', '/auth/register', '/public'];

export function useAuth() {
  const router   = useRouter();
  const pathname = usePathname();
  const qc       = useQueryClient();

  const isPublicRoute = PUBLIC_ROUTES.some((r) => pathname?.startsWith(r));

  const { data: user, isLoading, isError } = useQuery<User>({
    queryKey: ['me'],
    queryFn:  authApi.me,
    enabled:  !isPublicRoute,
    retry:    false,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (!isPublicRoute && !isLoading && isError) {
      router.replace('/auth/login');
    }
  }, [isPublicRoute, isLoading, isError, router]);

  function logout() {
    authApi.logout();
    qc.clear();
    router.replace('/auth/login');
  }

  return { user, isLoading: !isPublicRoute && isLoading, isAuthenticated: !!user, logout };
}

// Auth guard wrapper component
export function useRequireAuth() {
  const { isLoading, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/auth/login');
    }
  }, [isLoading, isAuthenticated, router]);

  return { isLoading, isAuthenticated };
}
