import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RedisService } from '../common/redis/redis.service';
import { MetricsService } from '../metrics/metrics.service';
import { GameState } from '../game/entities/game-state.entity';
import Redis from 'ioredis';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  score: number;
  level: number;
  username?: string;
}

@Injectable()
export class LeaderboardService {
  private readonly redis: Redis;
  private readonly leaderboardKey = 'leaderboard:global:level'; // Rank by level
  private readonly scoreLeaderboardKey = 'leaderboard:global:score'; // Keep score for reference

  constructor(
    private readonly redisService: RedisService,
    @Inject(forwardRef(() => MetricsService))
    private readonly metricsService: MetricsService,
    @InjectRepository(GameState)
    private readonly gameStateRepository: Repository<GameState>,
  ) {
    this.redis = this.redisService.getClient();
  }

  async getLeaderboard(limit: number = 100): Promise<LeaderboardEntry[]> {
    const startTime = Date.now();

    // Get top players from Redis sorted set ranked by level (descending order)
    // The score stored is: level * 1000000 + score (for tie-breaking)
    const results = await this.redis.zrevrange(
      this.leaderboardKey,
      0,
      limit - 1,
      'WITHSCORES',
    );

    const redisDuration = (Date.now() - startTime) / 1000;
    this.metricsService.redisOperationDuration.observe({ operation: 'zrevrange' }, redisDuration);
    this.metricsService.leaderboardOperationsTotal.inc({ operation: 'get' });

    // Extract user IDs and parse composite scores
    const userIds: string[] = [];
    const userScoreMap = new Map<string, number>();

    for (let i = 0; i < results.length; i += 2) {
      const userId = results[i];
      const compositeScore = parseFloat(results[i + 1]);
      userIds.push(userId);
      // Extract score from composite: score = compositeScore % 1000000
      userScoreMap.set(userId, Math.floor(compositeScore % 1000000));
    }

    // Fetch levels from database for all users
    const dbStartTime = Date.now();
    const gameStates = userIds.length > 0
      ? await this.gameStateRepository
        .createQueryBuilder('gameState')
        .where('gameState.userId IN (:...userIds)', { userIds })
        .select(['gameState.userId', 'gameState.level', 'gameState.score'])
        .getMany()
      : [];
    const dbDuration = (Date.now() - dbStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'getLeaderboard' }, dbDuration);

    // Create maps for quick lookup
    const levelMap = new Map<string, number>();
    const scoreMap = new Map<string, number>();
    gameStates.forEach(gs => {
      levelMap.set(gs.userId, gs.level || 1);
      scoreMap.set(gs.userId, gs.score || 0);
    });

    // Build leaderboard entries with level and score
    const leaderboardEntries: LeaderboardEntry[] = [];
    for (let i = 0; i < results.length; i += 2) {
      const userId = results[i];
      const compositeScore = parseFloat(results[i + 1]);
      const level = Math.floor(compositeScore / 1000000); // Extract level
      const score = scoreMap.get(userId) || userScoreMap.get(userId) || 0;

      leaderboardEntries.push({
        rank: 0, // Will be set after sorting
        userId,
        score,
        level,
      });
    }

    // Sort by level (descending), then by score (descending) for tie-breaking
    leaderboardEntries.sort((a, b) => {
      if (b.level !== a.level) {
        return b.level - a.level; // Higher level first
      }
      return b.score - a.score; // Higher score first if same level
    });

    // Assign ranks
    leaderboardEntries.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return leaderboardEntries;
  }

  async getUserRank(userId: string): Promise<number | null> {
    // Get rank from level-based leaderboard
    const rank = await this.redis.zrevrank(this.leaderboardKey, userId);
    return rank !== null ? rank + 1 : null;
  }

  async getUserScore(userId: string): Promise<number | null> {
    // Get score from score-based leaderboard
    const score = await this.redis.zscore(this.scoreLeaderboardKey, userId);
    return score !== null ? parseFloat(score) : null;
  }
}
