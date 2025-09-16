import { Injectable, Logger } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf, Context } from 'telegraf';
import { WordleService } from '../third-party/wordle/wordle.service';
import {
  OpenaiService,
  WordleData,
} from '../third-party/openai/openai.service';
import { RedisService } from '../redis/redis.service';

export interface TelegramGameSession {
  userId: number;
  chatId: number;
  gameType: 'daily' | 'random' | 'word';
  targetWord?: string;
  seed?: number;
  currentAttempt: number;
  maxAttempts: number;
  wordleData: WordleData;
  attempts: TelegramAttempt[];
  isActive: boolean;
  isCompleted: boolean;
  startTime: Date;
  endTime?: Date;
}

export interface TelegramAttempt {
  attempt: number;
  word: string;
  results: Array<{
    slot: number;
    letter: string;
    result: 'correct' | 'present' | 'absent';
  }>;
  timestamp: Date;
}

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private readonly SESSION_TTL = 24 * 60 * 60; // 24 hours

  constructor(
    @InjectBot() private readonly bot: Telegraf<Context>,
    private readonly wordleService: WordleService,
    private readonly openaiService: OpenaiService,
    private readonly redisService: RedisService,
  ) {}

  async sendMessage(
    chatId: number,
    text: string,
    extra?: Record<string, any>,
  ): Promise<void> {
    try {
      await this.bot.telegram.sendMessage(chatId, text, {
        parse_mode: 'HTML' as const,
        ...extra,
      });
    } catch (error) {
      this.logger.error(`Failed to send message to ${chatId}:`, error);
    }
  }

  async sendGameStatus(
    chatId: number,
    session: TelegramGameSession,
    currentGuess?: string,
    results?: Array<{
      slot: number;
      guess: string;
      result: 'correct' | 'present' | 'absent';
    }>,
  ): Promise<void> {
    const gameTypeEmoji = {
      daily: '📅',
      random: '🎲',
      word: '🎯',
    };

    const emoji = gameTypeEmoji[session.gameType];
    let message = `${emoji} <b>Wordle AI Bot - ${session.gameType.toUpperCase()} Game</b>\n\n`;

    if (session.gameType === 'word' && session.targetWord) {
      message += `🎯 Target: <code>${session.targetWord.toUpperCase()}</code>\n`;
    }
    if (session.gameType === 'random' && session.seed !== undefined) {
      message += `🎲 Seed: <code>${session.seed}</code>\n`;
    }

    // Show current attempt number (the one being played)
    const displayAttempt =
      session.attempts.length > 0 ? session.attempts.length : 1;
    message += `📊 Attempt: <b>${displayAttempt}/${session.maxAttempts}</b>\n`;

    if (currentGuess && results) {
      message += `\n🤖 AI Guess: <b>${currentGuess.toUpperCase()}</b>\n`;
      message += '📋 Results:\n';

      let visualResult = '';
      results.forEach((result) => {
        const statusEmoji = {
          correct: '🟩',
          present: '🟨',
          absent: '⬜',
        } as const;
        visualResult += statusEmoji[result.result];
      });
      message += `${visualResult}\n`;

      results.forEach((result, index) => {
        const statusText = {
          correct: 'Correct',
          present: 'Present',
          absent: 'Absent',
        } as const;
        message += `${index + 1}. <b>${result.guess.toUpperCase()}</b> - ${statusText[result.result]}\n`;
      });
    }

    // Game state info
    if (session.wordleData.absentLetters.length > 0) {
      message += `\n❌ Absent: <code>${session.wordleData.absentLetters.join(', ')}</code>\n`;
    }

    if (Object.keys(session.wordleData.correctPositions).length > 0) {
      const correct = Object.entries(session.wordleData.correctPositions)
        .map(([pos, letter]) => `${parseInt(pos) + 1}:${letter}`)
        .join(', ');
      message += `✅ Correct: <code>${correct}</code>\n`;
    }

    if (Object.keys(session.wordleData.presentLetters).length > 0) {
      const present = Object.entries(session.wordleData.presentLetters)
        .map(
          ([letter, positions]) =>
            `${letter}:${(positions as number[]).map((p) => p + 1).join(',')}`,
        )
        .join(', ');
      message += `🟨 Present: <code>${present}</code>\n`;
    }

    if (session.wordleData.nextWord) {
      message += `\n🎯 Next AI Suggestion: <b>${session.wordleData.nextWord}</b>\n`;
    }

    if (session.isCompleted) {
      if (session.wordleData.isCompleted) {
        message += '\n🎉 <b>CONGRATULATIONS! AI SOLVED THE WORDLE!</b> 🎉';
      } else {
        message += "\n😔 <b>Game Over! AI couldn't solve it in 6 attempts.</b>";
      }

      const duration = session.endTime
        ? Math.round(
            (session.endTime.getTime() - session.startTime.getTime()) / 1000,
          )
        : 0;
      message += `\n⏱️ Duration: ${duration}s`;
    }

    await this.sendMessage(chatId, message);
  }

  async getGameSession(userId: number): Promise<TelegramGameSession | null> {
    return await this.redisService.getObject<TelegramGameSession>(
      `telegram:game:${userId}`,
    );
  }

  async saveGameSession(session: TelegramGameSession): Promise<void> {
    await this.redisService.setObjectWithExpiry(
      `telegram:game:${session.userId}`,
      session,
      this.SESSION_TTL,
    );
  }

  async deleteGameSession(userId: number): Promise<void> {
    await this.redisService.del(`telegram:game:${userId}`);
  }

  createGameSession(
    userId: number,
    chatId: number,
    gameType: 'daily' | 'random' | 'word',
    targetWord?: string,
    seed?: number,
  ): TelegramGameSession {
    return {
      userId,
      chatId,
      gameType,
      targetWord: targetWord?.toUpperCase(),
      seed,
      currentAttempt: 1,
      maxAttempts: 6,
      wordleData: {
        absentLetters: [],
        correctPositions: {},
        presentLetters: {},
        usedWords: [],
        currentAttempt: 1,
        nextWord: 'STARE', // Starting word
        isCompleted: false,
      },
      attempts: [],
      isActive: true,
      isCompleted: false,
      startTime: new Date(),
    };
  }

  formatGameHistory(session: TelegramGameSession): string {
    if (session.attempts.length === 0) {
      return 'No attempts yet.';
    }

    let message = `📊 <b>Game History (${session.gameType.toUpperCase()})</b>\n\n`;

    session.attempts.forEach((attempt) => {
      message += `<b>Attempt ${attempt.attempt}:</b> ${attempt.word}\n`;
      let visual = '';
      attempt.results.forEach((result) => {
        const emoji = {
          correct: '🟩',
          present: '🟨',
          absent: '⬜',
        };
        visual += emoji[result.result];
      });
      message += `${visual}\n\n`;
    });

    return message;
  }
}
