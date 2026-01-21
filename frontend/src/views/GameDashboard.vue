<template>
  <div class="game-dashboard">
    <div class="card">
      <h2>Game Dashboard</h2>
      <div class="stats">
        <div class="stat-item">
          <label>Points</label>
          <div class="stat-value">{{ formatNumber(gameState?.score || 0) }}</div>
        </div>
        <div class="stat-item">
          <label>Level</label>
          <div class="stat-value">{{ currentLevel }}</div>
        </div>
        <div class="stat-item">
          <label>Points per Click</label>
          <div class="stat-value">{{ pointsPerClick }}</div>
        </div>
        <div class="stat-item">
          <label>Upgrade Cost</label>
          <div class="stat-value">{{ formatNumber(upgradeCost) }}</div>
        </div>
      </div>
      <div class="info-section">
        <div class="info-item">
          <span class="info-label">Click to earn:</span>
          <span class="info-value">+{{ pointsPerClick }} points</span>
        </div>
        <div class="info-item">
          <span class="info-label">Next level cost:</span>
          <span class="info-value">{{ formatNumber(upgradeCost) }} points</span>
        </div>
      </div>
      <div class="actions">
        <button @click="handleClick" class="btn-primary click-btn" :disabled="loading">
          {{ loading ? 'Processing...' : `Click (+${pointsPerClick} points)` }}
        </button>
        <button 
          @click="handleUpgrade" 
          class="btn-upgrade" 
          :disabled="loading || !canUpgrade"
          :class="{ 'disabled': !canUpgrade }"
        >
          {{ loading ? 'Processing...' : `Upgrade Level (${formatNumber(upgradeCost)} pts)` }}
        </button>
        <button @click="refreshState" class="btn-secondary" :disabled="loading">
          Refresh
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import apiService from '../services/api.service';

interface GameState {
  userId: string;
  score: number;
  level: number;
  resources: Record<string, any>;
  lastUpdated: string;
}

const gameState = ref<GameState | null>(null);
const loading = ref(false);
let refreshInterval: number | null = null;

// Get current level (ensure it's always a valid number)
const currentLevel = computed(() => {
  if (!gameState.value || !gameState.value.level) return 1;
  const level = Number(gameState.value.level);
  return isNaN(level) || level < 1 ? 1 : level;
});


// Harder Progression: Cost = BaseCost × (1.25)^Level
// BaseCost = 10, using 1.25 multiplier for harder progression
// Cost is for upgrading FROM current level TO next level
const upgradeCost = computed(() => {
  const level = currentLevel.value;
  const baseCost = 10;
  // Cost to upgrade from current level = 10 × (1.25)^currentLevel
  return Math.floor(baseCost * Math.pow(1.25, level));
});

// Harder Progression: Points per click = BaseCPS × (1.15)^Level
// BaseCPS = 1, using 1.15 multiplier (slower than cost growth of 1.25)
const pointsPerClick = computed(() => {
  const level = currentLevel.value;
  const baseCPS = 1;
  return Math.max(1, Math.round(baseCPS * Math.pow(1.15, level)));
});

// Check if player can afford upgrade
const canUpgrade = computed(() => {
  if (!gameState.value) return false;
  const score = Number(gameState.value.score) || 0;
  return score >= upgradeCost.value;
});

const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('en-US').format(num);
};

const fetchGameState = async () => {
  try {
    const response = await apiService.get('/game/state');
    const data = response.data;
    // Ensure level and score are valid numbers
    if (data) {
      data.level = Number(data.level) || 1;
      data.score = Number(data.score) || 0;
      if (data.level < 1) data.level = 1;
      if (data.score < 0) data.score = 0;
    }
    gameState.value = data;
  } catch (error) {
    console.error('Failed to fetch game state:', error);
  }
};

const handleClick = async () => {
  loading.value = true;
  try {
    // Points earned = level (calculated on backend)
    await apiService.post('/game/update-score', {});
    await fetchGameState();
  } catch (error) {
    console.error('Failed to update score:', error);
  } finally {
    loading.value = false;
  }
};

const handleUpgrade = async () => {
  if (!canUpgrade.value) {
    alert(`Insufficient points! You need ${formatNumber(upgradeCost.value)} points to upgrade.`);
    return;
  }

  loading.value = true;
  try {
    await apiService.post('/game/upgrade-level', {});
    await fetchGameState();
  } catch (error: any) {
    const errorMessage = error.response?.data?.message || 'Failed to upgrade level';
    alert(errorMessage);
    console.error('Failed to upgrade level:', error);
  } finally {
    loading.value = false;
  }
};

const refreshState = () => {
  fetchGameState();
};

onMounted(() => {
  fetchGameState();
  // Auto-refresh every 3 seconds
  refreshInterval = window.setInterval(fetchGameState, 3000);
});

onUnmounted(() => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
});
</script>

<style scoped>
.game-dashboard {
  max-width: 800px;
  margin: 0 auto;
}

.card h2 {
  margin-bottom: 1.5rem;
  color: #333;
}

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.stat-item {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 1.5rem;
  border-radius: 10px;
  text-align: center;
}

.stat-item label {
  display: block;
  font-size: 0.9rem;
  opacity: 0.9;
  margin-bottom: 0.5rem;
}

.stat-value {
  font-size: 2rem;
  font-weight: bold;
}

.info-section {
  background: #f8f9fa;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1.5rem;
}

.info-item {
  display: flex;
  justify-content: space-between;
  padding: 0.5rem 0;
  border-bottom: 1px solid #e9ecef;
}

.info-item:last-child {
  border-bottom: none;
}

.info-label {
  font-weight: 500;
  color: #666;
}

.info-value {
  font-weight: bold;
  color: #333;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  justify-content: center;
}

.click-btn {
  font-size: 1.2rem;
  padding: 1rem 2rem;
  min-width: 200px;
}

.click-btn:hover:not(:disabled) {
  transform: scale(1.05);
}

.btn-upgrade {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  color: white;
  font-size: 1.1rem;
  padding: 1rem 2rem;
  min-width: 250px;
  border: none;
  border-radius: 8px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-upgrade:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(245, 87, 108, 0.4);
}

.btn-upgrade:disabled,
.btn-upgrade.disabled {
  opacity: 0.6;
  cursor: not-allowed;
  background: #ccc;
}
</style>
