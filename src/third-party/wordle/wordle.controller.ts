import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Delete,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import {
  WordleService,
  GameSession,
  GuessResult,
  WordleAttempt,
} from './wordle.service';
import {
  DailyGuessDto,
  RandomGuessDto,
  WordGuessDto,
  WordleGameResult,
} from './dto/wordle.dto';

interface CreateGameDto {
  sessionId: string;
  targetWord?: string;
}

interface MakeGuessDto {
  word: string;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

@Controller('wordle')
export class WordleController {
  constructor(private readonly wordleService: WordleService) {}

  @Post('game')
  async createGame(
    @Body() dto: CreateGameDto,
  ): Promise<ApiResponse<GameSession>> {
    try {
      if (!dto.sessionId) {
        throw new HttpException(
          'Session ID is required',
          HttpStatus.BAD_REQUEST,
        );
      }

      // Check if game already exists
      const existingGame = await this.wordleService.getGameSession(
        dto.sessionId,
      );
      if (existingGame) {
        return {
          success: true,
          data: existingGame,
          message: 'Game session already exists',
        };
      }

      const gameSession = await this.wordleService.createNewGame(
        dto.sessionId,
        dto.targetWord,
      );

      return {
        success: true,
        data: gameSession,
        message: 'New Wordle game created successfully',
      };
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to create game',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('game/:sessionId')
  async getGame(
    @Param('sessionId') sessionId: string,
  ): Promise<ApiResponse<GameSession>> {
    try {
      const gameSession = await this.wordleService.getGameSession(sessionId);

      if (!gameSession) {
        throw new HttpException('Game session not found', HttpStatus.NOT_FOUND);
      }

      return {
        success: true,
        data: gameSession,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        'Failed to retrieve game session',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('game/:sessionId/guess')
  async makeGuess(
    @Param('sessionId') sessionId: string,
    @Body() dto: MakeGuessDto,
  ): Promise<ApiResponse<GuessResult>> {
    try {
      if (!dto.word) {
        throw new HttpException('Word is required', HttpStatus.BAD_REQUEST);
      }

      if (dto.word.length !== 5) {
        throw new HttpException(
          'Word must be exactly 5 letters',
          HttpStatus.BAD_REQUEST,
        );
      }

      if (!/^[A-Za-z]+$/.test(dto.word)) {
        throw new HttpException(
          'Word must contain only letters',
          HttpStatus.BAD_REQUEST,
        );
      }

      const result = await this.wordleService.makeGuess(sessionId, dto.word);

      return {
        success: true,
        data: result,
        message: result.isCorrect
          ? 'Congratulations! You won!'
          : result.gameCompleted
            ? 'Game over!'
            : 'Good guess!',
      };
    } catch (error) {
      if (error.message.includes('not found')) {
        throw new HttpException('Game session not found', HttpStatus.NOT_FOUND);
      }
      if (error.message.includes('not active')) {
        throw new HttpException(
          'Game session is not active',
          HttpStatus.BAD_REQUEST,
        );
      }
      if (error.message.includes('already used')) {
        throw new HttpException('Word already used', HttpStatus.BAD_REQUEST);
      }

      throw new HttpException(
        error.message || 'Failed to process guess',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  @Get('game/:sessionId/suggestion')
  async getAISuggestion(
    @Param('sessionId') sessionId: string,
  ): Promise<ApiResponse<{ word: string }>> {
    try {
      const suggestion = await this.wordleService.getAISuggestion(sessionId);

      return {
        success: true,
        data: { word: suggestion },
        message: 'AI suggestion generated',
      };
    } catch (error) {
      if (error.message.includes('not found')) {
        throw new HttpException('Game session not found', HttpStatus.NOT_FOUND);
      }
      if (error.message.includes('not active')) {
        throw new HttpException(
          'Game session is not active',
          HttpStatus.BAD_REQUEST,
        );
      }

      throw new HttpException(
        'Failed to generate AI suggestion',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('game/:sessionId/history')
  async getGameHistory(
    @Param('sessionId') sessionId: string,
  ): Promise<ApiResponse<WordleAttempt[]>> {
    try {
      const history = await this.wordleService.getGameHistory(sessionId);

      return {
        success: true,
        data: history,
      };
    } catch (error) {
      throw new HttpException(
        'Failed to retrieve game history',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete('game/:sessionId')
  async deleteGame(
    @Param('sessionId') sessionId: string,
  ): Promise<ApiResponse<{ deleted: boolean }>> {
    try {
      const deleted = await this.wordleService.deleteGame(sessionId);

      return {
        success: true,
        data: { deleted },
        message: deleted ? 'Game deleted successfully' : 'Game not found',
      };
    } catch (error) {
      throw new HttpException(
        'Failed to delete game',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('games/active')
  async getActiveGames(): Promise<
    ApiResponse<{ games: string[]; count: number }>
  > {
    try {
      const activeGames = await this.wordleService.getActiveGames();

      return {
        success: true,
        data: {
          games: activeGames,
          count: activeGames.length,
        },
      };
    } catch (error) {
      throw new HttpException(
        'Failed to retrieve active games',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('game/:sessionId/reset')
  async resetGame(
    @Param('sessionId') sessionId: string,
  ): Promise<ApiResponse<GameSession>> {
    try {
      // Delete existing game
      await this.wordleService.deleteGame(sessionId);

      // Create new game with same session ID
      const newGame = await this.wordleService.createNewGame(sessionId);

      return {
        success: true,
        data: newGame,
        message: 'Game reset successfully',
      };
    } catch (error) {
      throw new HttpException(
        'Failed to reset game',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // External Wordle API Endpoints
  @Post('external/daily')
  async playDailyWordle(
    @Body() dto: DailyGuessDto,
  ): Promise<ApiResponse<WordleGameResult>> {
    try {
      const result = await this.wordleService.playDailyWordle(dto.guess);
      return {
        success: true,
        data: result,
        message: result.isComplete ? 'Word guessed correctly!' : 'Keep trying!',
      };
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to play daily Wordle',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('external/random')
  async playRandomWordle(
    @Body() dto: RandomGuessDto,
  ): Promise<ApiResponse<WordleGameResult>> {
    try {
      const result = await this.wordleService.playRandomWordle(
        dto.guess,
        dto.seed,
      );
      return {
        success: true,
        data: result,
        message: result.isComplete ? 'Word guessed correctly!' : 'Keep trying!',
      };
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to play random Wordle',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('external/word/:word')
  async playWordWordle(
    @Param('word') word: string,
    @Body() dto: { guess: string },
  ): Promise<ApiResponse<WordleGameResult>> {
    try {
      if (!word || word.length !== 5) {
        throw new HttpException(
          'Target word must be exactly 5 characters',
          HttpStatus.BAD_REQUEST,
        );
      }

      if (!dto.guess || dto.guess.length !== 5) {
        throw new HttpException(
          'Guess must be exactly 5 characters',
          HttpStatus.BAD_REQUEST,
        );
      }

      const result = await this.wordleService.playWordWordle(word, dto.guess);
      return {
        success: true,
        data: result,
        message: result.isComplete ? 'Word guessed correctly!' : 'Keep trying!',
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        error.message || 'Failed to play word Wordle',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // AI-powered external API game
  @Post('external/ai/:sessionId/daily')
  async playAIDailyGame(@Param('sessionId') sessionId: string): Promise<
    ApiResponse<{
      gameSession: GameSession;
      currentResult: WordleGameResult;
      aiSuggestion?: string;
    }>
  > {
    try {
      const result = await this.wordleService.playAIGameWithExternalAPI(
        sessionId,
        'daily',
      );
      return {
        success: true,
        data: result,
        message: result.currentResult.isComplete
          ? 'AI solved the daily Wordle!'
          : `AI guessed: ${result.currentResult.guess}`,
      };
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to play AI daily game',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('external/ai/:sessionId/random')
  async playAIRandomGame(
    @Param('sessionId') sessionId: string,
    @Body() dto: { seed?: number },
  ): Promise<
    ApiResponse<{
      gameSession: GameSession;
      currentResult: WordleGameResult;
      aiSuggestion?: string;
    }>
  > {
    try {
      const result = await this.wordleService.playAIGameWithExternalAPI(
        sessionId,
        'random',
        undefined,
        dto.seed,
      );
      return {
        success: true,
        data: result,
        message: result.currentResult.isComplete
          ? 'AI solved the random Wordle!'
          : `AI guessed: ${result.currentResult.guess}`,
      };
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to play AI random game',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('external/ai/:sessionId/word/:targetWord')
  async playAIWordGame(
    @Param('sessionId') sessionId: string,
    @Param('targetWord') targetWord: string,
  ): Promise<
    ApiResponse<{
      gameSession: GameSession;
      currentResult: WordleGameResult;
      aiSuggestion?: string;
    }>
  > {
    try {
      if (!targetWord || targetWord.length !== 5) {
        throw new HttpException(
          'Target word must be exactly 5 characters',
          HttpStatus.BAD_REQUEST,
        );
      }

      const result = await this.wordleService.playAIGameWithExternalAPI(
        sessionId,
        'word',
        targetWord,
      );
      return {
        success: true,
        data: result,
        message: result.currentResult.isComplete
          ? `AI solved the word "${targetWord}"!`
          : `AI guessed: ${result.currentResult.guess}`,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        error.message || 'Failed to play AI word game',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('health')
  async healthCheck(): Promise<
    ApiResponse<{ status: string; timestamp: string }>
  > {
    return {
      success: true,
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
      },
      message: 'Wordle service is running',
    };
  }
}
