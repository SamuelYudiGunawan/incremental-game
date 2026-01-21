import { Injectable, UnauthorizedException, ConflictException, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { MetricsService } from '../metrics/metrics.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    @Inject(forwardRef(() => MetricsService))
    private readonly metricsService: MetricsService,
  ) {}

  async register(registerDto: RegisterDto): Promise<{ accessToken: string; user: { id: string; username: string; email: string } }> {
    const { username, email, password } = registerDto;

    // Check if user exists
    const dbStartTime = Date.now();
    const existingUser = await this.userRepository.findOne({
      where: [{ username }, { email }],
    });
    let dbDuration = (Date.now() - dbStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'findOne' }, dbDuration);

    if (existingUser) {
      throw new ConflictException('Username or email already exists');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user
    const user = this.userRepository.create({
      username,
      email,
      passwordHash,
    });

    const saveStartTime = Date.now();
    const savedUser = await this.userRepository.save(user);
    dbDuration = (Date.now() - saveStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'save' }, dbDuration);

    // Generate JWT
    const accessToken = this.generateToken(savedUser);

    return {
      accessToken,
      user: {
        id: savedUser.id,
        username: savedUser.username,
        email: savedUser.email,
      },
    };
  }

  async login(loginDto: LoginDto): Promise<{ accessToken: string; user: { id: string; username: string; email: string } }> {
    const { username, password } = loginDto;

    const dbStartTime = Date.now();
    const user = await this.userRepository.findOne({
      where: { username },
    });
    const dbDuration = (Date.now() - dbStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'findOne' }, dbDuration);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const accessToken = this.generateToken(user);

    return {
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    };
  }

  async validateUser(userId: string): Promise<User | null> {
    const dbStartTime = Date.now();
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const dbDuration = (Date.now() - dbStartTime) / 1000;
    this.metricsService.databaseQueryDuration.observe({ operation: 'validateUser' }, dbDuration);
    return user;
  }

  private generateToken(user: User): string {
    const payload = { sub: user.id, username: user.username };
    return this.jwtService.sign(payload);
  }
}
