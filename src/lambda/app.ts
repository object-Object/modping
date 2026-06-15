import type { LambdaFunctionURLHandler } from "aws-lambda";
import {
  type APIApplicationCommandInteraction,
  type APIInteraction,
  type APIInteractionResponse,
  ApplicationCommandType,
  InteractionResponseType,
  InteractionType,
  MessageFlags,
} from "discord-api-types/v10";
import { verifyKey } from "discord-interactions";

export const handler: LambdaFunctionURLHandler = async (event, context) => {
  const {
    headers: {
      "X-Signature-Ed25519": signature = "",
      "X-Signature-Timestamp": timestamp = "",
    },
    body = "",
  } = event;

  const isValidRequest = await verifyKey(
    body,
    signature,
    timestamp,
    "public_key",
  );
  if (!isValidRequest) {
    return {
      statusCode: 401,
      body: "Bad request signature",
    };
  }

  const interaction = JSON.parse(body) as APIInteraction;
  if (interaction.type !== InteractionType.ApplicationCommand) {
    return { statusCode: 404 };
  }

  const response = handleCommand(interaction);
  return {
    statusCode: 200,
    body: JSON.stringify(response),
  };
};

function handleCommand(
  interaction: APIInteraction,
): APIInteractionResponse | undefined {
  if (
    interaction.type !== InteractionType.ApplicationCommand
    || interaction.data.type !== ApplicationCommandType.Message
  ) {
    return;
  }

  return {
    type: InteractionResponseType.ChannelMessageWithSource,
    data: {
      content: "Hello world!",
      flags: MessageFlags.Ephemeral,
    },
  };
}
