import { create } from 'zustand';
import { apiClient, clearAuth, setAuthToken } from './api';

export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  role: string;
  createdAt?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, username: string, password: string, displayName?: string) => Promise<void>;
  logout: () => void;
  fetchCurrentUser: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: typeof window !== 'undefined' ? localStorage.getItem('token') : null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.post<any>('/auth/login', { email, password });
      const { token, user } = response.data;
      setAuthToken(token);
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, token, isAuthenticated: true, isLoading: false });
    } catch (error: any) {
      set({ error: error.response?.data?.error || 'Login failed', isLoading: false });
      throw error;
    }
  },

  register: async (email: string, username: string, password: string, displayName?: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.post<any>('/auth/register', {
        email,
        username,
        password,
        displayName
      });
      const { token, user } = response.data;
      setAuthToken(token);
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, token, isAuthenticated: true, isLoading: false });
    } catch (error: any) {
      set({ error: error.response?.data?.error || 'Registration failed', isLoading: false });
      throw error;
    }
  },

  logout: () => {
    clearAuth();
    set({ user: null, token: null, isAuthenticated: false });
  },

  fetchCurrentUser: async () => {
    set({ isLoading: true });
    try {
      const response = await apiClient.get<any>('/auth/me');
      const user = response.data.user;
      if (user) {
        localStorage.setItem('user', JSON.stringify(user));
        set({ user, isAuthenticated: true, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch (error) {
      set({ isLoading: false });
    }
  },

  updateProfile: async (data: Partial<User>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.put<any>('/auth/me', data);
      const user = response.data.user;
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, isLoading: false });
    } catch (error: any) {
      set({ error: error.response?.data?.error || 'Update failed', isLoading: false });
      throw error;
    }
  },

  clearError: () => set({ error: null })
}));

export interface PlayerState {
  currentEpisode: any | null;
  currentShow: any | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playRate: number;
  queue: any[];
  play: (episode: any, show: any) => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setPlayRate: (rate: number) => void;
  addToQueue: (episode: any) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  playNext: () => void;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentEpisode: null,
  currentShow: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 1,
  isMuted: false,
  playRate: 1,
  queue: [],

  play: (episode, show) => {
    set({ currentEpisode: episode, currentShow: show, isPlaying: true, currentTime: 0 });
  },

  pause: () => set({ isPlaying: false }),

  togglePlay: () => set(state => ({ isPlaying: !state.isPlaying })),

  seek: (time) => set({ currentTime: time }),

  setVolume: (volume) => set({ volume, isMuted: volume === 0 }),

  toggleMute: () => set(state => ({ isMuted: !state.isMuted })),

  setPlayRate: (rate) => set({ playRate: rate }),

  addToQueue: (episode) => set(state => ({ queue: [...state.queue, episode] })),

  removeFromQueue: (index) => set(state => ({
    queue: state.queue.filter((_, i) => i !== index)
  })),

  clearQueue: () => set({ queue: [] }),

  playNext: () => {
    const { queue } = get();
    if (queue.length > 0) {
      const [next, ...rest] = queue;
      set({ currentEpisode: next, queue: rest, isPlaying: true, currentTime: 0 });
    }
  }
}));
