import { Test } from '@nestjs/testing';
import { MailService } from '../mail/mail.service';
import { UserRole } from '../users/enums/users-role.enum';
import { ReservationsController } from './reservations.controller';
import { ReservationsService } from './reservations.service';

describe('ReservationsController', () => {
  it('transmite el usuario autenticado a cada operación de consulta o modificación', async () => {
    const user = { id: 1, name: 'Usuario', role: UserRole.USER };
    const reservation = { id: 1, startTime: new Date(), endTime: new Date(), parkingSpaceId: 1 };
    const service = {
      findPaginated: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      findOne: jest.fn().mockResolvedValue(reservation),
      update: jest.fn().mockResolvedValue(reservation),
      remove: jest.fn().mockResolvedValue(undefined),
      validateByQrCode: jest.fn().mockResolvedValue({ id: 1 }),
    };
    const module = await Test.createTestingModule({
      controllers: [ReservationsController],
      providers: [
        { provide: ReservationsService, useValue: service },
        { provide: MailService, useValue: {} },
      ],
    }).compile();
    const controller = module.get(ReservationsController);
    await controller.findPaginated({ page: 2, limit: 5 }, user);
    await controller.findOne(1, user);
    await controller.update(1, {}, user);
    await controller.remove(1, user);
    await controller.validateQr('qr', user);
    expect(service.findPaginated).toHaveBeenCalledWith({ skip: 5, take: 5 }, user);
    expect(service.findOne).toHaveBeenCalledWith(1, user);
    expect(service.update).toHaveBeenCalledWith(1, {}, user);
    expect(service.remove).toHaveBeenCalledWith(1, user);
    expect(service.validateByQrCode).toHaveBeenCalledWith('qr', user);
  });
});
