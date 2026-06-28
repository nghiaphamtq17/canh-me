import {Body, Controller, Get, Put, UseGuards} from '@nestjs/common';
import {CurrentUser} from '../common/current-user.decorator';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {UpdateSettingsDto} from './dto/update-settings.dto';
import {SettingsService} from './settings.service';

@UseGuards(JwtAuthGuard)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  get(@CurrentUser() user: {sub: string}) {
    return this.settingsService.getOrCreate(user.sub);
  }

  @Put()
  update(@CurrentUser() user: {sub: string}, @Body() dto: UpdateSettingsDto) {
    return this.settingsService.update(user.sub, dto);
  }
}
