import { Controller, Get, Post, Body, Param, Delete } from '@nestjs/common';
import { RedisService } from './redis.service';

interface SetValueDto {
  key: string;
  value: string;
  ttl?: number;
}

@Controller('redis')
export class RedisController {
  constructor(private readonly redisService: RedisService) {}

  @Post('set')
  async setValue(
    @Body() dto: SetValueDto,
  ): Promise<{ success: boolean; result: string | null }> {
    const result = await this.redisService.set(dto.key, dto.value, dto.ttl);
    return { success: true, result };
  }

  @Get(':key')
  async getValue(
    @Param('key') key: string,
  ): Promise<{ key: string; value: string | null }> {
    const value = await this.redisService.get(key);
    return { key, value };
  }

  @Delete(':key')
  async deleteValue(
    @Param('key') key: string,
  ): Promise<{ success: boolean; deleted: number }> {
    const deleted = await this.redisService.del(key);
    return { success: true, deleted };
  }

  @Get('exists/:key')
  async checkExists(
    @Param('key') key: string,
  ): Promise<{ key: string; exists: boolean }> {
    const exists = await this.redisService.exists(key);
    return { key, exists: exists > 0 };
  }

  @Post('hash/set')
  async setHashValue(
    @Body() dto: { key: string; field: string; value: string },
  ): Promise<{ success: boolean }> {
    await this.redisService.hSet(dto.key, dto.field, dto.value);
    return { success: true };
  }

  @Get('hash/:key/:field')
  async getHashValue(
    @Param('key') key: string,
    @Param('field') field: string,
  ): Promise<{ key: string; field: string; value: string | undefined }> {
    const value = await this.redisService.hGet(key, field);
    return { key, field, value };
  }

  @Get('hash/:key')
  async getAllHashValues(
    @Param('key') key: string,
  ): Promise<{ key: string; values: Record<string, string> }> {
    const values = await this.redisService.hGetAll(key);
    return { key, values };
  }
}
