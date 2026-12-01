import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { MailService } from '../mail/mail.service';
import { ParkingSpace } from '../parking/entities/parking-space.entity';
import { ParkingSpaceStatus } from '../parking/enum/parking-space-status.enum';
import { TicketEntity } from '../tickets/entities/ticket.entity';
import { UserEntity } from '../users/entities/users.entity';
import { UserRole } from '../users/enums/users-role.enum';
import { ReservationEntity } from './entities/reservation.entity';
import { ReservationsService } from './reservations.service';

describe('ReservationsService: acceso por propietario', () => {
  const user = { id: 1, name: 'Usuario', role: UserRole.USER };
  const admin = { id: 10, name: 'Admin', role: UserRole.ADMIN };
  const operator = { id: 11, name: 'Operador', role: UserRole.OPERATOR };
  const space = { id: 1, status: ParkingSpaceStatus.FREE };
  let rows: Array<Record<string, unknown>>;
  let service: ReservationsService;

  const query = {
    leftJoin: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    distinct: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([]),
    getRawMany: jest.fn().mockResolvedValue([]),
    getOne: jest.fn().mockResolvedValue(null),
  };
  const reservationRepo = {
    createQueryBuilder: jest.fn(() => query),
    findOne: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
      rows.find((row) => Object.entries(where).every(([key, value]) => row[key] === value)) ?? null,
    ),
    findAndCount: jest.fn(async ({ where, skip, take }: {
      where: Record<string, unknown>;
      skip: number;
      take: number;
    }) => {
      const filtered = rows.filter((row) =>
        Object.entries(where).every(([key, value]) => row[key] === value),
      );
      return [filtered.slice(skip, skip + take), filtered.length];
    }),
    create: jest.fn((data: Record<string, unknown>) => data),
    save: jest.fn(async (data: Record<string, unknown>) => {
      if (!data.id) {
        const created = { ...data, id: 4, parkingSpace: space };
        rows.push(created);
        return created;
      }
      return data;
    }),
    remove: jest.fn(async (row: Record<string, unknown>) => {
      rows = rows.filter((item) => item.id !== row.id);
    }),
    update: jest.fn(),
  };
  const ticketRepo = {
    createQueryBuilder: jest.fn(() => query),
    findOne: jest.fn().mockResolvedValue(null),
  };
  const spaceRepo = {
    findOne: jest.fn().mockResolvedValue(space),
    update: jest.fn().mockResolvedValue(undefined),
  };
  const userRepo = { findOneBy: jest.fn().mockResolvedValue({ ...user, email: '' }) };
  const manager = {
    getRepository: (entity: unknown) => {
      if (entity === ReservationEntity) return reservationRepo;
      if (entity === TicketEntity) return ticketRepo;
      if (entity === ParkingSpace) return spaceRepo;
      if (entity === UserEntity) return userRepo;
      throw new Error('Repositorio inesperado');
    },
  };
  const dataSource = {
    transaction: jest.fn((callback: (manager: unknown) => unknown) => callback(manager)),
    getRepository: manager.getRepository,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const startTime = new Date(Date.now() + 60 * 60 * 1000);
    const endTime = new Date(startTime.getTime() + 25 * 60 * 1000);
    rows = [
      { id: 1, userId: 1, qrCode: 'own', startTime, endTime, parkingSpaceId: 1, parkingSpace: space },
      { id: 2, userId: 2, qrCode: 'other', startTime, endTime, parkingSpaceId: 1, parkingSpace: space },
      { id: 3, userId: null, qrCode: 'guest', startTime, endTime, parkingSpaceId: 1, parkingSpace: space },
    ];
    const module = await Test.createTestingModule({
      providers: [
        ReservationsService,
        { provide: DataSource, useValue: dataSource },
        { provide: getRepositoryToken(ReservationEntity), useValue: reservationRepo },
        { provide: MailService, useValue: { sendReservationEmail: jest.fn() } },
      ],
    }).compile();
    service = module.get(ReservationsService);
  });

  it('filtra antes de paginar y contar; el personal ve todo', async () => {
    const own = await service.findPaginated({ skip: 0, take: 1 }, user);
    expect(own.total).toBe(1);
    expect(own.data.map((item) => item.id)).toEqual([1]);
    expect((await service.findPaginated({ skip: 1, take: 1 }, user)).data).toEqual([]);
    for (const staff of [admin, operator]) {
      const result = await service.findPaginated({ skip: 1, take: 1 }, staff);
      expect(result.total).toBe(3);
      expect(result.data.map((item) => item.id)).toEqual([2]);
    }
  });

  it('permite consultar solo reservas propias, no ajenas ni invitados', async () => {
    expect((await service.findOne(1, user)).id).toBe(1);
    for (const id of [2, 3]) {
      await expect(service.findOne(id, user)).rejects.toBeInstanceOf(NotFoundException);
      expect((await service.findOne(id, operator)).id).toBe(id);
    }
  });

  it('no modifica ni elimina reservas ajenas o de invitados', async () => {
    for (const id of [2, 3]) {
      await expect(service.update(id, {}, user)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.remove(id, user)).rejects.toBeInstanceOf(NotFoundException);
    }
    expect(reservationRepo.save).not.toHaveBeenCalled();
    expect(reservationRepo.remove).not.toHaveBeenCalled();
    await service.update(1, { userId: 2 }, user);
    expect(rows[0].userId).toBe(1);
    await service.update(2, { userId: 1 }, operator);
    expect(rows[1].userId).toBe(2);
    await service.remove(1, user);
    await service.remove(2, admin);
    await service.remove(3, operator);
    expect(rows).toHaveLength(0);
  });

  it('asocia una nueva reserva al usuario de sesión e ignora el userId recibido', async () => {
    const startTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const result = await service.create({
      startTime, endTime: startTime, parkingSpaceId: 1, userId: 2,
    }, user);
    expect(result.userId).toBe(user.id);
  });

  it('limita la validación QR al propietario y mantiene el acceso de personal', async () => {
    const past = new Date(Date.now() - 60 * 1000);
    rows.forEach((row) => { row.startTime = past; });
    expect((await service.validateByQrCode('own', user)).id).toBe(1);
    await expect(service.validateByQrCode('other', user)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.validateByQrCode('guest', user)).rejects.toBeInstanceOf(NotFoundException);
    expect((await service.validateByQrCode('other', operator)).id).toBe(2);
  });

  it('rechaza roles e identidades inválidos sin consultar reservaciones', async () => {
    await expect(service.findPaginated({}, { id: 0, name: 'Invitado' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.findOne(1, { id: 1, name: 'Sin rol' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(reservationRepo.findAndCount).not.toHaveBeenCalled();
    expect(reservationRepo.findOne).not.toHaveBeenCalled();
  });
});
