import { MigrationInterface, QueryRunner } from "typeorm";

export class AddLotidTicket1795989443332 implements MigrationInterface {
    name = 'AddLotidTicket1795989443332'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tickets" ADD "lot_id" integer`);
        await queryRunner.query(`COMMENT ON COLUMN "tickets"."lot_id" IS 'Parking lot ID'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`COMMENT ON COLUMN "tickets"."lot_id" IS 'Parking lot ID'`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP COLUMN "lot_id"`);
    }

}
