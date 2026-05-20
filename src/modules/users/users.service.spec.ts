// =============================================================================
// UsersService 단위 테스트 (Vitest)
// =============================================================================
import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { User } from '@/database/schema';
import { toPublicId } from '@/types/branded';
import { mapUserRowToResponse } from './dto/user-response.schema';
import type { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

/** mapUserRowToResponse(z.uuid)·z.iso 에 맞춘 테스트용 UUID */
const SAMPLE_USER_UUID = '01900000-0000-7000-a000-000000000001';

function userFixture(override: Partial<User> = {}): User {
  return {
    internalId: BigInt(1),
    id: toPublicId(SAMPLE_USER_UUID),
    email: 'fixture@test.com',
    name: null,
    displayName: null,
    username: null,
    role: 'user',
    status: 'active',
    emailVerified: false,
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    deletedAt: null,
    ...override,
  } as User;
}

// UsersRepository mock
const mockRepo = {
  findAll: vi.fn(),
  findById: vi.fn(),
  findByEmail: vi.fn(),
  create: vi.fn(),
  softDelete: vi.fn(),
} satisfies Partial<UsersRepository>;

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UsersService(mockRepo as unknown as UsersRepository);
  });

  describe('findAll', () => {
    it('유저 목록을 반환한다', async () => {
      const rows = [
        userFixture({
          id: toPublicId('01900000-0000-7000-a000-000000000002'),
          email: 'two@test.com',
        }),
      ];
      mockRepo.findAll.mockResolvedValue(rows);

      const result = await service.findAll();
      expect(result).toEqual(rows.map(mapUserRowToResponse));
      expect(mockRepo.findAll).toHaveBeenCalledOnce();
    });
  });

  describe('findOne', () => {
    it('존재하는 유저를 반환한다', async () => {
      const row = userFixture();
      mockRepo.findById.mockResolvedValue(row);

      const result = await service.findOne(SAMPLE_USER_UUID);
      expect(result).toEqual(mapUserRowToResponse(row));
    });

    it('존재하지 않으면 NotFoundException을 던진다', async () => {
      mockRepo.findById.mockResolvedValue(undefined);
      await expect(service.findOne('01900000-0000-7000-a000-000000000099')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('이메일 중복 시 ConflictException을 던진다', async () => {
      mockRepo.findByEmail.mockResolvedValue(userFixture({ email: 'dup@test.com' }));
      await expect(service.create({ email: 'dup@test.com' })).rejects.toThrow(ConflictException);
    });

    it('새 유저를 생성하고 반환한다', async () => {
      mockRepo.findByEmail.mockResolvedValue(undefined);
      const row = userFixture({
        id: toPublicId('01900000-0000-7000-a000-000000000003'),
        email: 'new@test.com',
      });
      mockRepo.create.mockResolvedValue(row);

      const result = await service.create({ email: 'new@test.com' });
      expect(result).toEqual(mapUserRowToResponse(row));
      expect(mockRepo.create).toHaveBeenCalledWith({
        email: 'new@test.com',
        displayName: undefined,
      });
    });
  });
});
