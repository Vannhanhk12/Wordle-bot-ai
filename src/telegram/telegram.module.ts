import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { TelegrafModule } from 'nestjs-telegraf';
import { TelegramService } from './telegram.service';
import { TelegramController } from './telegram.controller';
import { BotUpdateHandler } from './bot-update.handler';
import { TelegramExceptionFilter } from './filters/telegram-exception.filter';
import { WordleModule } from '../third-party/wordle/wordle.module';
import { OpenaiModule } from '../third-party/openai/openai.module';

@Module({
  imports: [
    ConfigModule,
    HttpModule,
    WordleModule,
    OpenaiModule,
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const isProduction = configService.get('NODE_ENV') === 'production';
        const webhookUrl = configService.get<string>('TELEGRAM_WEBHOOK_URL');

        return {
          token: configService.get<string>('TELEGRAM_BOT_TOKEN') || '',
          launchOptions: {
            dropPendingUpdates: true,
            webhook:
              isProduction && webhookUrl
                ? {
                    domain: webhookUrl,
                    port: parseInt(
                      configService.get('TELEGRAM_WEBHOOK_PORT', '3000'),
                    ),
                  }
                : undefined,
            polling:
              !isProduction || !webhookUrl
                ? {
                    timeout: 30,
                    limit: 100,
                  }
                : undefined,
          },
          options: {
            handlerTimeout: 90000,
            retryAfter: 1,
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [TelegramController],
  providers: [TelegramService, BotUpdateHandler, TelegramExceptionFilter],
  exports: [TelegramService],
})
export class TelegramModule {}
