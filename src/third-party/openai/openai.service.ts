import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';

export interface WordleData {
  absentLetters: string[];
  correctPositions: Record<number, string>;
  presentLetters: Record<string, number[]>;
  usedWords: string[];
  currentAttempt: number;
  nextWord: string;
  isCompleted: boolean;
}

export interface GPT5Request {
  input: string;
  reasoning?: { effort: 'minimal' | 'low' | 'medium' | 'high' };
  text?: { verbosity: 'low' | 'medium' | 'high' };
  previous_response_id?: string;
}

@Injectable()
export class OpenaiService {
  private readonly logger = new Logger(OpenaiService.name);
  private readonly openai: OpenAI;

  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  async generateWordlePrediction(wordleData: WordleData): Promise<WordleData> {
    this.logger.log(
      `🤖 Starting AI prediction for attempt ${wordleData.currentAttempt}/6`,
    );
    this.logger.log(
      `📊 Current constraints: Absent[${wordleData.absentLetters.length}], Correct[${Object.keys(wordleData.correctPositions).length}], Present[${Object.keys(wordleData.presentLetters).length}]`,
    );

    try {
      this.logger.log('🧠 GPT-5 is analyzing game state...');
      const optimizedPrompt = this.buildOptimizedPrompt(wordleData);

      const response = await this.openai.responses.create({
        model: 'gpt-5',
        input: optimizedPrompt,
        reasoning: { effort: 'low' }, // Faster reasoning
        text: { verbosity: 'low' },
      });

      this.logger.log('✅ GPT-5 response received, parsing...');
      const result = this.parseWordleResponse(response.output_text);
      this.logger.log(
        `🎯 GPT-5 prediction: ${result.nextWord} for attempt ${wordleData.currentAttempt}`,
      );

      return result;
    } catch (error) {
      this.logger.error('❌ GPT-5 prediction failed, trying fallback:', error);

      // Try fallback with constraint-based word generation
      this.logger.log('🔄 Generating constraint-based fallback word...');
      const fallbackWord = this.generateConstraintBasedFallback(wordleData);
      this.logger.log(`🛡️ Using fallback word: ${fallbackWord}`);

      return {
        ...wordleData,
        nextWord: fallbackWord,
        currentAttempt: wordleData.currentAttempt,
      };
    }
  }

  private generateConstraintBasedFallback(wordleData: WordleData): string {
    this.logger.log('🔄 Generating constraint-based fallback word...');
    this.logger.log(
      `📋 Constraints - Used: [${wordleData.usedWords.join(', ')}], Absent: [${wordleData.absentLetters.join(', ')}], Correct: ${JSON.stringify(wordleData.correctPositions)}, Present: ${JSON.stringify(wordleData.presentLetters)}`,
    );

    // Enhanced list of common 5-letter words for fallback
    const commonWords = [
      'BLEND',
      'CLEFT',
      'MELTS',
      'DELTA',
      'BLESS',
      'FLEET',
      'CHEST',
      'GUEST',
      'QUEST',
      'MUTED',
      'LUTED',
      'FLUTE',
      'GLUTE',
      'BRUTE',
      'CHUTE',
      'TIMED',
      'LIKED',
      'BIKED',
      'HIKED',
      'WIPED',
      'TYPED',
      'HYPED',
      'PIPED',
      'DUPED',
      'HOUSE',
      'LIGHT',
      'WORLD',
      'MUSIC',
      'NIGHT',
      'PHONE',
      'PLACE',
      'PLANT',
      'POINT',
      'POWER',
      'RIGHT',
      'SOUND',
      'SPACE',
      'STUDY',
      'VOICE',
      'WATER',
      'YOUTH',
      'BEACH',
      'BREAD',
      'CLOUD',
      'DREAM',
      'EARTH',
      'FIELD',
      'FLAME',
      'GLASS',
      'HEART',
      'JUDGE',
      'KNIFE',
      'LAUGH',
      'MAGIC',
      'OCEAN',
      'PEACE',
      'QUEEN',
      'RIVER',
      'SMILE',
      'TIGER',
      'UNCLE',
      'VALUE',
      'WHEEL',
      'ZONES',
      'ABOUT',
      'ABOVE',
      'ABUSE',
      'ACTOR',
      'ACUTE',
      'ADMIT',
      'ADOPT',
      'ADULT',
      'AFTER',
      'AGAIN',
      'AGENT',
      'AGREE',
      'AHEAD',
      'ALARM',
      'ALBUM',
      'ALERT',
      'ALIEN',
      'ALIGN',
      'ALIKE',
      'ALIVE',
      'ALLOW',
      'ALONE',
      'ALONG',
      'ALTER',
      'AMONG',
      'ANGER',
      'ANGLE',
      'ANGRY',
      'APART',
      'APPLE',
      'APPLY',
      'ARENA',
      'ARGUE',
      'ARISE',
      'ARRAY',
      'ASIDE',
      'ASSET',
      'AVOID',
      'AWAKE',
      'AWARD',
      'AWARE',
      'BADLY',
      'BASIC',
      'BEACH',
      'BEGAN',
      'BEGIN',
      'BEING',
      'BELOW',
      'BENCH',
      'BILLY',
      'BIRTH',
      'BLACK',
      'BLAME',
      'BLANK',
      'BLAST',
      'BLIND',
      'BLOCK',
      'BLOOD',
      'BLOOM',
      'BLOWN',
      'BLUES',
      'BOARD',
      'BOOST',
      'BOOTH',
      'BOUND',
      'BRAIN',
      'BRAND',
      'BRASS',
      'BRAVE',
      'BREAD',
      'BREAK',
      'BREED',
      'BRIEF',
      'BRING',
      'BROAD',
      'BROKE',
      'BROWN',
      'BUILD',
      'BUILT',
      'BURST',
    ];

    // Filter words that satisfy constraints
    this.logger.log(`🔍 Checking ${commonWords.length} fallback words...`);
    for (const word of commonWords) {
      if (this.wordSatisfiesConstraints(word, wordleData)) {
        this.logger.log(`✅ Found valid fallback word: ${word}`);
        return word;
      }
    }

    // If no common word works, try to build one
    this.logger.log(
      '⚠️ No common word found, attempting to build word from constraints...',
    );
    const builtWord = this.buildWordFromConstraints(wordleData);
    this.logger.log(`🔨 Built word from constraints: ${builtWord}`);
    return builtWord;
  }

  private wordSatisfiesConstraints(
    word: string,
    wordleData: WordleData,
  ): boolean {
    try {
      // Check if already used
      if (wordleData.usedWords.includes(word)) {
        return false;
      }

      // Check correct positions
      for (const [pos, letter] of Object.entries(wordleData.correctPositions)) {
        if (word[parseInt(pos)] !== letter) {
          return false;
        }
      }

      // Check present letters
      for (const [letter, wrongPositions] of Object.entries(
        wordleData.presentLetters,
      )) {
        if (!word.includes(letter)) {
          return false;
        }
        for (const wrongPos of wrongPositions as number[]) {
          if (word[wrongPos] === letter) {
            return false;
          }
        }
      }

      // Check absent letters
      for (const absentLetter of wordleData.absentLetters) {
        if (word.includes(absentLetter)) {
          return false;
        }
      }

      return true;
    } catch (error) {
      this.logger.error(
        `❌ Error checking constraints for word "${word}":`,
        error,
      );
      return false;
    }
  }

  private buildWordFromConstraints(wordleData: WordleData): string {
    // Build a template: _ _ _ _ _
    const template = ['', '', '', '', ''];

    // Fill correct positions
    Object.entries(wordleData.correctPositions).forEach(([pos, letter]) => {
      template[parseInt(pos)] = letter;
    });

    // Try to place present letters in valid positions
    Object.entries(wordleData.presentLetters).forEach(
      ([letter, wrongPositions]) => {
        const wrongPosSet = new Set(wrongPositions as number[]);
        for (let i = 0; i < 5; i++) {
          if (!wrongPosSet.has(i) && template[i] === '') {
            template[i] = letter;
            break;
          }
        }
      },
    );

    // Fill remaining positions with common letters (avoiding absent ones)
    const commonLetters = [
      'E',
      'T',
      'A',
      'O',
      'I',
      'N',
      'S',
      'H',
      'R',
      'D',
      'L',
      'U',
    ];
    const forbiddenLetters = new Set(wordleData.absentLetters);

    this.logger.log(
      `🚫 Forbidden letters: [${Array.from(forbiddenLetters).join(', ')}]`,
    );

    for (let i = 0; i < 5; i++) {
      if (template[i] === '') {
        for (const letter of commonLetters) {
          if (!forbiddenLetters.has(letter) && !template.includes(letter)) {
            template[i] = letter;
            this.logger.log(`✅ Filled position ${i + 1} with "${letter}"`);
            break;
          }
        }
        // If still empty, use any letter not forbidden
        if (template[i] === '') {
          for (let charCode = 65; charCode <= 90; charCode++) {
            const letter = String.fromCharCode(charCode);
            if (!forbiddenLetters.has(letter) && !template.includes(letter)) {
              template[i] = letter;
              this.logger.log(
                `⚠️ Filled position ${i + 1} with fallback "${letter}"`,
              );
              break;
            }
          }
          // Ultimate fallback
          if (template[i] === '') {
            template[i] = 'X';
            this.logger.log(`🆘 Ultimate fallback for position ${i + 1}: "X"`);
          }
        }
      }
    }

    const result = template.join('');
    this.logger.log(`🏗️ Built constraint-based word: "${result}"`);
    return result;
  }

  private buildOptimizedPrompt(wordleData: WordleData): string {
    // Build detailed constraints
    let constraintDetails = '\n=== CRITICAL CONSTRAINTS ===\n';

    // Correct positions (MUST be preserved)
    if (Object.keys(wordleData.correctPositions).length > 0) {
      constraintDetails += 'CORRECT POSITIONS (MUST keep exactly):\n';
      Object.entries(wordleData.correctPositions).forEach(([pos, letter]) => {
        constraintDetails += `- Position ${parseInt(pos) + 1}: MUST be "${letter}"\n`;
      });
    }

    // Present letters (MUST include but in different positions)
    if (Object.keys(wordleData.presentLetters).length > 0) {
      constraintDetails +=
        '\nPRESENT LETTERS (MUST include but NOT in these positions):\n';
      Object.entries(wordleData.presentLetters).forEach(
        ([letter, positions]) => {
          const wrongPositions = (positions as number[])
            .map((p) => p + 1)
            .join(', ');
          constraintDetails += `- "${letter}": MUST be in word but NOT at position(s) ${wrongPositions}\n`;
        },
      );
    }

    // Absent letters (MUST NOT use)
    if (wordleData.absentLetters.length > 0) {
      constraintDetails += '\nABSENT LETTERS (MUST NOT use):\n';
      constraintDetails += `- FORBIDDEN: ${wordleData.absentLetters.join(', ')}\n`;
    }

    // Used words (MUST NOT repeat)
    if (wordleData.usedWords.length > 0) {
      constraintDetails += '\nUSED WORDS (MUST NOT repeat):\n';
      constraintDetails += `- Already tried: ${wordleData.usedWords.join(', ')}\n`;
    }

    return `You are a Wordle expert. Analyze the game state and suggest the optimal next word.

GAME STATE:
- Current attempt: ${wordleData.currentAttempt}/6
- Game completed: ${wordleData.isCompleted}

${constraintDetails}

=== WORD SELECTION STRATEGY ===
1. FIRST: Build word template with correct positions
2. THEN: Place present letters in allowed positions
3. FINALLY: Fill remaining positions with common letters (avoiding absent letters)
4. VERIFY: Word is real English word and follows ALL constraints

=== EXAMPLES OF CORRECT LOGIC ===
If E is correct at position 5 and T is present but not at positions 2,3,5:
- Position 5 MUST be E
- T MUST be included at position 1 or 4 only
- Cannot use any absent letters
- Word must be meaningful English word

=== CRITICAL RULES ===
1. Word must be exactly 5 letters
2. NEVER move letters from correct positions
3. ALWAYS include present letters in valid positions only
4. NEVER use any absent letters
5. NEVER repeat used words
6. Choose most common English word that satisfies ALL constraints

Return ONLY this JSON format:
{
  "absentLetters": [${wordleData.absentLetters.map((l) => `"${l}"`).join(',')}],
  "correctPositions": ${JSON.stringify(wordleData.correctPositions)},
  "presentLetters": ${JSON.stringify(wordleData.presentLetters)},
  "usedWords": [${wordleData.usedWords.map((w) => `"${w}"`).join(',')}],
  "currentAttempt": ${wordleData.currentAttempt},
  "nextWord": "YOUR_OPTIMAL_GUESS",
  "isCompleted": ${wordleData.isCompleted}
}`;
  }

  private parseWordleResponse(response: string): WordleData {
    try {
      const cleanResponse = response.trim();
      const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        throw new Error('No valid JSON found in response');
      }

      const parsedData = JSON.parse(jsonMatch[0]);

      // Validate required fields
      if (!parsedData.nextWord || parsedData.nextWord.length !== 5) {
        throw new Error('Invalid nextWord in response');
      }

      const result: WordleData = {
        absentLetters: parsedData.absentLetters || [],
        correctPositions: parsedData.correctPositions || {},
        presentLetters: parsedData.presentLetters || {},
        usedWords: parsedData.usedWords || [],
        currentAttempt: parsedData.currentAttempt || 1,
        nextWord: parsedData.nextWord.toUpperCase(),
        isCompleted: parsedData.isCompleted || false,
      };

      // Validate constraints
      this.validateWordConstraints(result, result.nextWord);

      return result;
    } catch (error) {
      this.logger.error('Error parsing GPT-5 response:', error);
      throw new Error('Failed to parse AI response');
    }
  }

  private validateWordConstraints(
    wordleData: WordleData,
    suggestedWord: string,
  ): void {
    const word = suggestedWord.toUpperCase();

    this.logger.log(`🔍 Validating word "${word}" against constraints...`);

    // Check if word was already used
    if (wordleData.usedWords.includes(word)) {
      this.logger.error(
        `❌ Word "${word}" was already used: ${wordleData.usedWords.join(', ')}`,
      );
      throw new Error(`Word "${word}" was already used`);
    }

    // Check correct positions
    Object.entries(wordleData.correctPositions).forEach(([pos, letter]) => {
      const position = parseInt(pos);
      if (word[position] !== letter) {
        this.logger.error(
          `❌ Position ${position + 1} must be "${letter}" but got "${word[position]}"`,
        );
        throw new Error(
          `Position ${position + 1} must be "${letter}" but got "${word[position]}"`,
        );
      } else {
        this.logger.log(`✅ Position ${position + 1}: "${letter}" is correct`);
      }
    });

    // Check present letters are included but not in wrong positions
    Object.entries(wordleData.presentLetters).forEach(
      ([letter, wrongPositions]) => {
        if (!word.includes(letter)) {
          this.logger.error(
            `❌ Word must contain letter "${letter}" but "${word}" doesn't have it`,
          );
          throw new Error(`Word must contain letter "${letter}"`);
        }

        (wrongPositions as number[]).forEach((wrongPos) => {
          if (word[wrongPos] === letter) {
            this.logger.error(
              `❌ Letter "${letter}" cannot be at position ${wrongPos + 1} but found in "${word}"`,
            );
            throw new Error(
              `Letter "${letter}" cannot be at position ${wrongPos + 1}`,
            );
          }
        });

        this.logger.log(
          `✅ Letter "${letter}" is present and not in wrong positions ${(wrongPositions as number[]).map((p) => p + 1).join(', ')}`,
        );
      },
    );

    // Check no absent letters are used
    wordleData.absentLetters.forEach((absentLetter) => {
      if (word.includes(absentLetter)) {
        this.logger.error(
          `❌ Word cannot contain absent letter "${absentLetter}" but "${word}" has it`,
        );
        throw new Error(`Word cannot contain absent letter "${absentLetter}"`);
      }
    });

    this.logger.log(`✅ Word "${word}" passed all constraint validations`);
  }

  async createCustomCompletion(request: GPT5Request): Promise<string> {
    try {
      const response = await this.openai.responses.create({
        model: 'gpt-5',
        input: request.input,
        reasoning: request.reasoning || { effort: 'minimal' },
        text: request.text || { verbosity: 'medium' },
        previous_response_id: request.previous_response_id,
      });

      return response.output_text;
    } catch (error) {
      this.logger.error('Error creating GPT-5 completion:', error);
      throw error;
    }
  }
}
