import { relations } from "drizzle-orm/relations";
import { projects, assets, screens, autoDesignSessions, adminUsers } from "./schema";

export const projectsRelations = relations(projects, ({many}) => ({
	assets: many(assets),
	screens: many(screens),
	autoDesignSessions: many(autoDesignSessions),
}));

export const assetsRelations = relations(assets, ({one}) => ({
	project: one(projects, {
		fields: [assets.projectId],
		references: [projects.id]
	}),
}));

export const screensRelations = relations(screens, ({one}) => ({
	project: one(projects, {
		fields: [screens.projectId],
		references: [projects.id]
	}),
}));

export const autoDesignSessionsRelations = relations(autoDesignSessions, ({one}) => ({
	project: one(projects, {
		fields: [autoDesignSessions.projectId],
		references: [projects.id]
	}),
}));

export const adminUsersRelations = relations(adminUsers, ({one}) => ({
	// Note: user relation points to auth.users which is not defined in this schema
}));
