import { Catch, ExceptionFilter, ArgumentsHost, Logger } from '@nestjs/common';
import { TelegrafArgumentsHost } from 'nestjs-telegraf';
import { Context } from 'telegraf';

@Catch()
export class TelegramExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(TelegramExceptionFilter.name);

  catch(exception: any, host: ArgumentsHost): void {
    const telegrafHost = TelegrafArgumentsHost.create(host);
    const ctx = telegrafHost.getContext<Context>();

    this.logger.error('Telegram bot error:', exception);

    if (ctx && ctx.reply) {
      ctx.reply('❌ Đã xảy ra lỗi! Vui lòng thử lại sau.').catch((error) => {
        this.logger.error('Failed to send error message:', error);
      });
    }
  }
}
