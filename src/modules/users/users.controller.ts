// =============================================================================
// UsersController: REST API 엔드포인트
// GET    /api/v1/users
// GET    /api/v1/users/:id
// POST   /api/v1/users
// DELETE /api/v1/users/:id
// =============================================================================
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import {
  ApiProblemResponses,
  ApiStandardErrors,
} from '@/common/swagger/decorators/api-problem-responses.decorator';
import { PublicIdParamDto } from '@/common/swagger/public-id-param.schema';
import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.schema';
import { UsersService } from './users.service';

const USERS_V1 = '/api/v1/users';
const USER_BY_ID_V1 = `${USERS_V1}/{id}`;

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ZodResponse({ status: HttpStatus.OK, description: '유저 목록 조회', type: [UserResponseDto] })
  @ApiStandardErrors({ method: 'GET', path: USERS_V1 })
  @ApiOperation({ summary: '유저 목록 조회' })
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  @ZodResponse({
    status: HttpStatus.OK,
    description: '유저 단건 조회 (PublicId)',
    type: UserResponseDto,
  })
  @ApiProblemResponses({ method: 'GET', path: USER_BY_ID_V1 }, 404)
  @ApiOperation({ summary: '유저 단건 조회 (id)' })
  findOne(@Param() params: PublicIdParamDto) {
    return this.usersService.findOne(params.id);
  }

  @Post()
  @ZodResponse({ status: HttpStatus.CREATED, description: '유저 생성', type: UserResponseDto })
  @ApiProblemResponses({ method: 'POST', path: USERS_V1 }, 400, 409)
  @ApiOperation({ summary: '유저 생성' })
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiResponse({ status: 204, description: '소프트 딜리트 완료 (본문 없음)' })
  @ApiProblemResponses({ method: 'DELETE', path: USER_BY_ID_V1 }, 404)
  @ApiOperation({ summary: '유저 삭제 (soft delete)' })
  remove(@Param() params: PublicIdParamDto) {
    return this.usersService.remove(params.id);
  }
}
