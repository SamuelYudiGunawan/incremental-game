import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import apiService from '../services/api.service';

interface User {
  id: string;
  username: string;
  email: string;
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const token = ref<string | null>(localStorage.getItem('token'));

  const isAuthenticated = computed(() => !!token.value);

  const login = async (username: string, password: string) => {
    try {
      const response = await apiService.post('/auth/login', { username, password });
      token.value = response.data.accessToken;
      user.value = response.data.user;
      localStorage.setItem('token', token.value);
      apiService.setAuthToken(token.value);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.message || 'Login failed' };
    }
  };

  const register = async (username: string, email: string, password: string) => {
    try {
      const response = await apiService.post('/auth/register', { username, email, password });
      token.value = response.data.accessToken;
      user.value = response.data.user;
      localStorage.setItem('token', token.value);
      apiService.setAuthToken(token.value);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.message || 'Registration failed' };
    }
  };

  const logout = () => {
    token.value = null;
    user.value = null;
    localStorage.removeItem('token');
    apiService.setAuthToken(null);
  };

  const init = () => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      token.value = storedToken;
      apiService.setAuthToken(storedToken);
    }
  };

  return {
    user,
    token,
    isAuthenticated,
    login,
    register,
    logout,
    init,
  };
});
