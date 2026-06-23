import { REST } from "@discordjs/rest";
import type { LambdaFunctionURLHandler } from "aws-lambda";
import {
  type APIApplicationCommandInteraction,
  type APIInteraction,
  type APIInteractionResponse,
  type APIModalSubmitInteraction,
  ApplicationCommandType,
  ComponentType,
  InteractionResponseType,
  InteractionType,
  MessageFlags,
  MessageReferenceType,
  type ModalSubmitComponent,
  type RESTPatchAPIWebhookWithTokenMessageJSONBody,
  type RESTPostAPIChannelMessageJSONBody,
  Routes,
  TextInputStyle,
} from "discord-api-types/v10";
import { verifyKey } from "discord-interactions";

const {
  BOT_PUBLIC_KEY,
  BOT_TOKEN,
  CHANNEL_ID,
  GUILD_ID,
  MOD_ROLE_ID,
}: LambdaEnv = process.env;

console.log("Config:", { BOT_PUBLIC_KEY, CHANNEL_ID, GUILD_ID, MOD_ROLE_ID });

const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);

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
    console.warn("Bad request signature", { event });
    return {
      statusCode: 401,
      body: "Bad request signature",
    };
  }

  const interaction = JSON.parse(body) as APIInteraction;
  try {
    const response = await handleInteraction(interaction);

    // If response is null, the handler responded via HTTP, so respond with 202
    // https://docs.discord.com/developers/interactions/receiving-and-responding#interaction-callback
    return response
      ? { statusCode: 200, body: JSON.stringify(response) }
      : { statusCode: 202 };
  } catch (err: unknown) {
    console.error("Failed to handle interaction", { event, interaction, err });
    return { statusCode: 500 };
  }
};

async function handleInteraction(
  interaction: APIInteraction,
): Promise<APIInteractionResponse | null> {
  switch (interaction.type) {
    case InteractionType.Ping:
      return { type: InteractionResponseType.Pong };

    case InteractionType.ApplicationCommand:
      return handleCommand(checkGuild(interaction));

    case InteractionType.ModalSubmit:
      return await handleModalSubmit(checkGuild(interaction));

    case InteractionType.MessageComponent:
    case InteractionType.ApplicationCommandAutocomplete:
      throw new Error(`Unhandled interaction type: ${interaction.type}`);
  }
}

function checkGuild<T extends APIInteraction>(interaction: T): T {
  if (interaction.guild_id !== GUILD_ID) {
    throw new Error(
      `Received interaction in unsupported guild: ${interaction.guild_id}`,
    );
  }
  return interaction;
}

function handleCommand(
  interaction: APIApplicationCommandInteraction,
): APIInteractionResponse {
  if (interaction.data.type !== ApplicationCommandType.Message) {
    throw new Error(`Unhandled command type: ${interaction.data.type}`);
  }

  const message =
    interaction.data.resolved.messages[interaction.data.target_id];

  return {
    type: InteractionResponseType.Modal,
    data: {
      custom_id: serializeModalCustomId({
        messageId: interaction.data.target_id,
        authorId: message!.author.id,
      }),
      title: "Notify Moderators",
      components: [
        {
          type: ComponentType.Label,
          label: "Is this issue urgent?",
          description:
            "If checked, the moderators will be privately pinged about this message.",
          component: {
            type: ComponentType.Checkbox,
            custom_id: URGENT_CUSTOM_ID,
            default: true,
          },
        },
        {
          type: ComponentType.Label,
          label: "Comments",
          description: "Optionally, explain why this message needs attention.",
          component: {
            type: ComponentType.TextInput,
            custom_id: COMMENTS_CUSTOM_ID,
            style: TextInputStyle.Paragraph,
            max_length: 1024,
            required: false,
          },
        },
      ],
    },
  };
}

async function handleModalSubmit(
  interaction: APIModalSubmitInteraction,
): Promise<APIInteractionResponse | null> {
  const { messageId, authorId } = deserializeModalCustomId(
    interaction.data.custom_id,
  );

  const { guild_id: guildId } = interaction;
  const channelId = interaction.channel!.id;
  const reportingUserId = interaction.member!.user.id;

  const customIdToComponent = Object.fromEntries(
    interaction.data.components.flatMap((component) =>
      component.type === ComponentType.Label
        ? [[component.component.custom_id, component.component]]
        : [],
    ),
  );

  function getComponent<T extends ComponentType>(
    type: T,
    customId: string,
  ): Extract<ModalSubmitComponent, { type: T }> {
    const component = customIdToComponent[customId];
    if (component?.type !== type) {
      throw new Error(`Component not found: ${customId}`);
    }
    return component as Extract<ModalSubmitComponent, { type: T }>;
  }

  const urgent = getComponent(ComponentType.Checkbox, URGENT_CUSTOM_ID).value;
  const comments = getComponent(
    ComponentType.TextInput,
    COMMENTS_CUSTOM_ID,
  ).value;

  // Sending the webhook message can take a while, so do it in the background
  // and respond to the interaction immediately to avoid timing out
  await rest.post(
    Routes.interactionCallback(interaction.id, interaction.token),
    {
      body: {
        type: InteractionResponseType.DeferredChannelMessageWithSource,
        data: {
          flags: MessageFlags.Ephemeral | MessageFlags.Loading,
        },
      } satisfies APIInteractionResponse,
    },
  );

  try {
    // Embed with details
    await rest.post(Routes.channelMessages(CHANNEL_ID), {
      body: {
        allowed_mentions: {
          roles: [MOD_ROLE_ID],
        },
        content: urgent ? `<@&${MOD_ROLE_ID}>` : undefined,
        embeds: [
          {
            fields: [
              {
                name: "Message",
                value: `https://discord.com/channels/${guildId}/${channelId}/${messageId}`,
              },
              {
                name: "Channel",
                value: `<#${channelId}>`,
              },
              {
                name: "Author",
                value: `<@${authorId}>`,
              },
              {
                name: "Reporting User",
                value: `<@${reportingUserId}>`,
              },
              comments && {
                name: "Comments",
                value: comments,
              },
            ].filter((value) => !!value),
          },
        ],
      } satisfies RESTPostAPIChannelMessageJSONBody,
    });

    // Forwarded message snapshot
    // If this fails but the embed succeeds, still tell the user it succeeded
    try {
      await rest.post(Routes.channelMessages(CHANNEL_ID), {
        body: {
          message_reference: {
            type: MessageReferenceType.Forward,
            message_id: messageId,
            channel_id: channelId,
            guild_id: guildId,
          },
        } satisfies RESTPostAPIChannelMessageJSONBody,
      });
    } catch (err: unknown) {
      console.error("Failed to forward reported message", err);
    }

    // Update message for reporting user
    await rest.patch(
      Routes.webhookMessage(
        interaction.application_id,
        interaction.token,
        "@original",
      ),
      {
        body: {
          content: "Message successfully reported.",
        } satisfies RESTPatchAPIWebhookWithTokenMessageJSONBody,
      },
    );
  } catch (err) {
    console.error("Failed to report message", err);

    await rest.patch(
      Routes.webhookMessage(
        interaction.application_id,
        interaction.token,
        "@original",
      ),
      {
        body: {
          content: "⚠️ Failed to report message. Please try again.",
        } satisfies RESTPatchAPIWebhookWithTokenMessageJSONBody,
      },
    );
  }

  return null;
}

interface ModalCustomId {
  messageId: string;
  authorId: string;
}

function serializeModalCustomId({
  messageId,
  authorId,
}: ModalCustomId): string {
  return [messageId, authorId].join(":");
}

function deserializeModalCustomId(value: string): ModalCustomId {
  const parts = value.split(":");
  if (parts.length < 2) {
    throw new Error(`Failed to parse modal custom ID: ${value}`);
  }
  const [messageId, authorId] = parts as [string, string];
  return { messageId, authorId };
}

const COMMENTS_CUSTOM_ID = "comments";
const URGENT_CUSTOM_ID = "urgent";
