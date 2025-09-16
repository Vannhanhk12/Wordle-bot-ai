import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: RedisClientType;

  constructor() {
    this.client = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      socket: {
        reconnectStrategy: (retries) => Math.min(retries * 50, 1000),
      },
    });

    this.client.on('error', (err) => {
      this.logger.error('Redis Client Error:', err);
    });

    this.client.on('connect', () => {
      this.logger.log('Redis Client Connected');
    });

    this.client.on('ready', () => {
      this.logger.log('Redis Client Ready');
    });

    this.connectToRedis();
  }

  private async connectToRedis(): Promise<void> {
    try {
      await this.client.connect();
    } catch (error) {
      this.logger.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.isOpen) {
      await this.client.quit();
      this.logger.log('Redis connection closed');
    }
  }

  getClient(): RedisClientType {
    return this.client;
  }

  async set(key: string, value: string, ttl?: number): Promise<string | null> {
    try {
      if (ttl) {
        return await this.client.setEx(key, ttl, value);
      }
      return await this.client.set(key, value);
    } catch (error) {
      this.logger.error(`Error setting key ${key}:`, error);
      throw error;
    }
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (error) {
      this.logger.error(`Error getting key ${key}:`, error);
      throw error;
    }
  }

  async del(key: string): Promise<number> {
    try {
      return await this.client.del(key);
    } catch (error) {
      this.logger.error(`Error deleting key ${key}:`, error);
      throw error;
    }
  }

  async exists(key: string): Promise<number> {
    try {
      return await this.client.exists(key);
    } catch (error) {
      this.logger.error(`Error checking existence of key ${key}:`, error);
      throw error;
    }
  }

  async expire(key: string, seconds: number): Promise<boolean> {
    try {
      const result = await this.client.expire(key, seconds);
      return result === 1;
    } catch (error) {
      this.logger.error(`Error setting expiration for key ${key}:`, error);
      throw error;
    }
  }

  async hSet(key: string, field: string, value: string): Promise<number> {
    try {
      return await this.client.hSet(key, field, value);
    } catch (error) {
      this.logger.error(
        `Error setting hash field ${field} in key ${key}:`,
        error,
      );
      throw error;
    }
  }

  async hGet(key: string, field: string): Promise<string | undefined> {
    try {
      const result = await this.client.hGet(key, field);
      return result || undefined;
    } catch (error) {
      this.logger.error(
        `Error getting hash field ${field} from key ${key}:`,
        error,
      );
      throw error;
    }
  }

  async hGetAll(key: string): Promise<Record<string, string>> {
    try {
      return await this.client.hGetAll(key);
    } catch (error) {
      this.logger.error(
        `Error getting all hash fields from key ${key}:`,
        error,
      );
      throw error;
    }
  }

  async setObject<T>(
    key: string,
    obj: T,
    ttl?: number,
  ): Promise<string | null> {
    try {
      const serialized = JSON.stringify(obj);
      return await this.set(key, serialized, ttl);
    } catch (error) {
      this.logger.error(`Error setting object for key ${key}:`, error);
      throw error;
    }
  }

  async getObject<T>(key: string): Promise<T | null> {
    try {
      const serialized = await this.get(key);
      if (!serialized) return null;

      return JSON.parse(serialized) as T;
    } catch (error) {
      this.logger.error(`Error getting object for key ${key}:`, error);
      throw error;
    }
  }

  async updateObject<T>(key: string, updates: Partial<T>): Promise<T | null> {
    try {
      const existing = await this.getObject<T>(key);
      if (!existing) return null;

      const updated = { ...existing, ...updates };
      await this.setObject(key, updated);
      return updated;
    } catch (error) {
      this.logger.error(`Error updating object for key ${key}:`, error);
      throw error;
    }
  }

  async setObjectWithExpiry<T>(
    key: string,
    obj: T,
    seconds: number,
  ): Promise<string | null> {
    try {
      const result = await this.setObject(key, obj);
      await this.expire(key, seconds);
      return result;
    } catch (error) {
      this.logger.error(
        `Error setting object with expiry for key ${key}:`,
        error,
      );
      throw error;
    }
  }

  async getObjectsByPattern<T>(pattern: string): Promise<Record<string, T>> {
    try {
      const keys = await this.client.keys(pattern);
      const results: Record<string, T> = {};

      for (const key of keys) {
        const obj = await this.getObject<T>(key);
        if (obj) results[key] = obj;
      }

      return results;
    } catch (error) {
      this.logger.error(`Error getting objects by pattern ${pattern}:`, error);
      throw error;
    }
  }

  async deleteObjectsByPattern(pattern: string): Promise<number> {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length === 0) return 0;

      return await this.client.del(keys);
    } catch (error) {
      this.logger.error(`Error deleting objects by pattern ${pattern}:`, error);
      throw error;
    }
  }
}
