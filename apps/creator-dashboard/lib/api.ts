import axios, { AxiosInstance } from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || '/media';

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  show?: T;
  shows?: T;
  episode?: T;
  episodes?: T;
  user?: T;
  overview?: T;
  analytics?: T;
  error?: string;
  message?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const apiClient = {
  get: <T>(url: string, config?: any) =>
    api.get<ApiResponse<T>>(url, config),
  post: <T>(url: string, data?: any, config?: any) =>
    api.post<ApiResponse<T>>(url, data, config),
  put: <T>(url: string, data?: any, config?: any) =>
    api.put<ApiResponse<T>>(url, data, config),
  delete: <T>(url: string, config?: any) =>
    api.delete<ApiResponse<T>>(url, config),
};

export const mediaClient = axios.create({
  baseURL: MEDIA_BASE_URL,
  timeout: 120000,
});

mediaClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function setAuthToken(token: string) {
  localStorage.setItem('token', token);
}

export function clearAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

export function getAuthToken(): string | null {
  return localStorage.getItem('token');
}

export function getCurrentUser(): any | null {
  const userStr = localStorage.getItem('user');
  if (userStr) {
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }
  return null;
}

export default api;
