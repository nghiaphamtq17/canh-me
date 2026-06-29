import {Body, Controller, Get, Post, Query, UseGuards} from '@nestjs/common';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {CurrentUser} from '../common/current-user.decorator';
import {CreateRideHistoryDto} from './dto/create-ride-history.dto';
import {RideHistoryService} from './ride-history.service';

@UseGuards(JwtAuthGuard)
@Controller('ride-history')
export class RideHistoryController {
  constructor(private readonly rideHistoryService: RideHistoryService) {}

  @Get()
  list(
    @CurrentUser() user: {sub: string},
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.rideHistoryService.list(
      user.sub,
      Number(page || 1),
      Number(limit || 20),
    );
  }

  @Post()
  create(@CurrentUser() user: {sub: string}, @Body() dto: CreateRideHistoryDto) {
    return this.rideHistoryService.create(user.sub, dto);
  }
}
