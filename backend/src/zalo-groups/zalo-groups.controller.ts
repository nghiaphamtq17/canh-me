import {Body, Controller, Get, Param, Patch, Post, UseGuards} from '@nestjs/common';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {CurrentUser} from '../common/current-user.decorator';
import {SyncZaloGroupsDto} from './dto/sync-zalo-groups.dto';
import {UpdateZaloGroupDto} from './dto/update-zalo-group.dto';
import {ZaloGroupsService} from './zalo-groups.service';

@UseGuards(JwtAuthGuard)
@Controller('zalo-groups')
export class ZaloGroupsController {
  constructor(private readonly zaloGroupsService: ZaloGroupsService) {}

  @Get()
  list(@CurrentUser() user: {sub: string}) {
    return this.zaloGroupsService.listVerified(user.sub);
  }

  @Post('sync')
  sync(@CurrentUser() user: {sub: string}, @Body() dto: SyncZaloGroupsDto) {
    return this.zaloGroupsService.sync(user.sub, dto);
  }

  @Patch(':zaloGroupId')
  update(
    @CurrentUser() user: {sub: string},
    @Param('zaloGroupId') zaloGroupId: string,
    @Body() dto: UpdateZaloGroupDto,
  ) {
    return this.zaloGroupsService.update(user.sub, zaloGroupId, dto);
  }
}
