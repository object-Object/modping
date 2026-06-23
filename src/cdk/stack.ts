import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import { FunctionUrlAuthType, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import type { Construct } from "constructs";
import { resolve } from "path";

export interface ModPingStackProps extends Omit<StackProps, "stackName"> {}

export class ModPingStack extends Stack {
  constructor(scope: Construct, id: string, props?: ModPingStackProps) {
    super(scope, id, {
      ...props,
      stackName: `${id}-ModPingStack`,
    });

    const fnEnvironment = {
      BOT_PUBLIC_KEY: process.env.BOT_PUBLIC_KEY,
      BOT_TOKEN: process.env.BOT_TOKEN,
      CHANNEL_ID: process.env.CHANNEL_ID,
      GUILD_ID: process.env.GUILD_ID,
      MOD_ROLE_ID: process.env.MOD_ROLE_ID,
    } satisfies LambdaEnv;

    for (const [key, value] of Object.entries(fnEnvironment)) {
      if (!value) {
        throw new Error(`Environment variable not defined: ${key}`);
      }
    }

    const fn = new NodejsFunction(this, "Function", {
      entry: resolve(import.meta.dirname, "../lambda/index.ts"),
      runtime: Runtime.NODEJS_24_X,
      environment: fnEnvironment,
      bundling: {
        minify: true,
      },
    });

    const fnUrl = fn.addFunctionUrl({
      authType: FunctionUrlAuthType.NONE,
    });

    new CfnOutput(this, "FunctionUrl", {
      value: fnUrl.url,
    });
  }
}
