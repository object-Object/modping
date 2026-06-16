import type { LambdaFunctionURLHandler } from "aws-lambda";
import {
  type APIApplicationCommandInteraction,
  type APIInteraction,
  type APIInteractionResponse,
  ApplicationCommandType,
  InteractionResponseType,
  InteractionType,
  MessageFlags,
  type RESTPostAPIWebhookWithTokenJSONBody,
} from "discord-api-types/v10";
import { verifyKey } from "discord-interactions";

const { BOT_PUBLIC_KEY, GUILD_ID, MOD_ROLE_ID, WEBHOOK_URL } = process.env;

console.log("Config:", { BOT_PUBLIC_KEY, GUILD_ID, MOD_ROLE_ID, WEBHOOK_URL });

export const handler: LambdaFunctionURLHandler = async (event) => {
  const {
    headers: {
      "x-signature-ed25519": signature = "",
      "x-signature-timestamp": timestamp = "",
    },
    body = "",
  } = event;

  const isValidRequest = await verifyKey(
    body,
    signature,
    timestamp,
    BOT_PUBLIC_KEY,
  );
  if (!isValidRequest) {
    console.log("Bad request signature", { event });
    return {
      statusCode: 401,
      body: "Bad request signature",
    };
  }

  const interaction = JSON.parse(body) as APIInteraction;

  const response = await handleInteraction(interaction);
  if (!response) {
    console.log("Invalid interaction", { event, interaction });
    return { statusCode: 404 };
  }

  return {
    statusCode: 200,
    body: JSON.stringify(response),
  };
};

async function handleInteraction(
  interaction: APIInteraction,
): Promise<APIInteractionResponse | undefined> {
  switch (interaction.type) {
    case InteractionType.Ping:
      return { type: InteractionResponseType.Pong };

    case InteractionType.ApplicationCommand:
      return await handleCommand(interaction);

    case InteractionType.MessageComponent:
    case InteractionType.ApplicationCommandAutocomplete:
    case InteractionType.ModalSubmit:
      console.log("Unhandled interaction type", interaction.type);
      return undefined;
  }
}

async function handleCommand(
  interaction: APIApplicationCommandInteraction,
): Promise<APIInteractionResponse | undefined> {
  if (
    interaction.data.type !== ApplicationCommandType.Message
    || interaction.guild_id !== GUILD_ID
  ) {
    return;
  }

  const message =
    interaction.data.resolved.messages[interaction.data.target_id];

  const response = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      content: `<@&${MOD_ROLE_ID}>`,
      embeds: [
        {
          fields: [
            {
              name: "Message",
              value: `https://discord.com/channels/${interaction.guild_id}/${interaction.channel.id}/${interaction.data.target_id}`,
            },
            {
              name: "Channel",
              value: `<#${message?.channel_id}>`,
            },
            {
              name: "Author",
              value: `<@${message?.author.id}>`,
            },
            {
              name: "Reporting User",
              value: `<@${interaction.member?.user.id}>`,
            },
          ],
        },
      ],
    } satisfies RESTPostAPIWebhookWithTokenJSONBody),
  });
  if (!response.ok) {
    console.error("Webhook request failed", response);
    return;
  }

  return {
    type: InteractionResponseType.ChannelMessageWithSource,
    data: {
      content: "Message successfully reported.",
      flags: MessageFlags.Ephemeral,
    },
  };
}
