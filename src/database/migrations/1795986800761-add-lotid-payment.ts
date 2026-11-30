import { MigrationInterface, QueryRunner } from "typeorm";

export class AddLotidPayment1795986800761 implements MigrationInterface {
    name = 'AddLotidPayment1795986800761'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "payments" ADD "lot_id" bigint`);
        await queryRunner.query(`COMMENT ON COLUMN "payments"."lot_id" IS 'Lot ID associated with the payment'`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "fk_payments_lot_id_parking_lots_id" FOREIGN KEY ("lot_id") REFERENCES "parking_lots"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "fk_payments_lot_id_parking_lots_id"`);
        await queryRunner.query(`COMMENT ON COLUMN "payments"."lot_id" IS 'Lot ID associated with the payment'`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "lot_id"`);
    }

}
