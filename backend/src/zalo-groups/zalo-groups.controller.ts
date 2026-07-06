import {Body, Controller, Get, Param, Patch, Post, Query, UseGuards} from '@nestjs/common';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {CurrentUser} from '../common/current-user.decorator';
import {ClearZaloGroupsDto} from './dto/clear-zalo-groups.dto';
import {SyncZaloGroupsDto} from './dto/sync-zalo-groups.dto';
import {UpdateZaloGroupDto} from './dto/update-zalo-group.dto';
import {ZaloGroupsService} from './zalo-groups.service';

@UseGuards(JwtAuthGuard)
@Controller('zalo-groups')
export class ZaloGroupsController {
  constructor(private readonly zaloGroupsService: ZaloGroupsService) {}

  @Get()
  list(@CurrentUser() user: {sub: string}, @Query('zaloAccountId') zaloAccountId?: string) {
    return this.zaloGroupsService.listVerified(user.sub, zaloAccountId);
  }

  @Post('sync')
  sync(@CurrentUser() user: {sub: string}, @Body() dto: SyncZaloGroupsDto) {
    return this.zaloGroupsService.sync(user.sub, dto);
  }

  @Post('clear-linked')
  clearLinked(
    @CurrentUser() user: {sub: string},
    @Body() dto: ClearZaloGroupsDto,
  ) {
    return this.zaloGroupsService.clearLinkedGroups(user.sub, dto.zaloAccountId);
  }

  @Patch(':zaloGroupId')
  update(
    @CurrentUser() user: {sub: string},
    @Param('zaloGroupId') zaloGroupId: string,
    @Body() dto: UpdateZaloGroupDto,
    @Query('zaloAccountId') zaloAccountId?: string,
  ) {
    return this.zaloGroupsService.update(user.sub, zaloGroupId, dto, zaloAccountId);
  }
}
