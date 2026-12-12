CREATE TABLE `providerCredentials` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerOpenId` varchar(64) NOT NULL,
	`provider` varchar(64) NOT NULL,
	`label` varchar(120) NOT NULL,
	`baseUrl` varchar(500),
	`model` varchar(180),
	`encryptedApiKey` text,
	`taskTypes` text NOT NULL,
	`priority` int NOT NULL DEFAULT 50,
	`enabled` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `providerCredentials_id` PRIMARY KEY(`id`)
);
