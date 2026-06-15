import { pgTable, serial, timestamp, pgPolicy, text, uuid, integer, jsonb, boolean } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

// Note: auth.users is managed by Supabase Auth and not defined here.
// Foreign keys referencing auth.users are handled at the database level.
// We reference `users` in foreignKey definitions but don't export a table for it.

export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const projects = pgTable("projects", {
	id: text().primaryKey().notNull(),
	userId: uuid("user_id"),
	name: text().default('我的项目').notNull(),
	productName: text("product_name"),
	brandName: text("brand_name"),
	platform: text().default('JD'),
	aspectRatio: text("aspect_ratio").default('9:16'),
	screenCount: integer("screen_count").default(10),
	sellingPoints: text("selling_points"),
	visualKeywords: text("visual_keywords").array(),
	productSize: text("product_size"),
	materialCraft: text("material_craft"),
	targetAudience: text("target_audience"),
	productIdentityJson: jsonb("product_identity_json"),
	styleLockJson: jsonb("style_lock_json"),
	sceneLockJson: jsonb("scene_lock_json"),
	copyPlanJson: jsonb("copy_plan_json"),
	firstScreenApproved: boolean("first_screen_approved").default(false),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	pgPolicy("Users can manage their own projects", { as: "permissive", for: "all", to: ["public"], using: sql`(auth.uid() = user_id)` }),
]);

export const assets = pgTable("assets", {
	id: text().primaryKey().notNull(),
	projectId: text("project_id"),
	userId: uuid("user_id"),
	type: text().notNull(),
	path: text().notNull(),
	filename: text(),
	mimeType: text("mime_type"),
	width: integer(),
	height: integer(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	pgPolicy("Users can manage their own assets", { as: "permissive", for: "all", to: ["public"], using: sql`(auth.uid() = user_id)` }),
]);

export const screens = pgTable("screens", {
	id: text().primaryKey().notNull(),
	projectId: text("project_id"),
	userId: uuid("user_id"),
	index: integer().notNull(),
	screenType: text("screen_type").default('DETAIL_SCREEN').notNull(),
	status: text().default('PENDING').notNull(),
	headline: text(),
	subheadline: text(),
	bodyCopy: text("body_copy"),
	bullets: text().array(),
	visualStrategy: text("visual_strategy"),
	visualDirection: text("visual_direction"),
	sceneHint: text("scene_hint"),
	cleanPrompt: text("clean_prompt"),
	cleanPromptNoText: text("clean_prompt_no_text"),
	generatedImageUrl: text("generated_image_url"),
	generatedImageNoTextUrl: text("generated_image_no_text_url"),
	referenceOptions: jsonb("reference_options"),
	customReferencePath: text("custom_reference_path"),
	fabeLink: text("fabe_link"),
	emotionGoal: text("emotion_goal"),
	screenRole: text("screen_role"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	pgPolicy("Users can manage their own screens", { as: "permissive", for: "all", to: ["public"], using: sql`(auth.uid() = user_id)` }),
]);

export const autoDesignSessions = pgTable("auto_design_sessions", {
	id: text().primaryKey().notNull(),
	projectId: text("project_id"),
	userId: uuid("user_id"),
	competitorImagePaths: text("competitor_image_paths").array(),
	productImagePaths: text("product_image_paths").array(),
	detailPageCount: integer("detail_page_count").default(5),
	analyses: jsonb(),
	overallStyle: jsonb("overall_style"),
	recognizedProduct: jsonb("recognized_product"),
	generatedImageUrls: text("generated_image_urls").array(),
	productName: text("product_name"),
	sellingPoints: text("selling_points"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	pgPolicy("Users can manage their own auto design sessions", { as: "permissive", for: "all", to: ["public"], using: sql`(auth.uid() = user_id)` }),
]);

export const adminUsers = pgTable("admin_users", {
	userId: uuid("user_id").primaryKey().notNull(),
	role: text().default('admin').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	pgPolicy("Admin users can read admin table", { as: "permissive", for: "select", to: ["public"], using: sql`true` }),
]);
