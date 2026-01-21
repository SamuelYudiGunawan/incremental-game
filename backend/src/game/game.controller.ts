import { Controller, Get, Post, Body, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import { GameService } from './game.service';
import { UpdateScoreDto } from './dto/update-score.dto';
import { UpgradeLevelDto } from './dto/upgrade-level.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('game')
@UseGuards(JwtAuthGuard)
export class GameController {
  constructor(private readonly gameService: GameService) {}

  @Get('state')
  async getGameState(@Request() req) {
    return this.gameService.getGameState(req.user.userId);
  }

  @Post('update-score')
  @HttpCode(HttpStatus.OK)
  async updateScore(@Request() req, @Body() updateScoreDto: UpdateScoreDto) {
    return this.gameService.updateScore(req.user.userId, updateScoreDto);
  }

  @Post('upgrade-level')
  @HttpCode(HttpStatus.OK)
  async upgradeLevel(@Request() req, @Body() upgradeLevelDto: UpgradeLevelDto) {
    return this.gameService.upgradeLevel(req.user.userId);
  }
}
