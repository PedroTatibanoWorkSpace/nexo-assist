CREATE VIRTUAL TABLE `articles_fts` USING fts5(
  title,
  body,
  keywords,
  content='articles',
  content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER `articles_fts_insert` AFTER INSERT ON `articles` BEGIN
  INSERT INTO articles_fts(rowid, title, body, keywords) VALUES (new.id, new.title, new.body, new.keywords);
END;
--> statement-breakpoint
CREATE TRIGGER `articles_fts_delete` AFTER DELETE ON `articles` BEGIN
  INSERT INTO articles_fts(articles_fts, rowid, title, body, keywords) VALUES ('delete', old.id, old.title, old.body, old.keywords);
END;
--> statement-breakpoint
CREATE TRIGGER `articles_fts_update` AFTER UPDATE ON `articles` BEGIN
  INSERT INTO articles_fts(articles_fts, rowid, title, body, keywords) VALUES ('delete', old.id, old.title, old.body, old.keywords);
  INSERT INTO articles_fts(rowid, title, body, keywords) VALUES (new.id, new.title, new.body, new.keywords);
END;
