import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GameState } from './entities/game-state.entity';
import { UpdateScoreDto } from './dto/update-score.dto';
import { RedisService } from '../common/redis/redis.service';
import { MetricsService } from '../metrics/metrics.service';
import Redis from 'ioredis';

@Injectable()
export class GameService {
  private readonly redis: Redis;

  constructor(
    @InjectRepository(GameState)
    private readonly gameStateRepository: Repository<GameState>,
    private readonly redisService: RedisService,
    @Inject(forwardRef(() => MetricsService))
    private readonly metricsService: MetricsService,
  ) {
    this.redis = this.redisService.getClient();
  }

  async getGameState(userId: string): Promise<GameState> {
    const dbStartTime = Date.now();
    let gameState = await this.gameStateRepository.findOne({
      where: { userId },
    });
    const dbDuration = (Date.now() - dbStartTime) / 1000;
    // Ensure minimum duration is recorded (even if 0, histogram needs a value)
    this.metricsService.databaseQueryDuration.observe({ operation: 'findOne' }, Math.max(dbDuration, 0.0001));

    if (!gameState) {
      // Create initial game state
      gameState = this.gameStateRepository.create({
        userId,
        score: 0,
        level: 1,
        resources: {},
      });
      const saveStartTime = Date.now();
      gameState = await this.gameStateRepository.save(gameState);
      const saveDuration = (Date.now() - saveStartTime) / 1000;
      this.metricsService.databaseQueryDuration.observe({ operation: 'save' }, saveDuration);
    }

    // Ensure level and score are valid numbers
    if (!gameState.level || gameState.level < 1) {
      gameState.level = 1;
      const saveStartTime = Date.now();
      await this.gameStateRepository.save(gameState);
      const saveDuration = (Date.now() - saveStartTime) / 1000;
      this.metricsService.databaseQueryDuration.observe({ operation: 'save' }, saveDuration);
    }
    if (gameState.score < 0) {
      gameState.score = 0;
      const saveStartTime = Date.now();
      await this.gameStateRepository.save(gameState);
      const saveDuration = (Date.now() - saveStartTime) / 1000;
      this.metricsService.databaseQueryDuration.observe({ operation: 'save' }, saveDuration);
    }

    return gameState;
  }

  async updateScore(userId: string, updateScoreDto: UpdateScoreDto): Promise<GameState> {
    const dbStartTime = Date.now();
    let gameState = await this.gameStateRepository.findOne({
      where: { userId },
    });
    let dbDuration = (Date.now() - dbStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'findOne' }, dbDuration);

    if (!gameState) {
      gameState = this.gameStateRepository.create({
        userId,
        score: 0,
        level: 1,
        resources: {},
      });
    }

    // Ensure level is valid (should be at least 1)
    if (!gameState.level || gameState.level < 1) {
      gameState.level = 1;
    }

    // Harder Progression: Points per click = BaseCPS × (1.15)^Level
    // BaseCPS = 1, using 1.15 multiplier (slower growth) to make progression harder
    // Level 1: 1 × 1.15^1 = 1.15 → 1 point
    // Level 2: 1 × 1.15^2 = 1.32 → 1 point
    // Level 3: 1 × 1.15^3 = 1.52 → 2 points
    // Level 5: 1 × 1.15^5 = 2.01 → 2 points
    // Level 10: 1 × 1.15^10 = 4.05 → 4 points
    // This makes it harder because cost grows faster (1.25) than income (1.15)
    const currentLevel = Number(gameState.level) || 1;
    const baseCPS = 1;
    const pointsEarned = Math.max(1, Math.round(baseCPS * Math.pow(1.15, currentLevel)));
    gameState.score = (Number(gameState.score) || 0) + pointsEarned;

    // Level only increases via upgrade, not automatically
    // Removed automatic level calculation

    const saveStartTime = Date.now();
    gameState = await this.gameStateRepository.save(gameState);
    dbDuration = (Date.now() - saveStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'save' }, dbDuration);

    // Update leaderboard in Redis
    const startTime = Date.now();
    await this.updateLeaderboard(userId, gameState.score, gameState.level);
    const redisDuration = (Date.now() - startTime) / 1000;
    this.metricsService.redisOperationDuration.observe({ operation: 'zadd' }, redisDuration);

    // Track metrics
    this.metricsService.gameScoreUpdatesTotal.inc();

    return gameState;
  }

  async upgradeLevel(userId: string): Promise<GameState> {
    const dbStartTime = Date.now();
    let gameState = await this.gameStateRepository.findOne({
      where: { userId },
    });
    let dbDuration = (Date.now() - dbStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'findOne' }, dbDuration);

    if (!gameState) {
      gameState = this.gameStateRepository.create({
        userId,
        score: 0,
        level: 1,
        resources: {},
      });
    }

    // Ensure level is valid
    if (!gameState.level || gameState.level < 1) {
      gameState.level = 1;
    }

    const currentLevel = Number(gameState.level) || 1;
    const currentScore = Number(gameState.score) || 0;

    // Harder Progression: Cost = BaseCost × (1.25)^Level
    // BaseCost = 10, using 1.25 multiplier for harder progression
    // Level 1→2: 10 × 1.25^1 = 12.5 → 12 points
    // Level 2→3: 10 × 1.25^2 = 15.6 → 15 points
    // Level 5→6: 10 × 1.25^5 = 30.5 → 30 points
    // Level 10→11: 10 × 1.25^10 = 93.1 → 93 points
    const baseCost = 10;
    const upgradeCost = Math.floor(baseCost * Math.pow(1.25, currentLevel));

    // Check if player has enough points
    if (currentScore < upgradeCost) {
      throw new BadRequestException(
        `Insufficient points. Need ${upgradeCost} points to upgrade from level ${currentLevel} to level ${currentLevel + 1}.`,
      );
    }

    // Deduct cost and increment level
    gameState.score = currentScore - upgradeCost;
    gameState.level = currentLevel + 1;

    const saveStartTime = Date.now();
    gameState = await this.gameStateRepository.save(gameState);
    dbDuration = (Date.now() - saveStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'save' }, dbDuration);

    // Update leaderboard in Redis
    const startTime = Date.now();
    await this.updateLeaderboard(userId, gameState.score, gameState.level);
    const redisDuration = (Date.now() - startTime) / 1000;
    this.metricsService.redisOperationDuration.observe({ operation: 'zadd' }, redisDuration);

    return gameState;
  }

  private async updateLeaderboard(userId: string, score: number, level: number): Promise<void> {
    // Store score for reference (can be used for tie-breaking)
    const scoreLeaderboardKey = 'leaderboard:global:score';
    await this.redis.zadd(scoreLeaderboardKey, score, userId);

    // Store level for ranking (primary ranking by level)
    // Use a large multiplier to ensure level is primary, score is secondary for tie-breaking
    // Formula: level * 1000000 + score (ensures level is primary sort key)
    const levelLeaderboardKey = 'leaderboard:global:level';
    const compositeScore = level * 1000000 + score;
    await this.redis.zadd(levelLeaderboardKey, compositeScore, userId);
  }
}
