import { AuditEntity } from '../../../shared/base/audit.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToOne } from 'typeorm';
import { PaymentMethod } from '../enum/payment-method.enum';
import { UserEntity } from '../../users/entities/users.entity';
import { TicketEntity } from '../../tickets/entities/ticket.entity';
import { ParkingLot } from '../../parking/entities/parking-lot.entity';

@Entity({ name: 'payments', comment: 'Payments table' })
export class Payment extends AuditEntity {
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    comment: 'Payment amount',
  })
  amount: number;

  @Column({
    type: 'timestamp',
    comment: 'Payment date',
    default: () => 'CURRENT_TIMESTAMP',
  })
  paymentDate: Date;

  @Column({ type: 'enum', enum: PaymentMethod, comment: 'Payment method' })
  paymentMethod: PaymentMethod;

  @Column({
    type: 'varchar',
    length: 100,
    nullable: true,
    comment: 'Transaction reference for the payment',
  })
  transactionReference: string | null;

  @Column({
    type: 'int',
    nullable: true,
    comment: 'User ID associated with the payment',
  })
  userId: number | null;

  @Column({
    type: 'int',
    nullable: true,
    comment: 'Lot ID associated with the payment',
  })
  lotId: number | null;
  
  @ManyToOne(() => ParkingLot, { nullable: true })
  lot: ParkingLot | null;

  @ManyToOne(() => UserEntity, (user) => user.payments, { nullable: true })
  user: UserEntity | null;

  @OneToOne(() => TicketEntity, (ticket) => ticket.payment, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'ticket_id' })
  ticket: TicketEntity | null;
}