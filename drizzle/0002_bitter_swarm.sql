ALTER TABLE `habits` ADD `weekdays` varchar(16) DEFAULT '0,1,2,3,4,5,6' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `reminderEnabled` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `reminderTime` varchar(5) DEFAULT '20:00' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `reminderWeekdays` varchar(16) DEFAULT '0,1,2,3,4,5,6' NOT NULL;