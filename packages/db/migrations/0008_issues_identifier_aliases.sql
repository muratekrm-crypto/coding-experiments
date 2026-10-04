CREATE TABLE "team_key_aliases" (
	"organization_id" uuid NOT NULL,
	"key" varchar(6) NOT NULL,
	"team_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_key_aliases_pkey" PRIMARY KEY("organization_id","key")
);
--> statement-breakpoint
CREATE TABLE "issue_number_aliases" (
	"organization_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"issue_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "issue_number_aliases_pkey" PRIMARY KEY("team_id","number")
);
--> statement-breakpoint
ALTER TABLE "team_key_aliases" ADD CONSTRAINT "team_key_aliases_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_key_aliases" ADD CONSTRAINT "team_key_aliases_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_number_aliases" ADD CONSTRAINT "issue_number_aliases_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_number_aliases" ADD CONSTRAINT "issue_number_aliases_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_number_aliases" ADD CONSTRAINT "issue_number_aliases_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "team_key_aliases_team_idx" ON "team_key_aliases" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "issue_number_aliases_issue_idx" ON "issue_number_aliases" USING btree ("issue_id");--> statement-breakpoint
CREATE INDEX "issue_number_aliases_org_idx" ON "issue_number_aliases" USING btree ("organization_id");