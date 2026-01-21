import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { LeaderboardService } from './leaderboard.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('leaderboard')
export class LeaderboardController {
  constructor(private readonly leaderboardService: LeaderboardService) {}

  @Get()
  async getLeaderboard(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 100;
    return this.leaderboardService.getLeaderboard(limitNum);
  }

  @Get('my-rank')
  @UseGuards(JwtAuthGuard)
  async getMyRank(@Request() req) {
    const rank = await this.leaderboardService.getUserRank(req.user.userId);
    const score = await this.leaderboardService.getUserScore(req.user.userId);
    return {
      rank,
      score,
      userId: req.user.userId,
    };
  }
}
