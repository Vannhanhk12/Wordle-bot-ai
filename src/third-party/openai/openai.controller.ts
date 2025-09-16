import { Controller, Get, Post, Body } from '@nestjs/common';
import { OpenaiService, GPT5Request } from './openai.service';

@Controller('openai')
export class OpenaiController {
  constructor(private readonly openaiService: OpenaiService) {}

  @Post('completion')
  async createCompletion(
    @Body() request: GPT5Request,
  ): Promise<{ response: string }> {
    const response = await this.openaiService.createCustomCompletion(request);
    return { response };
  }

  @Get('health')
  async healthCheck(): Promise<{ status: string; model: string }> {
    return {
      status: 'healthy',
      model: 'gpt-5',
    };
  }
}
