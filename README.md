# modping

Serverless Discord bot to ping moderators about a message

## Deploying

Create a Discord bot in the [developer portal](https://discord.com/developers/applications) with the following settings:
- Installation:
  - Installation Contexts: Guild only
  - Install Link: Discord Provided Link
  - Scopes: `applications.commands`

Create a file called `.env` with the following contents:

```sh
# Bot values from developer portal
BOT_ID="..."
BOT_PUBLIC_KEY="..."
BOT_TOKEN="..."

# Webhook URL to send messages to
WEBHOOK_URL="..."

# Role ID to ping in messages
MOD_ROLE_ID="..."
```

Sync guild/global slash commands:

```sh
yarn sync guild --guildId ...
yarn sync all
```

Deploy the CDK stack:

```sh
yarn deploy
```

Paste the value of the `FunctionUrl` output into the Interactions Endpoint URL field in the developer portal.
