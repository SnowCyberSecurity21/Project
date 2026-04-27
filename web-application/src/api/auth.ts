import api from './client';
import type { TokenResponse, AdminUser } from '@/types';

export async function login(email: string, password: string): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>('/auth/login', { email, password });
  return data;
}

export async function refreshTokens(refreshToken: string): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>('/auth/refresh', { refresh_token: refreshToken });
  return data;
}

export async function getMe(): Promise<AdminUser> {
  const { data } = await api.get<AdminUser>('/auth/me');
  return data;
}
