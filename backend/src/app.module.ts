import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TerminusModule } from '@nestjs/terminus';
import { AppController } from './app.controller';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { GameModule } from './game/game.module';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { MetricsModule } from './metrics/metrics.module';
import { RedisModule } from './common/redis/redis.module';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { User } from './auth/entities/user.entity';
import { GameState } from './game/entities/game-state.entity';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
        }),
        TypeOrmModule.forRoot({
            type: 'postgres',
            host: process.env.DATABASE_HOST || 'postgres',
            port: parseInt(process.env.DATABASE_PORT || '5432'),
            username: process.env.DATABASE_USER || 'idlecloud',
            password: process.env.DATABASE_PASSWORD || 'idlecloud123',
            database: process.env.DATABASE_NAME || 'idlecloud_db',
            entities: [User, GameState],
            synchronize: process.env.NODE_ENV !== 'production',
            logging: process.env.NODE_ENV === 'development',
        }),
        TerminusModule,
        RedisModule,
        MetricsModule,
        HealthModule,
        AuthModule,
        GameModule,
        LeaderboardModule,
    ],
    controllers: [AppController],
    providers: [
        {
            provide: APP_INTERCEPTOR,
            useClass: LoggingInterceptor,
        },
    ],
})
export class AppModule { }
