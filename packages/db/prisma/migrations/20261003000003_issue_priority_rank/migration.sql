-- AlterTable
ALTER TABLE "issues" ADD COLUMN     "priority_rank" SMALLINT NOT NULL DEFAULT 5;

-- Hand-written: keep priority_rank in sync with priority.
CREATE OR REPLACE FUNCTION issues_priority_rank() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  NEW.priority_rank := CASE WHEN NEW.priority = 0 THEN 5 ELSE NEW.priority END;
  RETURN NEW;
END
$$;

CREATE TRIGGER issues_priority_rank BEFORE INSERT OR UPDATE OF priority ON "issues"
  FOR EACH ROW EXECUTE FUNCTION issues_priority_rank();

UPDATE "issues" SET priority_rank = CASE WHEN priority = 0 THEN 5 ELSE priority END;
