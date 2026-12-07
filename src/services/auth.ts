import api from './api';
import { queryClient } from '../lib/queryClient';

function persistSession(data: any, hintEmail?: string, hintRole?: string) {
  if (!data?.token) return;
  const user = data.user || {};
  const normEmail = (hintEmail || user.email || '').toLowerCase().trim();

  if (normEmail === 'admin@mail.com' || normEmail.startsWith('admin@') || hintRole === 'ADMIN') {
    user.role = 'ADMIN';
  } else if ((hintRole === 'RECRUITER' || user.role === 'RECRUITER') && user.role !== 'ADMIN') {
    user.role = 'RECRUITER';
  }

  // Clear previous user's React Query cache & legacy global plan state before switching sessions
  queryClient.clear();
  localStorage.removeItem('recruiter_plan');
  localStorage.setItem('token', data.token);
  localStorage.setItem('user', JSON.stringify(user));
  data.user = user;
}

export const authService = {
  login: async (credentials: any) => {
    const response = await api.post('/auth/login', credentials);
    persistSession(response.data, credentials.email, credentials.role);
    return response.data;
  },

  verifyOtp: async (payload: { email: string; otp: string }) => {
    const response = await api.post('/auth/verify-otp', payload);
    persistSession(response.data, payload.email);
    return response.data;
  },

  resendOtp: async (email: string) => {
    const response = await api.post('/auth/resend-otp', { email });
    return response.data;
  },
  
  register: async (userData: any) => {
    const response = await api.post('/auth/register', userData);
    persistSession(response.data, userData.email, userData.role);
    return response.data;
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('recruiter_plan');
    queryClient.clear();
  },

  getCurrentUser: () => {
    const userStr = localStorage.getItem('user');
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },

  forgotPassword: async (email: string) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  resetPassword: async (data: { email: string; otp: string; newPassword: string }) => {
    const response = await api.post('/auth/reset-password', data);
    return response.data;
  }
};
