import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  getHello(): { message: string; version: string } {
    return {
      message: 'IdleCloud Clicker Engine API',
      version: '1.0.0',
    };
  }
}
