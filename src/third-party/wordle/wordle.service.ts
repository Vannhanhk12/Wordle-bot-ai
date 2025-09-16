import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { OpenaiService, WordleData } from '../openai/openai.service';
import { RedisService } from '../../redis/redis.service';
import { WordleApiResponse, WordleGameResult } from './dto/wordle.dto';
import { firstValueFrom } from 'rxjs';

export interface GameSession {
  id: string;
  wordleData: WordleData;
  targetWord?: string;
  startTime: Date;
  endTime?: Date;
  attempts: WordleAttempt[];
  isActive: boolean;
}

export interface WordleAttempt {
  word: string;
  attempt: number;
  result: LetterResult[];
  timestamp: Date;
}

export interface LetterResult {
  letter: string;
  position: number;
  status: 'correct' | 'present' | 'absent';
}

export interface GuessResult {
  word: string;
  results: LetterResult[];
  isCorrect: boolean;
  gameCompleted: boolean;
  nextSuggestion?: string;
}

@Injectable()
export class WordleService {
  private readonly logger = new Logger(WordleService.name);
  private readonly GAME_SESSION_TTL = 24 * 60 * 60; // 24 hours

  constructor(
    private readonly openaiService: OpenaiService,
    private readonly redisService: RedisService,
    private readonly httpService: HttpService,
  ) {}

  async createNewGame(
    sessionId: string,
    targetWord?: string,
  ): Promise<GameSession> {
    const gameSession: GameSession = {
      id: sessionId,
      wordleData: {
        absentLetters: [],
        correctPositions: {},
        presentLetters: {},
        usedWords: [],
        currentAttempt: 1,
        nextWord: 'CRANE', // Optimal starting word
        isCompleted: false,
      },
      targetWord: targetWord?.toUpperCase(),
      startTime: new Date(),
      attempts: [],
      isActive: true,
    };

    await this.saveGameSession(gameSession);
    this.logger.log(`Created new Wordle game: ${sessionId}`);

    return gameSession;
  }

  async getGameSession(sessionId: string): Promise<GameSession | null> {
    return await this.redisService.getObject<GameSession>(
      `wordle:session:${sessionId}`,
    );
  }

  async makeGuess(sessionId: string, guessWord: string): Promise<GuessResult> {
    const gameSession = await this.getGameSession(sessionId);
    if (!gameSession) {
      throw new Error('Game session not found');
    }

    if (!gameSession.isActive) {
      throw new Error('Game session is not active');
    }

    const word = guessWord.toUpperCase();
    if (word.length !== 5) {
      throw new Error('Word must be exactly 5 letters');
    }

    if (gameSession.wordleData.usedWords.includes(word)) {
      throw new Error('Word already used');
    }

    // Process the guess
    const results = this.processGuess(word, gameSession.targetWord);
    const isCorrect = results.every((r) => r.status === 'correct');

    // Update game state
    this.updateWordleData(gameSession.wordleData, word, results);

    // Add attempt to history
    const attempt: WordleAttempt = {
      word,
      attempt: gameSession.wordleData.currentAttempt,
      result: results,
      timestamp: new Date(),
    };
    gameSession.attempts.push(attempt);

    // Check if game is completed
    const gameCompleted =
      isCorrect || gameSession.wordleData.currentAttempt >= 6;
    if (gameCompleted) {
      gameSession.isActive = false;
      gameSession.endTime = new Date();
      gameSession.wordleData.isCompleted = true;
    } else {
      gameSession.wordleData.currentAttempt++;
    }

    // Get next AI suggestion if game continues
    let nextSuggestion: string | undefined;
    if (!gameCompleted) {
      try {
        const aiPrediction = await this.openaiService.generateWordlePrediction(
          gameSession.wordleData,
        );
        nextSuggestion = aiPrediction.nextWord;
        gameSession.wordleData.nextWord = nextSuggestion;
      } catch (error) {
        this.logger.error('Failed to get AI prediction:', error);
        nextSuggestion = this.getFallbackSuggestion(gameSession.wordleData);
        gameSession.wordleData.nextWord = nextSuggestion;
      }
    }

    // Save updated session
    await this.saveGameSession(gameSession);

    return {
      word,
      results,
      isCorrect,
      gameCompleted,
      nextSuggestion,
    };
  }

  async getAISuggestion(sessionId: string): Promise<string> {
    const gameSession = await this.getGameSession(sessionId);
    if (!gameSession) {
      throw new Error('Game session not found');
    }

    if (!gameSession.isActive) {
      throw new Error('Game session is not active');
    }

    try {
      const aiPrediction = await this.openaiService.generateWordlePrediction(
        gameSession.wordleData,
      );

      // Update session with new suggestion
      gameSession.wordleData.nextWord = aiPrediction.nextWord;
      await this.saveGameSession(gameSession);

      return aiPrediction.nextWord;
    } catch (error) {
      this.logger.error('Failed to get AI suggestion:', error);
      return this.getFallbackSuggestion(gameSession.wordleData);
    }
  }

  private processGuess(guessWord: string, targetWord?: string): LetterResult[] {
    if (!targetWord) {
      // If no target word, simulate based on common patterns
      return this.simulateGuessResult(guessWord);
    }

    const results: LetterResult[] = [];
    const targetLetters = targetWord.split('');
    const guessLetters = guessWord.split('');
    const usedTargetIndices = new Set<number>();

    // First pass: mark correct positions
    for (let i = 0; i < 5; i++) {
      if (guessLetters[i] === targetLetters[i]) {
        results[i] = {
          letter: guessLetters[i],
          position: i,
          status: 'correct',
        };
        usedTargetIndices.add(i);
      }
    }

    // Second pass: mark present/absent
    for (let i = 0; i < 5; i++) {
      if (results[i]) continue; // Already marked as correct

      const letter = guessLetters[i];
      let isPresent = false;

      // Check if letter exists in target at different position
      for (let j = 0; j < 5; j++) {
        if (!usedTargetIndices.has(j) && targetLetters[j] === letter) {
          isPresent = true;
          usedTargetIndices.add(j);
          break;
        }
      }

      results[i] = {
        letter,
        position: i,
        status: isPresent ? 'present' : 'absent',
      };
    }

    return results;
  }

  private simulateGuessResult(guessWord: string): LetterResult[] {
    // Fallback simulation for demo purposes
    return guessWord.split('').map((letter, index) => ({
      letter,
      position: index,
      status: 'absent' as const,
    }));
  }

  private updateWordleData(
    wordleData: WordleData,
    word: string,
    results: LetterResult[],
  ): void {
    wordleData.usedWords.push(word);

    for (const result of results) {
      const { letter, position, status } = result;

      switch (status) {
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
    }
  }

  private getFallbackSuggestion(wordleData: WordleData): string {
    const commonWords = [
      'AROSE',
      'SLATE',
      'CRATE',
      'TRACE',
      'SPACE',
      'PLACE',
      'GRACE',
    ];

    for (const word of commonWords) {
      if (!wordleData.usedWords.includes(word)) {
        return word;
      }
    }

    return 'ABOUT'; // Ultimate fallback
  }

  private async saveGameSession(gameSession: GameSession): Promise<void> {
    await this.redisService.setObjectWithExpiry(
      `wordle:session:${gameSession.id}`,
      gameSession,
      this.GAME_SESSION_TTL,
    );
  }

  async getGameHistory(sessionId: string): Promise<WordleAttempt[]> {
    const gameSession = await this.getGameSession(sessionId);
    return gameSession?.attempts || [];
  }

  async deleteGame(sessionId: string): Promise<boolean> {
    const deleted = await this.redisService.del(`wordle:session:${sessionId}`);
    return deleted > 0;
  }

  async getActiveGames(): Promise<string[]> {
    const games =
      await this.redisService.getObjectsByPattern<GameSession>(
        'wordle:session:*',
      );
    return Object.keys(games).filter((key) => games[key].isActive);
  }

  // External Wordle API Integration
  private readonly WORDLE_API_BASE = 'https://wordle.votee.dev:8000';

  async playDailyWordle(guess: string): Promise<WordleGameResult> {
    try {
      const url = `${this.WORDLE_API_BASE}/daily`;
      const response = await firstValueFrom(
        this.httpService.get<WordleApiResponse[]>(url, {
          params: { guess: guess.toLowerCase() },
        }),
      );

      const results = response.data;
      const isComplete = results.every((r) => r.result === 'correct');

      this.logger.log(`Daily Wordle guess: ${guess}, complete: ${isComplete}`);

      return {
        guess: guess.toUpperCase(),
        results,
        isComplete,
        attempts: 1, // Daily doesn't track attempts
      };
    } catch (error) {
      this.logger.error('Error calling Daily Wordle API:', error);
      throw new HttpException(
        'Failed to call Daily Wordle API',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async playRandomWordle(
    guess: string,
    seed?: number,
  ): Promise<WordleGameResult> {
    try {
      const url = `${this.WORDLE_API_BASE}/random`;
      const params: any = { guess: guess.toLowerCase() };
      if (seed !== undefined) {
        params.seed = seed;
      }

      const response = await firstValueFrom(
        this.httpService.get<WordleApiResponse[]>(url, { params }),
      );

      const results = response.data;
      const isComplete = results.every((r) => r.result === 'correct');

      this.logger.log(
        `Random Wordle guess: ${guess}, seed: ${seed}, complete: ${isComplete}`,
      );

      return {
        guess: guess.toUpperCase(),
        results,
        isComplete,
        attempts: 1, // Random doesn't track attempts
      };
    } catch (error) {
      this.logger.error('Error calling Random Wordle API:', error);
      throw new HttpException(
        'Failed to call Random Wordle API',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async playWordWordle(
    targetWord: string,
    guess: string,
  ): Promise<WordleGameResult> {
    try {
      const url = `${this.WORDLE_API_BASE}/word/${targetWord.toLowerCase()}`;
      const response = await firstValueFrom(
        this.httpService.get<WordleApiResponse[]>(url, {
          params: { guess: guess.toLowerCase() },
        }),
      );

      const results = response.data;
      const isComplete = results.every((r) => r.result === 'correct');

      this.logger.log(
        `Word Wordle target: ${targetWord}, guess: ${guess}, complete: ${isComplete}`,
      );

      return {
        guess: guess.toUpperCase(),
        results,
        isComplete,
        attempts: 1, // Word API doesn't track attempts
      };
    } catch (error) {
      this.logger.error('Error calling Word Wordle API:', error);
      throw new HttpException(
        'Failed to call Word Wordle API',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // Helper method to convert API response to internal WordleData format
  convertApiResponseToWordleData(
    apiResults: WordleApiResponse[],
    usedWords: string[] = [],
    currentAttempt: number = 1,
  ): WordleData {
    const wordleData: WordleData = {
      absentLetters: [],
      correctPositions: {},
      presentLetters: {},
      usedWords,
      currentAttempt,
      nextWord: '',
      isCompleted: false,
    };

    apiResults.forEach((result) => {
      const { slot, guess, result: status } = result;

      switch (status) {
        case 'correct':
          wordleData.correctPositions[slot] = guess.toUpperCase();
          break;
        case 'present':
          if (!wordleData.presentLetters[guess.toUpperCase()]) {
            wordleData.presentLetters[guess.toUpperCase()] = [];
          }
          wordleData.presentLetters[guess.toUpperCase()].push(slot);
          break;
        case 'absent':
          if (!wordleData.absentLetters.includes(guess.toUpperCase())) {
            wordleData.absentLetters.push(guess.toUpperCase());
          }
          break;
      }
    });

    wordleData.isCompleted = apiResults.every((r) => r.result === 'correct');
    return wordleData;
  }

  // AI-powered game session using external APIs
  async playAIGameWithExternalAPI(
    sessionId: string,
    apiType: 'daily' | 'random' | 'word',
    targetWord?: string,
    seed?: number,
  ): Promise<{
    gameSession: GameSession;
    currentResult: WordleGameResult;
    aiSuggestion?: string;
  }> {
    let gameSession = await this.getGameSession(`external:${sessionId}`);

    if (!gameSession) {
      gameSession = {
        id: `external:${sessionId}`,
        wordleData: {
          absentLetters: [],
          correctPositions: {},
          presentLetters: {},
          usedWords: [],
          currentAttempt: 1,
          nextWord: 'CRANE', // Starting word
          isCompleted: false,
        },
        startTime: new Date(),
        attempts: [],
        isActive: true,
      };
    }

    // Make guess using current AI suggestion
    const currentGuess = gameSession.wordleData.nextWord || 'CRANE';
    let currentResult: WordleGameResult;

    try {
      switch (apiType) {
        case 'daily':
          currentResult = await this.playDailyWordle(currentGuess);
          break;
        case 'random':
          currentResult = await this.playRandomWordle(currentGuess, seed);
          break;
        case 'word':
          if (!targetWord) throw new Error('Target word required for word API');
          currentResult = await this.playWordWordle(targetWord, currentGuess);
          break;
        default:
          throw new Error('Invalid API type');
      }

      // Update game session
      gameSession.wordleData = this.convertApiResponseToWordleData(
        currentResult.results,
        [...gameSession.wordleData.usedWords, currentGuess],
        gameSession.wordleData.currentAttempt + 1,
      );

      // Add to attempts history
      gameSession.attempts.push({
        word: currentGuess,
        attempt: gameSession.wordleData.currentAttempt - 1,
        result: currentResult.results.map((r) => ({
          letter: r.guess.toUpperCase(),
          position: r.slot,
          status: r.result,
        })),
        timestamp: new Date(),
      });

      // Get next AI suggestion if game not complete
      let aiSuggestion: string | undefined;
      if (
        !currentResult.isComplete &&
        gameSession.wordleData.currentAttempt <= 6
      ) {
        try {
          const prediction = await this.openaiService.generateWordlePrediction(
            gameSession.wordleData,
          );
          aiSuggestion = prediction.nextWord;
          gameSession.wordleData.nextWord = aiSuggestion;
        } catch (error) {
          this.logger.error('Failed to get AI prediction:', error);
          aiSuggestion = this.getFallbackSuggestion(gameSession.wordleData);
          gameSession.wordleData.nextWord = aiSuggestion;
        }
      } else {
        gameSession.isActive = false;
        gameSession.endTime = new Date();
        gameSession.wordleData.isCompleted = true;
      }

      // Save updated session
      await this.redisService.setObjectWithExpiry(
        `wordle:session:external:${sessionId}`,
        gameSession,
        this.GAME_SESSION_TTL,
      );

      return {
        gameSession,
        currentResult,
        aiSuggestion,
      };
    } catch (error) {
      this.logger.error('Error in AI game with external API:', error);
      throw error;
    }
  }
}
