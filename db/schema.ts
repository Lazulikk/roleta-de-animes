import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const records = sqliteTable("records",{
  path: text("path").primaryKey(),
  content: text("content").notNull(),
  changed: integer("changed").notNull(),
  uniqueKey: text("unique_key").unique()
});