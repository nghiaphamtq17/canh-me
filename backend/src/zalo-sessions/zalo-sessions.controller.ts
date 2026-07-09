import {Body, Controller, Delete, Get, Patch, Put, UseGuards} from '@nestjs/common';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {CurrentUser} from '../common/current-user.decorator';
import {RestoreErrorDto} from './dto/restore-error.dto';
import {SaveZaloSessionDto} from './dto/save-zalo-session.dto';
import {ZaloSessionsService} from './zalo-sessions.service';

@UseGuards(JwtAuthGuard)
@Controller('zalo-session')
export class ZaloSessionsController {
  constructor(private readonly zaloSessionsService: ZaloSessionsService) {}

  @Get()
  status(@CurrentUser() user: {sub: string}) {
    return this.zaloSessionsService.getStatus(user.sub);
  }

  @Get('credentials')
  credentials(@CurrentUser() user: {sub: string}) {
    return this.zaloSessionsService.getCredentials(user.sub);
  }

  @Put()
  save(@CurrentUser() user: {sub: string}, @Body() dto: SaveZaloSessionDto) {
    return this.zaloSessionsService.save(user.sub, dto);
  }

  @Patch('restored')
  markRestored(@CurrentUser() user: {sub: string}) {
    return this.zaloSessionsService.markRestored(user.sub);
  }

  @Patch('restore-error')
  markRestoreError(
    @CurrentUser() user: {sub: string},
    @Body() dto: RestoreErrorDto,
  ) {
    return this.zaloSessionsService.markRestoreError(user.sub, dto);
  }

  @Delete()
  remove(@CurrentUser() user: {sub: string}) {
    return this.zaloSessionsService.remove(user.sub);
  }
}
