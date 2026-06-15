import type { LambdaFunctionURLHandler } from "aws-lambda";

// eslint-disable-next-line @typescript-eslint/require-await
export const handler: LambdaFunctionURLHandler = async (event, context) => {
  return {
    statusCode: 200,
    body: JSON.stringify({
      message: "hello world",
    }),
  };
};
