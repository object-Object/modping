import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import { FunctionUrlAuthType, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import type { Construct } from "constructs";
import { resolve } from "path";

export interface ModPingStackProps extends StackProps {}

export class ModPingStack extends Stack {
  constructor(scope: Construct, id: string, props?: ModPingStackProps) {
    super(scope, id, props);

    const fn = new NodejsFunction(this, "Function", {
      entry: resolve(import.meta.dirname, "../lambda/app.ts"),
      runtime: Runtime.NODEJS_24_X,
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
