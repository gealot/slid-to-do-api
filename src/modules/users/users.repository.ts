// =============================================================================
// UsersRepository: DB 접근 계층
// Service ↔ DB 사이 추상화. 쿼리 로직만 포함.
// =============================================================================
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';

import { nowDate } from '@/common/utils';
import { DB } from '@/database/database.token';
import type { DrizzleDB, DrizzleTx } from '@/database/drizzle.service';
import { type NewUser, type User, users } from '@/database/schema';
import { toPublicId } from '@/types/branded';

@Injectable()
export class UsersRepository {
  constructor(@Inject(DB) private readonly db: DrizzleDB) {}

  async findAll(): Promise<User[]> {
    return this.db.select().from(users).where(isNull(users.deletedAt)); // soft delete 필터
  }

  async findById(id: string): Promise<User | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, toPublicId(id)), isNull(users.deletedAt)))
      .limit(1);
    return user;
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);
    return user;
  }

  async findByUsername(username: string): Promise<User | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.username, username), isNull(users.deletedAt)))
      .limit(1);
    return user;
  }

  async create(data: NewUser, tx?: DrizzleTx): Promise<User> {
    const executor = tx ?? this.db;
    const [user] = await executor.insert(users).values(data).returning();
    return user;
  }

  async softDelete(id: string): Promise<void> {
    await this.db
      .update(users)
      .set({ deletedAt: nowDate() })
      .where(eq(users.id, toPublicId(id)));
  }
}
