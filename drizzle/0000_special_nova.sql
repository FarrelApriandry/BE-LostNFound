CREATE TABLE "chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"message" text NOT NULL,
	"is_system_message" boolean DEFAULT false NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"inquirer_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "unique_item_chat_participants" UNIQUE("item_id","inquirer_id","owner_id")
);
--> statement-breakpoint
CREATE TABLE "claim_validations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"security_officer_id" uuid NOT NULL,
	"security_post_id" uuid NOT NULL,
	"claimant_name" varchar(255) NOT NULL,
	"claimant_identity_number" varchar(100) NOT NULL,
	"claimant_user_type" varchar(50) DEFAULT 'mahasiswa' NOT NULL,
	"claimant_phone" varchar(50) NOT NULL,
	"proof_description" text NOT NULL,
	"claimant_id_photo_url" text,
	"handover_photo_url" text NOT NULL,
	"officer_notes" text,
	"handover_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "claim_validations_item_id_unique" UNIQUE("item_id")
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" varchar(100) DEFAULT 'Lainnya' NOT NULL,
	"type" varchar(20) NOT NULL,
	"location" varchar(255) NOT NULL,
	"image_url" text,
	"contact_info" varchar(255),
	"status" varchar(30) DEFAULT 'active' NOT NULL,
	"security_post_id" uuid,
	"storage_locker_number" varchar(100),
	"security_received_at" timestamp with time zone,
	"security_received_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "items_type_check" CHECK ("items"."type" IN ('lost', 'found')),
	CONSTRAINT "items_status_check" CHECK ("items"."status" IN ('active', 'stored_at_security', 'in_claim_process', 'resolved', 'cancelled', 'archived_unclaimed'))
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"role" varchar(30) DEFAULT 'user' NOT NULL,
	"user_type" varchar(30) DEFAULT 'mahasiswa' NOT NULL,
	"identity_number" varchar(100) NOT NULL,
	"faculty_or_unit" varchar(150),
	"phone_number" varchar(50),
	"avatar_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_email_unique" UNIQUE("email"),
	CONSTRAINT "profiles_role_check" CHECK ("profiles"."role" IN ('user', 'admin_satpam', 'superadmin')),
	CONSTRAINT "profiles_user_type_check" CHECK ("profiles"."user_type" IN ('mahasiswa', 'tendik', 'satpam', 'dosen', 'umum'))
);
--> statement-breakpoint
CREATE TABLE "revoked_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jti" varchar(128) NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "revoked_tokens_jti_unique" UNIQUE("jti")
);
--> statement-breakpoint
CREATE TABLE "security_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_name" varchar(150) NOT NULL,
	"location_description" text NOT NULL,
	"phone_extension" varchar(50),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "security_posts_post_name_unique" UNIQUE("post_name")
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_room_id_chat_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_sender_id_profiles_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_rooms" ADD CONSTRAINT "chat_rooms_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_rooms" ADD CONSTRAINT "chat_rooms_inquirer_id_profiles_id_fk" FOREIGN KEY ("inquirer_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_rooms" ADD CONSTRAINT "chat_rooms_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_validations" ADD CONSTRAINT "claim_validations_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_validations" ADD CONSTRAINT "claim_validations_security_officer_id_profiles_id_fk" FOREIGN KEY ("security_officer_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_validations" ADD CONSTRAINT "claim_validations_security_post_id_security_posts_id_fk" FOREIGN KEY ("security_post_id") REFERENCES "public"."security_posts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_security_post_id_security_posts_id_fk" FOREIGN KEY ("security_post_id") REFERENCES "public"."security_posts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_security_received_by_profiles_id_fk" FOREIGN KEY ("security_received_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revoked_tokens" ADD CONSTRAINT "revoked_tokens_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_chat_messages_room" ON "chat_messages" USING btree ("room_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_chat_rooms_participants" ON "chat_rooms" USING btree ("inquirer_id","owner_id");--> statement-breakpoint
CREATE INDEX "idx_items_status_type" ON "items" USING btree ("status","type");--> statement-breakpoint
CREATE INDEX "idx_items_security_post" ON "items" USING btree ("security_post_id");--> statement-breakpoint
CREATE INDEX "idx_items_created_at" ON "items" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_profiles_role" ON "profiles" USING btree ("role");--> statement-breakpoint
CREATE INDEX "idx_revoked_tokens_expires_at" ON "revoked_tokens" USING btree ("expires_at");