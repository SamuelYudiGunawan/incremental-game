import {
  Entity,
  PrimaryColumn,
  Column,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';

@Entity('game_states')
export class GameState {
  @PrimaryColumn('uuid')
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'bigint', default: 0 })
  score: number;

  @Column({ type: 'int', default: 1 })
  level: number;

  @Column({ type: 'jsonb', default: {} })
  resources: Record<string, any>;

  @UpdateDateColumn()
  lastUpdated: Date;
}
