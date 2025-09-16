import { Injectable, Logger, UseFilters } from '@nestjs/common';
import { Update, Start, Help, Command, Ctx, Message } from 'nestjs-telegraf';
import { Context } from 'telegraf';
import {
  TelegramService,
  TelegramGameSession,
  TelegramAttempt,
} from './telegram.service';
import { WordleService } from '../third-party/wordle/wordle.service';
import { OpenaiService } from '../third-party/openai/openai.service';
import { TelegramExceptionFilter } from './filters/telegram-exception.filter';

@Update()
@UseFilters(TelegramExceptionFilter)
@Injectable()
export class BotUpdateHandler {
  private readonly logger = new Logger(BotUpdateHandler.name);

  constructor(
    private readonly telegramService: TelegramService,
    private readonly wordleService: WordleService,
    private readonly openaiService: OpenaiService,
  ) {}

  @Start()
  async start(@Ctx() ctx: Context): Promise<void> {
    const welcomeMessage = `
🎮 <b>Chào mừng đến với Wordle AI Bot!</b>

🤖 Bot này sử dụng GPT-5 để chơi Wordle tự động!

📋 <b>Các lệnh available:</b>

🎯 <b>/play_daily</b> - Chơi Daily Wordle
🎲 <b>/play_random [seed]</b> - Chơi Random Wordle (với seed tùy chọn)
🎪 <b>/play_word [từ]</b> - AI đoán từ bạn chỉ định

📊 <b>/status</b> - Xem trạng thái game hiện tại
📈 <b>/history</b> - Xem lịch sử attempts
🛑 <b>/stop</b> - Dừng game hiện tại
❓ <b>/help</b> - Hiển thị hướng dẫn

<i>Bot sẽ tự động chơi và cập nhật realtime cho bạn!</i>
`;

    await ctx.reply(welcomeMessage, { parse_mode: 'HTML' });
  }

  @Help()
  async help(@Ctx() ctx: Context): Promise<void> {
    const helpMessage = `
📖 <b>Hướng dẫn sử dụng Wordle AI Bot:</b>

🎯 <b>Daily Wordle:</b>
<code>/play_daily</code>
- Chơi từ daily hiện tại

🎲 <b>Random Wordle:</b>
<code>/play_random</code> - Random hoàn toàn
<code>/play_random 42</code> - Với seed cố định

🎪 <b>Word Wordle:</b>
<code>/play_word apple</code> - AI đoán từ "apple"
<code>/play_word plane</code> - AI đoán từ "plane"

⚡ <b>Game Flow:</b>
1. Bot bắt đầu với từ "STARE"
2. Phân tích kết quả từ API
3. GPT-5 đưa ra gợi ý tiếp theo
4. Lặp lại cho đến khi giải được hoặc hết 6 lượt

📊 <b>Thông tin game:</b>
- ✅ Correct: Đúng vị trí
- 🟨 Present: Có trong từ nhưng sai vị trí  
- ❌ Absent: Không có trong từ

<i>Chúc bạn chơi vui vẻ! 🎮</i>
`;

    await ctx.reply(helpMessage, { parse_mode: 'HTML' });
  }

  @Command('play_daily')
  async playDaily(@Ctx() ctx: Context): Promise<void> {
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;

    if (!userId || !chatId) {
      await ctx.reply('❌ Không thể xác định user ID!');
      return;
    }

    // Check existing game
    const existingSession = await this.telegramService.getGameSession(userId);
    if (existingSession && existingSession.isActive) {
      await ctx.reply(
        '⚠️ Bạn đang có game đang chơi! Sử dụng /stop để dừng game hiện tại.',
      );
      return;
    }

    // Create new game session
    const session = this.telegramService.createGameSession(
      userId,
      chatId,
      'daily',
    );
    await this.telegramService.saveGameSession(session);

    this.logger.log(`🎮 User ${userId} started Daily Wordle game`);
    await ctx.reply(
      '🎮 Bắt đầu Daily Wordle!\n🤖 AI sẽ bắt đầu với từ "STARE"...',
    );

    // Start game flow
    await this.playGameRound(session);
  }

  @Command('play_random')
  async playRandom(
    @Ctx() ctx: Context,
    @Message() message: any,
  ): Promise<void> {
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;

    if (!userId || !chatId) {
      await ctx.reply('❌ Không thể xác định user ID!');
      return;
    }

    // Parse seed from command
    const text = message.text || '';
    const args = text.split(' ').slice(1);
    let seed: number | undefined;

    if (args.length > 0) {
      const seedValue = parseInt(args[0]);
      if (!isNaN(seedValue)) {
        seed = seedValue;
      }
    }

    // Check existing game
    const existingSession = await this.telegramService.getGameSession(userId);
    if (existingSession && existingSession.isActive) {
      await ctx.reply(
        '⚠️ Bạn đang có game đang chơi! Sử dụng /stop để dừng game hiện tại.',
      );
      return;
    }

    // Create new game session
    const session = this.telegramService.createGameSession(
      userId,
      chatId,
      'random',
      undefined,
      seed,
    );
    await this.telegramService.saveGameSession(session);

    this.logger.log(
      `🎲 User ${userId} started Random Wordle game (seed: ${seed})`,
    );
    const seedText = seed !== undefined ? ` (seed: ${seed})` : ' (random)';
    await ctx.reply(
      `🎲 Bắt đầu Random Wordle${seedText}!\n🤖 AI sẽ bắt đầu với từ "STARE"...`,
    );

    // Start game flow
    await this.playGameRound(session);
  }

  @Command('play_word')
  async playWord(@Ctx() ctx: Context, @Message() message: any): Promise<void> {
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;

    if (!userId || !chatId) {
      await ctx.reply('❌ Không thể xác định user ID!');
      return;
    }

    // Parse target word from command
    const text = message.text || '';
    const args = text.split(' ').slice(1);

    if (args.length === 0) {
      await ctx.reply(
        '❌ Vui lòng nhập từ cần đoán!\nVí dụ: <code>/play_word apple</code>',
        { parse_mode: 'HTML' },
      );
      return;
    }

    const targetWord = args[0].toLowerCase();
    if (targetWord.length !== 5 || !/^[a-z]+$/.test(targetWord)) {
      await ctx.reply(
        '❌ Từ phải có đúng 5 chữ cái và chỉ chứa ký tự alphabet!',
      );
      return;
    }

    // Check existing game
    const existingSession = await this.telegramService.getGameSession(userId);
    if (existingSession && existingSession.isActive) {
      await ctx.reply(
        '⚠️ Bạn đang có game đang chơi! Sử dụng /stop để dừng game hiện tại.',
      );
      return;
    }

    // Create new game session
    const session = this.telegramService.createGameSession(
      userId,
      chatId,
      'word',
      targetWord,
    );
    await this.telegramService.saveGameSession(session);

    this.logger.log(
      `🎯 User ${userId} started Word Wordle game with target: ${targetWord.toUpperCase()}`,
    );
    await ctx.reply(
      `🎯 Bắt đầu Word Wordle với từ "${targetWord.toUpperCase()}"!\n🤖 AI sẽ bắt đầu với từ "STARE"...`,
    );

    // Start game flow
    await this.playGameRound(session);
  }

  @Command('status')
  async status(@Ctx() ctx: Context): Promise<void> {
    const userId = ctx.from?.id;
    if (!userId) {
      await ctx.reply('❌ Không thể xác định user ID!');
      return;
    }

    const session = await this.telegramService.getGameSession(userId);
    if (!session) {
      await ctx.reply(
        '❌ Không có game nào đang chạy! Sử dụng /play_daily, /play_random hoặc /play_word để bắt đầu.',
      );
      return;
    }

    await this.telegramService.sendGameStatus(ctx.chat!.id, session);
  }

  @Command('history')
  async history(@Ctx() ctx: Context): Promise<void> {
    const userId = ctx.from?.id;
    if (!userId) {
      await ctx.reply('❌ Không thể xác định user ID!');
      return;
    }

    const session = await this.telegramService.getGameSession(userId);
    if (!session) {
      await ctx.reply('❌ Không có game nào để hiển thị lịch sử!');
      return;
    }

    const historyMessage = this.telegramService.formatGameHistory(session);
    await ctx.reply(historyMessage, { parse_mode: 'HTML' });
  }

  @Command('stop')
  async stop(@Ctx() ctx: Context): Promise<void> {
    const userId = ctx.from?.id;
    if (!userId) {
      await ctx.reply('❌ Không thể xác định user ID!');
      return;
    }

    const session = await this.telegramService.getGameSession(userId);
    if (!session || !session.isActive) {
      await ctx.reply('❌ Không có game nào đang chạy!');
      return;
    }

    // Stop the game
    session.isActive = false;
    session.isCompleted = true;
    session.endTime = new Date();
    await this.telegramService.saveGameSession(session);

    await ctx.reply('🛑 Game đã được dừng!');
  }

  private async playGameRound(session: TelegramGameSession): Promise<void> {
    try {
      if (session.currentAttempt > session.maxAttempts || session.isCompleted) {
        this.logger.log(
          `Game ${session.userId} already completed or max attempts reached`,
        );
        return;
      }

      const currentGuess = session.wordleData.nextWord || 'STARE';
      const attemptNumber = session.attempts.length + 1;

      this.logger.log(
        `🎮 Playing round ${attemptNumber}/6 for user ${session.userId} with word: ${currentGuess}`,
      );

      // Notify user that AI is thinking
      if (attemptNumber > 1) {
        await this.telegramService.sendMessage(
          session.chatId,
          `🧠 AI đang suy nghĩ cho lượt ${attemptNumber}/6...`,
        );
      }

      // Call external Wordle API
      this.logger.log(
        `📡 Calling ${session.gameType} Wordle API with guess: ${currentGuess}`,
      );
      let apiResult;
      switch (session.gameType) {
        case 'daily':
          apiResult = await this.wordleService.playDailyWordle(currentGuess);
          this.logger.log(`✅ Daily API response received for ${currentGuess}`);
          break;
        case 'random':
          apiResult = await this.wordleService.playRandomWordle(
            currentGuess,
            session.seed,
          );
          this.logger.log(
            `✅ Random API response received for ${currentGuess} (seed: ${session.seed})`,
          );
          break;
        case 'word':
          if (!session.targetWord)
            throw new Error('Target word required for word game');
          apiResult = await this.wordleService.playWordWordle(
            session.targetWord,
            currentGuess,
          );
          this.logger.log(
            `✅ Word API response received for ${currentGuess} -> ${session.targetWord}`,
          );
          break;
      }

      // Log API results
      const correctCount = apiResult.results.filter(
        (r) => r.result === 'correct',
      ).length;
      const presentCount = apiResult.results.filter(
        (r) => r.result === 'present',
      ).length;
      const absentCount = apiResult.results.filter(
        (r) => r.result === 'absent',
      ).length;
      this.logger.log(
        `📊 Results: ${correctCount} correct, ${presentCount} present, ${absentCount} absent`,
      );

      // Update session with results
      const attempt: TelegramAttempt = {
        attempt: attemptNumber,
        word: currentGuess,
        results: apiResult.results.map((r) => ({
          slot: r.slot,
          letter: r.guess.toUpperCase(),
          result: r.result,
        })),
        timestamp: new Date(),
      };

      session.attempts.push(attempt);

      // Update WordleData for AI
      this.logger.log(
        `🔄 Updating WordleData with results from ${currentGuess}`,
      );
      this.updateWordleDataFromResults(
        session.wordleData,
        currentGuess,
        apiResult.results,
      );
      session.wordleData.usedWords.push(currentGuess);
      session.currentAttempt++;

      // Check if game completed
      const isWon = apiResult.results.every((r) => r.result === 'correct');
      const isGameOver =
        isWon || session.attempts.length >= session.maxAttempts;

      this.logger.log(
        `🏁 Game status: Won=${isWon}, GameOver=${isGameOver}, Attempts=${session.attempts.length}/${session.maxAttempts}`,
      );

      if (isGameOver) {
        session.isActive = false;
        session.isCompleted = true;
        session.wordleData.isCompleted = isWon;
        session.endTime = new Date();
      }

      // Send current status
      await this.telegramService.sendGameStatus(
        session.chatId,
        session,
        currentGuess,
        apiResult.results,
      );

      // Save session
      await this.telegramService.saveGameSession(session);

      // If game not over, get next AI suggestion and continue
      if (!isGameOver) {
        try {
          this.logger.log(`🤖 Getting AI prediction for next attempt...`);
          const aiPrediction =
            await this.openaiService.generateWordlePrediction(
              session.wordleData,
            );
          session.wordleData.nextWord = aiPrediction.nextWord;
          await this.telegramService.saveGameSession(session);

          // Send next suggestion and continue after a delay
          await this.telegramService.sendMessage(
            session.chatId,
            `🤖 AI đang chuẩn bị lượt tiếp theo với từ: <b>${aiPrediction.nextWord}</b>`,
          );

          this.logger.log(`⏰ Waiting 2 seconds before next round...`);
          // Continue with next round after 2 seconds
          setTimeout(() => {
            this.logger.log(
              `▶️ Starting next round for user ${session.userId}`,
            );
            this.playGameRound(session).catch((error) => {
              this.logger.error('❌ Error in next game round:', error);
              this.telegramService.sendMessage(
                session.chatId,
                '❌ Có lỗi xảy ra trong lượt tiếp theo. Game đã dừng.',
              );
            });
          }, 2000);
        } catch (error) {
          this.logger.error('❌ Error getting AI prediction:', error);
          await this.telegramService.sendMessage(
            session.chatId,
            '❌ Không thể lấy gợi ý AI. Game đã dừng.',
          );

          session.isActive = false;
          session.isCompleted = true;
          session.endTime = new Date();
          await this.telegramService.saveGameSession(session);
        }
      } else {
        this.logger.log(
          `🎮 Game completed for user ${session.userId}. Won: ${isWon}`,
        );
      }
    } catch (error) {
      this.logger.error('Error in game round:', error);
      await this.telegramService.sendMessage(
        session.chatId,
        '❌ Có lỗi xảy ra trong game. Vui lòng thử lại!',
      );

      session.isActive = false;
      session.isCompleted = true;
      session.endTime = new Date();
      await this.telegramService.saveGameSession(session);
    }
  }

  private updateWordleDataFromResults(
    wordleData: any,
    word: string,
    results: any[],
  ): void {
    results.forEach((result, index) => {
      const letter = result.guess.toUpperCase();
      const position = result.slot;

      switch (result.result) {
        case 'correct':
          wordleData.correctPositions[position] = letter;
          break;
        case 'present':
          if (!wordleData.presentLetters[letter]) {
            wordleData.presentLetters[letter] = [];
          }
          if (!wordleData.presentLetters[letter].includes(position)) {
            wordleData.presentLetters[letter].push(position);
          }
          break;
        case 'absent':
          if (!wordleData.absentLetters.includes(letter)) {
            wordleData.absentLetters.push(letter);
          }
          break;
      }
    });
  }
}
