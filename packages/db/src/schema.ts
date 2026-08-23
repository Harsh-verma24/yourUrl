import { pgTable, pgEnum, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { user } from "./auth-schema";   
export * from "./auth-schema";          

// The lifecycle a deployment moves through
export const deploymentStatus = pgEnum("deployment_status", [
  "queued",
  "validating",
  "uploading",
  "building",
  "deploying",
  "ready",
  "error",
  "canceled",
]);

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  repoUrl: text("repo_url").notNull(),
  repoBranch: text("repo_branch").notNull().default("main"),
  framework: text("framework"),
  rootDirectory: text("root_directory").notNull().default("."),
  installCommand: text("install_command"),
  buildCommand: text("build_command"),
  outputDirectory: text("output_directory").notNull().default("dist"),
  subdomain: text("subdomain").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const projectsRelations = relations(projects, ({ many }) => ({
  deployments: many(deployments),
}));

// ...and you write deploymentsRelations: one project (use `one(projects, {...})`)

export const deployments = pgTable("deployments", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  status: deploymentStatus("status").notNull().default("queued"),
  commitSha: text("commit_sha"),
  commitMessage: text("commit_message"),
  branch: text("branch"),
  sourceKey: text("source_key"),   // B2 key for the uploaded source zip
  outputKey: text("output_key"),   // B2 key for the built /dist
  deployedUrl: text("deployed_url"),
  errorMessage: text("error_message"),
  buildStartedAt: timestamp("build_started_at"),  // nullable, no default
  buildEndedAt: timestamp("build_ended_at"),       // nullable, no default
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
export const deploymentsRelations = relations(deployments, ({ one }) => ({
  project: one(projects, {
    fields: [deployments.projectId],
    references: [projects.id],
  }),
}));