import { REST } from "@discordjs/rest";
import {
  ApplicationCommandType,
  Routes,
  type RESTPutAPIApplicationCommandsJSONBody,
} from "discord-api-types/v10";
import "dotenv/config";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

const { BOT_ID, BOT_TOKEN } = process.env;

const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);

const commands: RESTPutAPIApplicationCommandsJSONBody = [
  {
    type: ApplicationCommandType.Message,
    name: "Notify Moderators",
  },
];

void yargs(hideBin(process.argv))
  .command(
    ["global", "all"],
    "Sync global slash commands",
    (yargs) => yargs,
    async () => {
      await rest.put(Routes.applicationCommands(BOT_ID), {
        body: commands,
      });
    },
  )
  .command(
    "guild",
    "Sync guild slash commands",
    (yargs) =>
      yargs.option("guildId", {
        type: "string",
        demandOption: true,
      }),
    async ({ guildId }) => {
      await rest.put(Routes.applicationGuildCommands(BOT_ID, guildId), {
        body: commands,
      });
    },
  )
  .strict()
  .parse();
