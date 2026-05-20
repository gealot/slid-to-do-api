// =============================================================================
// UsersService: 비즈니스 로직 계층
// =============================================================================
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import type { User } from '@/database/schema';

import type { CreateUserDto } from './dto/create-user.dto';
import { mapUserRowToResponse, type UserResponse } from './dto/user-response.schema';
import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepo: UsersRepository) {}

  async findAll(): Promise<UserResponse[]> {
    const rows = await this.usersRepo.findAll();
    return rows.map(mapUserRowToResponse);
  }

  async findOne(id: string): Promise<UserResponse> {
    const user = await this.getUserRowOrThrow(id);
    return mapUserRowToResponse(user);
  }

  async create(dto: CreateUserDto): Promise<UserResponse> {
    const exists = await this.usersRepo.findByEmail(dto.email);
    if (exists) throw new ConflictException(`Email ${dto.email} already exists`);
    const row = await this.usersRepo.create({ email: dto.email, displayName: dto.displayName });
    return mapUserRowToResponse(row);
  }

  async remove(id: string): Promise<void> {
    await this.getUserRowOrThrow(id);
    await this.usersRepo.softDelete(id);
  }

  private async getUserRowOrThrow(id: string): Promise<User> {
    const user = await this.usersRepo.findById(id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }
}
