import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAnexoUrl1792000000004 implements MigrationInterface {
  name = 'AddAnexoUrl1792000000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tarefas" ADD COLUMN IF NOT EXISTS "anexoUrl" character varying`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tarefas" DROP COLUMN IF EXISTS "anexoUrl"`);
  }
}
