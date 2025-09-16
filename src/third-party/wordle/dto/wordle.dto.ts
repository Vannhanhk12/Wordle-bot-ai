import {
  IsString,
  IsOptional,
  IsNumber,
  Length,
  Matches,
} from 'class-validator';

export class DailyGuessDto {
  @IsString()
  @Length(5, 5, { message: 'Guess must be exactly 5 characters' })
  @Matches(/^[A-Za-z]+$/, { message: 'Guess must contain only letters' })
  guess: string;
}

export class RandomGuessDto {
  @IsString()
  @Length(5, 5, { message: 'Guess must be exactly 5 characters' })
  @Matches(/^[A-Za-z]+$/, { message: 'Guess must contain only letters' })
  guess: string;

  @IsOptional()
  @IsNumber({}, { message: 'Seed must be a number' })
  seed?: number;
}

export class WordGuessDto {
  @IsString()
  @Length(5, 5, { message: 'Target word must be exactly 5 characters' })
  @Matches(/^[A-Za-z]+$/, { message: 'Target word must contain only letters' })
  word: string;

  @IsString()
  @Length(5, 5, { message: 'Guess must be exactly 5 characters' })
  @Matches(/^[A-Za-z]+$/, { message: 'Guess must contain only letters' })
  guess: string;
}

export interface WordleApiResponse {
  slot: number;
  guess: string;
  result: 'correct' | 'present' | 'absent';
}

export interface WordleGameResult {
  guess: string;
  results: WordleApiResponse[];
  isComplete: boolean;
  attempts: number;
}
