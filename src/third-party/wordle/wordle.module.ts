import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { WordleService } from './wordle.service';
import { WordleController } from './wordle.controller';
import { OpenaiModule } from '../openai/openai.module';

@Module({
  imports: [OpenaiModule, HttpModule],
  controllers: [WordleController],
  providers: [WordleService],
  exports: [WordleService],
})
export class WordleModule {}
