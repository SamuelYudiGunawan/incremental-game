import axios from 'axios';

const apiService = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiService.interceptors.request.use(
  (config: any) => {
    // Skip auth token for public endpoints if explicitly requested
    if (!config.skipAuth) {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

apiService.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Only logout/redirect if the request was to a protected endpoint
      // Public endpoints like leaderboard should not trigger logout
      const config = error.config || {};
      const url = config.url || '';
      const isPublicEndpoint = (url.includes('/leaderboard') && config.method === 'get') || config.skipAuthRedirect;
      
      if (!isPublicEndpoint) {
        localStorage.removeItem('token');
        // Only redirect if we're not already on the login page
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

apiService.setAuthToken = (token: string | null) => {
  if (token) {
    apiService.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete apiService.defaults.headers.common['Authorization'];
  }
};

export default apiService;
