import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('errors');

const BASE_URL = __ENV.API_URL || 'http://localhost:3000/api';

// Test user credentials (should be created before running)
const TEST_USER = {
  username: `testuser_${Math.random().toString(36).substring(7)}`,
  email: `test_${Math.random().toString(36).substring(7)}@test.com`,
  password: 'testpass123',
};

let authToken = '';

export const options = {
  stages: [
    { duration: '1m', target: 10 },  // Ramp up to 10 users
    { duration: '3m', target: 50 },   // Ramp up to 50 users
    { duration: '1m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests should be below 500ms
    errors: ['rate<0.1'],              // Error rate should be less than 10%
  },
};

export function setup() {
  // Setup runs once - we don't need to return anything
  // Each VU will authenticate independently
  return {};
}

export default function (data) {
  // Each VU authenticates independently to avoid token conflicts
  const vuId = __VU; // Virtual User ID
  const uniqueUsername = `testuser_${vuId}_${Math.random().toString(36).substring(7)}`;
  const uniqueEmail = `test_${vuId}_${Math.random().toString(36).substring(7)}@test.com`;
  
  // Try to register a new user for this VU
  const registerRes = http.post(`${BASE_URL}/auth/register`, JSON.stringify({
    username: uniqueUsername,
    email: uniqueEmail,
    password: 'testpass123',
  }), {
    headers: { 'Content-Type': 'application/json' },
  });

  let token = null;
  
  if (registerRes.status === 201 || registerRes.status === 200) {
    const body = JSON.parse(registerRes.body);
    token = body.accessToken;
  } else {
    // If registration fails (e.g., username exists), try to login
    const loginRes = http.post(`${BASE_URL}/auth/login`, JSON.stringify({
      username: uniqueUsername,
      password: 'testpass123',
    }), {
      headers: { 'Content-Type': 'application/json' },
    });

    if (loginRes.status === 200) {
      const body = JSON.parse(loginRes.body);
      token = body.accessToken;
    }
  }

  if (!token) {
    // If authentication fails, skip this iteration
    return;
  }
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  // Get game state to check current level and score
  const stateRes = http.get(`${BASE_URL}/game/state`, { headers });
  const stateCheck = check(stateRes, {
    'game state status is 200': (r) => r.status === 200,
  });
  errorRate.add(!stateCheck);

  if (stateRes.status === 200) {
    const gameState = JSON.parse(stateRes.body);
    const currentLevel = gameState.level || 1;
    const currentScore = gameState.score || 0;

    sleep(1); // 1 request per second per user

    // Click to earn points (new mechanic: points per click = level-based)
    // The backend calculates points based on level, so we send empty body
    const updateRes = http.post(
      `${BASE_URL}/game/update-score`,
      JSON.stringify({}),
      { headers }
    );
    const updateCheck = check(updateRes, {
      'update score status is 200 or 201': (r) => r.status === 200 || r.status === 201,
    });
    errorRate.add(!updateCheck);

    sleep(1);

    // Occasionally try to upgrade level (simulate user progression)
    // Upgrade cost = 10 * (1.25)^level, so higher levels cost more
    if (Math.random() < 0.3) { // 30% chance to try upgrade
      const upgradeRes = http.post(
        `${BASE_URL}/game/upgrade-level`,
        JSON.stringify({}),
        { headers }
      );
      const upgradeCheck = check(upgradeRes, {
        'upgrade level status is 200 or 400': (r) => r.status === 200 || r.status === 400,
      });
      errorRate.add(!upgradeCheck);
    }

    sleep(1);
  }

  // Get leaderboard (public endpoint, no auth required but we send token anyway)
  const leaderboardRes = http.get(`${BASE_URL}/leaderboard?limit=10`, { headers });
  const leaderboardCheck = check(leaderboardRes, {
    'leaderboard status is 200': (r) => r.status === 200,
  });
  errorRate.add(!leaderboardCheck);

  sleep(1);
}
