<template>
  <div class="leaderboard-view">
    <div class="card">
      <h2>Global Leaderboard</h2>
      <p class="leaderboard-note">Ranked by Level (higher level = higher rank)</p>
      <div class="leaderboard-table">
        <div class="table-header">
          <div class="col-rank">Rank</div>
          <div class="col-user">User ID</div>
          <div class="col-level">Level ⭐</div>
          <div class="col-score">Score</div>
        </div>
        <div v-if="loading" class="loading">Loading...</div>
        <div v-else-if="leaderboard.length === 0" class="empty">No scores yet</div>
        <div
          v-else
          v-for="entry in leaderboard"
          :key="entry.userId"
          class="table-row"
          :class="{ 'current-user': entry.userId === currentUserId }"
        >
          <div class="col-rank">{{ entry.rank }}</div>
          <div class="col-user">{{ entry.userId.substring(0, 8) }}...</div>
          <div class="col-level">{{ entry.level || 1 }}</div>
          <div class="col-score">{{ formatScore(entry.score) }}</div>
        </div>
      </div>
      <button @click="refreshLeaderboard" class="btn-secondary" :disabled="loading">
        Refresh
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import apiService from '../services/api.service';
import { useAuthStore } from '../stores/auth';

interface LeaderboardEntry {
  rank: number;
  userId: string;
  score: number;
  level: number;
}

const leaderboard = ref<LeaderboardEntry[]>([]);
const loading = ref(false);
const authStore = useAuthStore();
const currentUserId = ref<string | null>(null);
let refreshInterval: number | null = null;

const fetchLeaderboard = async () => {
  loading.value = true;
  try {
    // Leaderboard is a public endpoint - skip auth redirect on 401
    const response = await apiService.get('/leaderboard?limit=100', {
      skipAuthRedirect: true, // Custom flag to skip auth redirect for public endpoints
    } as any);
    leaderboard.value = response.data;
    if (authStore.user) {
      currentUserId.value = authStore.user.id;
    }
  } catch (error: any) {
    // Ignore 401 errors for leaderboard (it's a public endpoint)
    if (error.response?.status !== 401) {
      console.error('Failed to fetch leaderboard:', error);
    }
  } finally {
    loading.value = false;
  }
};

const refreshLeaderboard = () => {
  fetchLeaderboard();
};

const formatScore = (score: number): string => {
  return new Intl.NumberFormat('en-US').format(score);
};

onMounted(() => {
  fetchLeaderboard();
  // Auto-refresh every 5 seconds
  refreshInterval = window.setInterval(fetchLeaderboard, 5000);
});

onUnmounted(() => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
});
</script>

<style scoped>
.leaderboard-view {
  max-width: 1000px;
  margin: 0 auto;
}

.card h2 {
  margin-bottom: 0.5rem;
  color: #333;
}

.leaderboard-note {
  margin-bottom: 1rem;
  color: #666;
  font-size: 0.9rem;
  font-style: italic;
}

.leaderboard-table {
  margin-bottom: 1.5rem;
}

.table-header {
  display: grid;
  grid-template-columns: 80px 1fr 100px 200px;
  gap: 1rem;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 8px;
  font-weight: bold;
  color: #666;
}

.table-row {
  display: grid;
  grid-template-columns: 80px 1fr 100px 200px;
  gap: 1rem;
  padding: 1rem;
  border-bottom: 1px solid #eee;
  transition: background 0.2s;
}

.table-row:hover {
  background: #f8f9fa;
}

.table-row.current-user {
  background: #e3f2fd;
  font-weight: bold;
}

.col-rank {
  text-align: center;
}

.col-level {
  text-align: center;
  font-weight: 500;
  color: #667eea;
}

.col-score {
  text-align: right;
  font-weight: 500;
}

.loading,
.empty {
  text-align: center;
  padding: 2rem;
  color: #666;
}

.btn-secondary {
  width: 100%;
}
</style>
