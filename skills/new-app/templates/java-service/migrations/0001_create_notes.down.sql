-- Manual rollback for local development only (Flyway runs forward-only).
DROP INDEX IF EXISTS ix_notes_created_at_id;
DROP TABLE IF EXISTS notes;
